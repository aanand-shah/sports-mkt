const db = require('./database');
const pricingEngine = require('./pricing-engine');
const orderBook = require('./order-book');

class Exchange {
  /**
   * Initialize the league with teams
   */
  async initializeLeague() {
    const teams = [
      'Thunder Hawks',
      'Steel Dragons',
      'Phoenix Riders',
      'Storm Chasers',
      'Titan Warriors',
      'Shadow Wolves',
      'Lightning Bolts',
      'Ice Giants',
      'Fire Hawks',
      'Ocean Sharks'
    ];

    for (const teamName of teams) {
      const existing = await db.get('SELECT id FROM teams WHERE name = ?', [teamName]);
      if (!existing) {
        await db.run(
          'INSERT INTO teams (name, wins, losses, elo_rating, base_price) VALUES (?, 0, 0, 1500, 1000.0)',
          [teamName]
        );
      }
    }

    await orderBook.initialize();
    console.log('League initialized with', teams.length, 'teams');
  }

  /**
   * Get all teams with current prices
   */
  async getAllTeams() {
    const teams = await db.all('SELECT * FROM teams ORDER BY elo_rating DESC');
    const enrichedTeams = [];

    for (const team of teams) {
      const teamWithMetrics = await orderBook.getTeamWithMetrics(team.id);
      const fairValue = pricingEngine.calculateFairValue(teamWithMetrics, null);
      const marketPrice = orderBook.getMarketPrice(team.id);
      const recentTrades = await orderBook.getRecentTrades(team.id, 1);
      const lastTrade = recentTrades.length > 0 ? recentTrades[0] : null;

      enrichedTeams.push({
        ...team,
        fairValue: fairValue,
        marketPrice: marketPrice?.midPrice || fairValue,
        bestBid: marketPrice?.bestBid || null,
        bestAsk: marketPrice?.bestAsk || null,
        spread: marketPrice?.spread || null,
        spreadPercent: marketPrice?.spreadPercent || null,
        lastTradePrice: lastTrade?.price || null,
        winPercentage: team.wins + team.losses > 0
          ? Math.round((team.wins / (team.wins + team.losses)) * 100)
          : 0,
        currentStreak: teamWithMetrics.current_streak
      });
    }

    return enrichedTeams;
  }

  /**
   * Get team by ID with detailed info
   */
  async getTeam(teamId) {
    const team = await db.get('SELECT * FROM teams WHERE id = ?', [teamId]);
    if (!team) throw new Error('Team not found');

    const teamWithMetrics = await orderBook.getTeamWithMetrics(teamId);
    const fairValue = pricingEngine.calculateFairValue(teamWithMetrics, null);
    const marketPrice = orderBook.getMarketPrice(teamId);
    const orderBookDepth = orderBook.getOrderBookDepth(teamId, 10);
    const recentTrades = await orderBook.getRecentTrades(teamId, 20);
    const breaker = pricingEngine.calculateCircuitBreaker(fairValue);

    return {
      ...team,
      fairValue,
      marketPrice: marketPrice?.midPrice || fairValue,
      bestBid: marketPrice?.bestBid,
      bestAsk: marketPrice?.bestAsk,
      spread: marketPrice?.spread,
      spreadPercent: marketPrice?.spreadPercent,
      orderBook: orderBookDepth,
      recentTrades,
      circuitBreaker: breaker,
      winPercentage: team.wins + team.losses > 0
        ? Math.round((team.wins / (team.wins + team.losses)) * 100)
        : 0,
      recentGames: teamWithMetrics.recent_games.slice(0, 10),
      currentStreak: teamWithMetrics.current_streak
    };
  }

  /**
   * Create or get user
   */
  async getOrCreateUser(userId) {
    let user = await db.get('SELECT * FROM users WHERE user_id = ?', [userId]);

    if (!user) {
      await db.run('INSERT INTO users (user_id, cash_balance) VALUES (?, 50000.0)', [userId]);
      user = await db.get('SELECT * FROM users WHERE user_id = ?', [userId]);
    }

    return user;
  }

  /**
   * Get user's portfolio
   */
  async getUserPortfolio(userId) {
    await this.getOrCreateUser(userId);

    const user = await db.get('SELECT cash_balance FROM users WHERE user_id = ?', [userId]);
    const holdings = await db.all(`
      SELECT p.*, t.name as team_name, t.wins, t.losses, t.elo_rating
      FROM portfolios p
      JOIN teams t ON p.team_id = t.id
      WHERE p.user_id = ? AND p.shares > 0
      ORDER BY t.name
    `, [userId]);

    let portfolioValue = 0;

    const enrichedHoldings = [];
    for (const holding of holdings) {
      const teamWithMetrics = await orderBook.getTeamWithMetrics(holding.team_id);
      const fairValue = pricingEngine.calculateFairValue(teamWithMetrics, null);
      const marketPrice = orderBook.getMarketPrice(holding.team_id);
      const currentPrice = marketPrice?.midPrice || fairValue;
      const currentValue = holding.shares * currentPrice;

      portfolioValue += currentValue;

      enrichedHoldings.push({
        ...holding,
        fairValue,
        currentPrice,
        currentValue: Math.round(currentValue * 100) / 100,
        bestBid: marketPrice?.bestBid,
        bestAsk: marketPrice?.bestAsk
      });
    }

    // Get user's open orders
    const openOrders = await orderBook.getUserOrders(userId, 'active');
    const partialOrders = await orderBook.getUserOrders(userId, 'partial');

    return {
      cashBalance: user.cash_balance,
      portfolioValue: Math.round(portfolioValue * 100) / 100,
      totalValue: Math.round((user.cash_balance + portfolioValue) * 100) / 100,
      holdings: enrichedHoldings,
      openOrders: [...openOrders, ...partialOrders]
    };
  }

  /**
   * Place a limit order
   */
  async placeLimitOrder(userId, teamId, side, price, quantity) {
    await this.getOrCreateUser(userId);
    return await orderBook.placeLimitOrder(userId, teamId, side, price, quantity);
  }

  /**
   * Place a market order
   */
  async placeMarketOrder(userId, teamId, side, quantity) {
    await this.getOrCreateUser(userId);
    return await orderBook.placeMarketOrder(userId, teamId, side, quantity);
  }

  /**
   * Cancel an order
   */
  async cancelOrder(orderId, userId) {
    return await orderBook.cancelOrder(orderId, userId);
  }

  /**
   * Simulate a game between two teams
   */
  async simulateGame(team1Id, team2Id) {
    const team1 = await db.get('SELECT * FROM teams WHERE id = ?', [team1Id]);
    const team2 = await db.get('SELECT * FROM teams WHERE id = ?', [team2Id]);

    if (!team1 || !team2) throw new Error('Team not found');

    // Calculate win probability using ELO
    const expectedTeam1 = pricingEngine._expectedScore(team1.elo_rating, team2.elo_rating);
    const team1Wins = Math.random() < expectedTeam1;

    const winnerId = team1Wins ? team1Id : team2Id;
    const loserId = team1Wins ? team2Id : team1Id;

    // Update ELO ratings
    const eloUpdate = pricingEngine.updateEloRating(
      team1Wins ? team1.elo_rating : team2.elo_rating,
      team1Wins ? team2.elo_rating : team1.elo_rating
    );

    // Update records and ELO
    await db.run(
      'UPDATE teams SET wins = wins + 1, elo_rating = ? WHERE id = ?',
      [eloUpdate.winnerElo, winnerId]
    );
    await db.run(
      'UPDATE teams SET losses = losses + 1, elo_rating = ? WHERE id = ?',
      [eloUpdate.loserElo, loserId]
    );

    // Record game
    await db.run(
      'INSERT INTO games (team1_id, team2_id, winner_id, played_at) VALUES (?, ?, ?, ?)',
      [team1Id, team2Id, winnerId, Date.now()]
    );

    // Get updated teams with metrics
    const winnerTeam = await orderBook.getTeamWithMetrics(winnerId);
    const loserTeam = await orderBook.getTeamWithMetrics(loserId);

    const winnerFairValue = pricingEngine.calculateFairValue(winnerTeam, null);
    const loserFairValue = pricingEngine.calculateFairValue(loserTeam, null);

    const winnerMarketPrice = orderBook.getMarketPrice(winnerId);
    const loserMarketPrice = orderBook.getMarketPrice(loserId);

    return {
      winner: team1Wins ? team1.name : team2.name,
      loser: team1Wins ? team2.name : team1.name,
      winnerId,
      loserId,
      winnerNewElo: eloUpdate.winnerElo,
      loserNewElo: eloUpdate.loserElo,
      winProbability: (expectedTeam1 * 100).toFixed(1),
      winnerFairValue,
      loserFairValue,
      winnerMarketPrice: winnerMarketPrice?.midPrice || winnerFairValue,
      loserMarketPrice: loserMarketPrice?.midPrice || loserFairValue
    };
  }

  /**
   * Get recent transactions (for backward compatibility)
   */
  async getRecentTransactions(userId = null, limit = 20) {
    const query = userId
      ? `SELECT t.*, tm.name as team_name
         FROM transactions t
         JOIN teams tm ON t.team_id = tm.id
         WHERE t.user_id = ?
         ORDER BY t.timestamp DESC
         LIMIT ?`
      : `SELECT t.*, tm.name as team_name
         FROM transactions t
         JOIN teams tm ON t.team_id = tm.id
         ORDER BY t.timestamp DESC
         LIMIT ?`;

    const params = userId ? [userId, limit] : [limit];
    return await db.all(query, params);
  }

  /**
   * Get recent games
   */
  async getRecentGames(limit = 10) {
    return await db.all(`
      SELECT g.*,
             t1.name as team1_name,
             t2.name as team2_name,
             tw.name as winner_name
      FROM games g
      JOIN teams t1 ON g.team1_id = t1.id
      JOIN teams t2 ON g.team2_id = t2.id
      JOIN teams tw ON g.winner_id = tw.id
      ORDER BY g.played_at DESC
      LIMIT ?
    `, [limit]);
  }

  /**
   * Get all recent trades across the exchange
   */
  async getAllRecentTrades(limit = 50) {
    return await db.all(`
      SELECT t.*,
             tm.name as team_name,
             t.buyer_id as buyer,
             t.seller_id as seller
      FROM trades t
      JOIN teams tm ON t.team_id = tm.id
      ORDER BY t.executed_at DESC
      LIMIT ?
    `, [limit]);
  }

  /**
   * Get market statistics
   */
  async getMarketStats() {
    const teams = await this.getAllTeams();
    const totalVolume = await db.get(`
      SELECT SUM(quantity * price) as volume, COUNT(*) as num_trades
      FROM trades
      WHERE executed_at > ?
    `, [Date.now() - 24 * 60 * 60 * 1000]);

    const activeOrders = await db.get(`
      SELECT COUNT(*) as count
      FROM orders
      WHERE status IN ('active', 'partial')
    `);

    let totalMarketCap = 0;
    let avgSpread = 0;
    let spreadCount = 0;

    for (const team of teams) {
      // Estimate market cap (this is simplified - would need total share supply in production)
      totalMarketCap += team.marketPrice * 1000; // Assume 1000 shares per team

      if (team.spreadPercent !== null) {
        avgSpread += team.spreadPercent;
        spreadCount++;
      }
    }

    return {
      totalMarketCap: Math.round(totalMarketCap * 100) / 100,
      dailyVolume: totalVolume?.volume || 0,
      dailyTrades: totalVolume?.num_trades || 0,
      activeOrders: activeOrders?.count || 0,
      avgSpread: spreadCount > 0 ? (avgSpread / spreadCount).toFixed(2) : 0,
      numTeams: teams.length
    };
  }

  /**
   * Get order book depth for a team
   */
  getOrderBookDepth(teamId, levels = 10) {
    return orderBook.getOrderBookDepth(teamId, levels);
  }
}

module.exports = new Exchange();
