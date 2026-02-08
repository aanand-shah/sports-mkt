/**
 * Order Book Matching Engine
 *
 * Implements a central limit order book (CLOB) for P2P trading:
 * - Limit orders: Buy/sell at specific price or better
 * - Market orders: Execute immediately at best available price
 * - Price-time priority matching
 * - Partial fills supported
 */

const db = require('./database');
const pricingEngine = require('./pricing-engine');

class OrderBook {
  constructor() {
    this.orderBooks = new Map(); // teamId -> {bids: [], asks: []}
    this.initialized = false;
  }

  /**
   * Initialize order books for all teams
   */
  async initialize() {
    if (this.initialized) return;

    const teams = await db.all('SELECT id FROM teams');
    for (const team of teams) {
      this.orderBooks.set(team.id, {
        bids: [], // Buy orders sorted by price DESC, then time ASC
        asks: []  // Sell orders sorted by price ASC, then time ASC
      });
    }

    // Load active orders from database
    await this.loadActiveOrders();
    this.initialized = true;
  }

  /**
   * Load all active orders from database into memory
   */
  async loadActiveOrders() {
    const orders = await db.all(`
      SELECT * FROM orders
      WHERE status = 'active'
      ORDER BY created_at ASC
    `);

    for (const order of orders) {
      const book = this.orderBooks.get(order.team_id);
      if (book) {
        if (order.side === 'buy') {
          book.bids.push(order);
          book.bids.sort((a, b) => {
            if (b.price !== a.price) return b.price - a.price; // Higher price first
            return a.created_at - b.created_at; // Earlier time first
          });
        } else {
          book.asks.push(order);
          book.asks.sort((a, b) => {
            if (a.price !== b.price) return a.price - b.price; // Lower price first
            return a.created_at - b.created_at; // Earlier time first
          });
        }
      }
    }
  }

  /**
   * Place a limit order
   */
  async placeLimitOrder(userId, teamId, side, price, quantity) {
    await this.initialize();

    // Validate inputs
    if (quantity <= 0) throw new Error('Quantity must be positive');
    if (price <= 0) throw new Error('Price must be positive');

    // Check circuit breaker
    const team = await this.getTeamWithMetrics(teamId);
    const fairValue = pricingEngine.calculateFairValue(team, null);
    const breaker = pricingEngine.calculateCircuitBreaker(fairValue);

    if (price < breaker.lowerBound || price > breaker.upperBound) {
      throw new Error(`Price ${price} outside circuit breaker bounds [${breaker.lowerBound.toFixed(2)}, ${breaker.upperBound.toFixed(2)}]`);
    }

    // Verify user has sufficient funds/shares
    if (side === 'buy') {
      const user = await db.get('SELECT cash_balance FROM users WHERE user_id = ?', [userId]);
      const requiredCash = price * quantity;
      if (user.cash_balance < requiredCash) {
        throw new Error(`Insufficient funds. Need ${requiredCash}, have ${user.cash_balance}`);
      }
      // Reserve the cash
      await db.run(
        'UPDATE users SET cash_balance = cash_balance - ? WHERE user_id = ?',
        [requiredCash, userId]
      );
    } else {
      const holding = await db.get(
        'SELECT shares FROM portfolios WHERE user_id = ? AND team_id = ?',
        [userId, teamId]
      );
      if (!holding || holding.shares < quantity) {
        throw new Error(`Insufficient shares. Need ${quantity}, have ${holding?.shares || 0}`);
      }
      // Reserve the shares
      await db.run(
        'UPDATE portfolios SET shares = shares - ? WHERE user_id = ? AND team_id = ?',
        [quantity, userId, teamId]
      );
    }

    // Create order
    const order = {
      user_id: userId,
      team_id: teamId,
      side,
      order_type: 'limit',
      price,
      quantity,
      filled_quantity: 0,
      status: 'active',
      created_at: Date.now()
    };

    const result = await db.run(`
      INSERT INTO orders (user_id, team_id, side, order_type, price, quantity, filled_quantity, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [order.user_id, order.team_id, order.side, order.order_type, order.price, order.quantity, order.filled_quantity, order.status, order.created_at]);

    order.id = result.id;

    // Try to match immediately
    const matches = await this.matchOrder(order);

    // If not fully filled, add to order book
    if (order.filled_quantity < order.quantity) {
      const book = this.orderBooks.get(teamId);
      if (side === 'buy') {
        book.bids.push(order);
        book.bids.sort((a, b) => {
          if (b.price !== a.price) return b.price - a.price;
          return a.created_at - b.created_at;
        });
      } else {
        book.asks.push(order);
        book.asks.sort((a, b) => {
          if (a.price !== b.price) return a.price - b.price;
          return a.created_at - b.created_at;
        });
      }
    }

    return {
      order,
      matches,
      status: order.filled_quantity === order.quantity ? 'filled' : 'partial'
    };
  }

  /**
   * Place a market order (executes at best available price)
   */
  async placeMarketOrder(userId, teamId, side, quantity) {
    await this.initialize();

    if (quantity <= 0) throw new Error('Quantity must be positive');

    const book = this.orderBooks.get(teamId);
    const orders = side === 'buy' ? book.asks : book.bids;

    if (orders.length === 0) {
      throw new Error('No liquidity available for market order');
    }

    // Calculate total cost/proceeds
    let remaining = quantity;
    let totalCost = 0;
    let avgPrice = 0;

    for (const order of orders) {
      const availableQty = order.quantity - order.filled_quantity;
      const fillQty = Math.min(remaining, availableQty);
      totalCost += fillQty * order.price;
      remaining -= fillQty;
      if (remaining <= 0) break;
    }

    if (remaining > 0) {
      throw new Error(`Insufficient liquidity. Can only fill ${quantity - remaining} of ${quantity} shares`);
    }

    avgPrice = totalCost / quantity;

    // Verify funds/shares
    if (side === 'buy') {
      const user = await db.get('SELECT cash_balance FROM users WHERE user_id = ?', [userId]);
      if (user.cash_balance < totalCost) {
        throw new Error(`Insufficient funds. Need ${totalCost.toFixed(2)}, have ${user.cash_balance.toFixed(2)}`);
      }
    } else {
      const holding = await db.get(
        'SELECT shares FROM portfolios WHERE user_id = ? AND team_id = ?',
        [userId, teamId]
      );
      if (!holding || holding.shares < quantity) {
        throw new Error(`Insufficient shares. Need ${quantity}, have ${holding?.shares || 0}`);
      }
    }

    // Create market order
    const order = {
      user_id: userId,
      team_id: teamId,
      side,
      order_type: 'market',
      price: avgPrice,
      quantity,
      filled_quantity: 0,
      status: 'active',
      created_at: Date.now()
    };

    const result = await db.run(`
      INSERT INTO orders (user_id, team_id, side, order_type, price, quantity, filled_quantity, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [order.user_id, order.team_id, order.side, order.order_type, order.price, order.quantity, order.filled_quantity, order.status, order.created_at]);

    order.id = result.id;

    // Execute matches
    const matches = await this.matchOrder(order);

    return {
      order,
      matches,
      avgPrice: avgPrice.toFixed(2),
      totalCost: totalCost.toFixed(2)
    };
  }

  /**
   * Match an order against the order book
   */
  async matchOrder(takerOrder) {
    const book = this.orderBooks.get(takerOrder.team_id);
    const makerOrders = takerOrder.side === 'buy' ? book.asks : book.bids;
    const matches = [];

    let remaining = takerOrder.quantity - takerOrder.filled_quantity;

    for (let i = 0; i < makerOrders.length && remaining > 0; i++) {
      const makerOrder = makerOrders[i];

      // Check if prices cross
      const priceMatch = takerOrder.side === 'buy'
        ? takerOrder.order_type === 'market' || takerOrder.price >= makerOrder.price
        : takerOrder.order_type === 'market' || takerOrder.price <= makerOrder.price;

      if (!priceMatch) break;

      // Calculate fill quantity
      const makerAvailable = makerOrder.quantity - makerOrder.filled_quantity;
      const fillQty = Math.min(remaining, makerAvailable);
      const fillPrice = makerOrder.price; // Maker price takes priority

      // Execute trade
      await this.executeTrade(takerOrder, makerOrder, fillQty, fillPrice);

      matches.push({
        price: fillPrice,
        quantity: fillQty,
        maker_order_id: makerOrder.id,
        taker_order_id: takerOrder.id
      });

      // Update quantities
      takerOrder.filled_quantity += fillQty;
      makerOrder.filled_quantity += fillQty;
      remaining -= fillQty;

      // Update order statuses
      await db.run(
        'UPDATE orders SET filled_quantity = ?, status = ? WHERE id = ?',
        [takerOrder.filled_quantity, takerOrder.filled_quantity === takerOrder.quantity ? 'filled' : 'partial', takerOrder.id]
      );

      await db.run(
        'UPDATE orders SET filled_quantity = ?, status = ? WHERE id = ?',
        [makerOrder.filled_quantity, makerOrder.filled_quantity === makerOrder.quantity ? 'filled' : 'partial', makerOrder.id]
      );

      // Remove filled maker order from book
      if (makerOrder.filled_quantity === makerOrder.quantity) {
        makerOrders.splice(i, 1);
        i--;
      }
    }

    // Update taker order status
    if (takerOrder.filled_quantity === takerOrder.quantity) {
      takerOrder.status = 'filled';
      await db.run('UPDATE orders SET status = ? WHERE id = ?', ['filled', takerOrder.id]);
    }

    return matches;
  }

  /**
   * Execute a trade between two orders
   */
  async executeTrade(takerOrder, makerOrder, quantity, price) {
    const buyer = takerOrder.side === 'buy' ? takerOrder.user_id : makerOrder.user_id;
    const seller = takerOrder.side === 'buy' ? makerOrder.user_id : takerOrder.user_id;
    const totalCost = quantity * price;

    // Transfer cash from buyer to seller
    await db.run('UPDATE users SET cash_balance = cash_balance - ? WHERE user_id = ?', [totalCost, buyer]);
    await db.run('UPDATE users SET cash_balance = cash_balance + ? WHERE user_id = ?', [totalCost, seller]);

    // Transfer shares from seller to buyer
    // Remove from seller
    await db.run(
      'UPDATE portfolios SET shares = shares - ? WHERE user_id = ? AND team_id = ?',
      [quantity, seller, takerOrder.team_id]
    );

    // Add to buyer (create if doesn't exist)
    const buyerHolding = await db.get(
      'SELECT * FROM portfolios WHERE user_id = ? AND team_id = ?',
      [buyer, takerOrder.team_id]
    );

    if (buyerHolding) {
      await db.run(
        'UPDATE portfolios SET shares = shares + ? WHERE user_id = ? AND team_id = ?',
        [quantity, buyer, takerOrder.team_id]
      );
    } else {
      await db.run(
        'INSERT INTO portfolios (user_id, team_id, shares) VALUES (?, ?, ?)',
        [buyer, takerOrder.team_id, quantity]
      );
    }

    // Record trade
    await db.run(`
      INSERT INTO trades (team_id, buyer_id, seller_id, price, quantity, taker_order_id, maker_order_id, executed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [takerOrder.team_id, buyer, seller, price, quantity, takerOrder.id, makerOrder.id, Date.now()]);

    // Record transactions for both parties
    await db.run(
      'INSERT INTO transactions (user_id, team_id, type, shares, price) VALUES (?, ?, ?, ?, ?)',
      [buyer, takerOrder.team_id, 'BUY', quantity, price]
    );

    await db.run(
      'INSERT INTO transactions (user_id, team_id, type, shares, price) VALUES (?, ?, ?, ?, ?)',
      [seller, takerOrder.team_id, 'SELL', quantity, price]
    );
  }

  /**
   * Cancel an order
   */
  async cancelOrder(orderId, userId) {
    await this.initialize();

    const order = await db.get('SELECT * FROM orders WHERE id = ? AND user_id = ?', [orderId, userId]);
    if (!order) throw new Error('Order not found');
    if (order.status !== 'active' && order.status !== 'partial') {
      throw new Error('Order cannot be cancelled');
    }

    const unfilledQty = order.quantity - order.filled_quantity;

    // Return reserved funds/shares
    if (order.side === 'buy') {
      const refund = unfilledQty * order.price;
      await db.run('UPDATE users SET cash_balance = cash_balance + ? WHERE user_id = ?', [refund, userId]);
    } else {
      await db.run(
        'UPDATE portfolios SET shares = shares + ? WHERE user_id = ? AND team_id = ?',
        [unfilledQty, userId, order.team_id]
      );
    }

    // Update order status
    await db.run('UPDATE orders SET status = ? WHERE id = ?', ['cancelled', orderId]);

    // Remove from order book
    const book = this.orderBooks.get(order.team_id);
    const orders = order.side === 'buy' ? book.bids : book.asks;
    const index = orders.findIndex(o => o.id === orderId);
    if (index !== -1) {
      orders.splice(index, 1);
    }

    return { success: true, refunded: order.side === 'buy' ? unfilledQty * order.price : unfilledQty };
  }

  /**
   * Get order book depth for a team
   */
  getOrderBookDepth(teamId, levels = 10) {
    const book = this.orderBooks.get(teamId);
    if (!book) return { bids: [], asks: [] };

    // Aggregate by price level
    const aggregateBids = this._aggregateOrders(book.bids, levels);
    const aggregateAsks = this._aggregateOrders(book.asks, levels);

    return {
      bids: aggregateBids,
      asks: aggregateAsks
    };
  }

  _aggregateOrders(orders, levels) {
    const priceMap = new Map();

    for (const order of orders) {
      const available = order.quantity - order.filled_quantity;
      if (available > 0) {
        const current = priceMap.get(order.price) || { price: order.price, quantity: 0, orders: 0 };
        current.quantity += available;
        current.orders += 1;
        priceMap.set(order.price, current);
      }
    }

    return Array.from(priceMap.values())
      .slice(0, levels)
      .map(level => ({
        price: level.price.toFixed(2),
        quantity: level.quantity,
        orders: level.orders
      }));
  }

  /**
   * Get best bid and ask (market price)
   */
  getMarketPrice(teamId) {
    const book = this.orderBooks.get(teamId);
    if (!book) return null;

    const bestBid = book.bids.length > 0 ? book.bids[0].price : null;
    const bestAsk = book.asks.length > 0 ? book.asks[0].price : null;
    const midPrice = bestBid && bestAsk ? (bestBid + bestAsk) / 2 : null;
    const spread = bestBid && bestAsk ? bestAsk - bestBid : null;
    const spreadPercent = spread && midPrice ? (spread / midPrice) * 100 : null;

    return {
      bestBid,
      bestAsk,
      midPrice,
      spread,
      spreadPercent
    };
  }

  /**
   * Get recent trades for a team
   */
  async getRecentTrades(teamId, limit = 20) {
    return await db.all(`
      SELECT t.*, tm.name as team_name
      FROM trades t
      JOIN teams tm ON t.team_id = tm.id
      WHERE t.team_id = ?
      ORDER BY t.executed_at DESC
      LIMIT ?
    `, [teamId, limit]);
  }

  /**
   * Get user's open orders
   */
  async getUserOrders(userId, status = 'active') {
    return await db.all(`
      SELECT o.*, t.name as team_name
      FROM orders o
      JOIN teams t ON o.team_id = t.id
      WHERE o.user_id = ? AND (o.status = ? OR ? = 'all')
      ORDER BY o.created_at DESC
    `, [userId, status, status]);
  }

  /**
   * Get team with performance metrics for pricing
   */
  async getTeamWithMetrics(teamId) {
    const team = await db.get('SELECT * FROM teams WHERE id = ?', [teamId]);
    if (!team) throw new Error('Team not found');

    // Get recent games
    team.recent_games = await db.all(`
      SELECT
        g.*,
        CASE WHEN g.winner_id = ? THEN 1 ELSE 0 END as won
      FROM games g
      WHERE g.team1_id = ? OR g.team2_id = ?
      ORDER BY g.played_at DESC
      LIMIT 20
    `, [teamId, teamId, teamId]);

    // Calculate current streak
    team.current_streak = this._calculateStreak(team.recent_games);

    return team;
  }

  _calculateStreak(games) {
    if (!games || games.length === 0) return 0;

    let streak = 0;
    const firstResult = games[0].won;

    for (const game of games) {
      if (game.won === firstResult) {
        streak += game.won ? 1 : -1;
      } else {
        break;
      }
    }

    return streak;
  }
}

module.exports = new OrderBook();
