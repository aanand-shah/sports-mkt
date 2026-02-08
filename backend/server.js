const express = require('express');
const cors = require('cors');
const exchange = require('./exchange');
const orderBook = require('./order-book');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// Initialize league on startup
let initialized = false;

const ensureInitialized = async (req, res, next) => {
  if (!initialized) {
    try {
      await exchange.initializeLeague();
      initialized = true;
    } catch (error) {
      console.error('Failed to initialize league:', error);
    }
  }
  next();
};

app.use(ensureInitialized);

// ====================
// TEAMS ENDPOINTS
// ====================

// Get all teams with market data
app.get('/api/teams', async (req, res) => {
  try {
    const teams = await exchange.getAllTeams();
    res.json(teams);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get specific team with detailed market data
app.get('/api/teams/:id', async (req, res) => {
  try {
    const team = await exchange.getTeam(parseInt(req.params.id));
    res.json(team);
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

// Get order book depth for a team
app.get('/api/teams/:id/orderbook', async (req, res) => {
  try {
    const levels = parseInt(req.query.levels) || 10;
    const depth = exchange.getOrderBookDepth(parseInt(req.params.id), levels);
    res.json(depth);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get recent trades for a team
app.get('/api/teams/:id/trades', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const trades = await orderBook.getRecentTrades(parseInt(req.params.id), limit);
    res.json(trades);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ====================
// PORTFOLIO ENDPOINTS
// ====================

// Get user portfolio
app.get('/api/portfolio/:userId', async (req, res) => {
  try {
    const portfolio = await exchange.getUserPortfolio(req.params.userId);
    res.json(portfolio);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ====================
// TRADING ENDPOINTS (New P2P System)
// ====================

// Place limit order
app.post('/api/orders/limit', async (req, res) => {
  try {
    const { userId, teamId, side, price, quantity } = req.body;

    if (!userId || !teamId || !side || !price || !quantity) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    if (side !== 'buy' && side !== 'sell') {
      return res.status(400).json({ error: 'Side must be "buy" or "sell"' });
    }

    if (price <= 0 || quantity <= 0) {
      return res.status(400).json({ error: 'Price and quantity must be positive' });
    }

    const result = await exchange.placeLimitOrder(userId, teamId, side, parseFloat(price), parseFloat(quantity));
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Place market order
app.post('/api/orders/market', async (req, res) => {
  try {
    const { userId, teamId, side, quantity } = req.body;

    if (!userId || !teamId || !side || !quantity) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    if (side !== 'buy' && side !== 'sell') {
      return res.status(400).json({ error: 'Side must be "buy" or "sell"' });
    }

    if (quantity <= 0) {
      return res.status(400).json({ error: 'Quantity must be positive' });
    }

    const result = await exchange.placeMarketOrder(userId, teamId, side, parseFloat(quantity));
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Cancel order
app.delete('/api/orders/:orderId', async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId required' });
    }

    const result = await exchange.cancelOrder(parseInt(req.params.orderId), userId);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get user's orders
app.get('/api/orders/user/:userId', async (req, res) => {
  try {
    const status = req.query.status || 'active';
    const orders = await orderBook.getUserOrders(req.params.userId, status);
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ====================
// LEGACY TRADING ENDPOINTS (for backward compatibility)
// ====================

// Buy shares (legacy - now creates a market order)
app.post('/api/trade/buy', async (req, res) => {
  try {
    const { userId, teamId, shares } = req.body;

    if (!userId || !teamId || !shares || shares <= 0) {
      return res.status(400).json({ error: 'Invalid request parameters' });
    }

    // Convert to market order
    const result = await exchange.placeMarketOrder(userId, teamId, 'buy', shares);
    res.json({
      success: true,
      shares,
      averagePrice: result.avgPrice,
      totalCost: result.totalCost
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Sell shares (legacy - now creates a market order)
app.post('/api/trade/sell', async (req, res) => {
  try {
    const { userId, teamId, shares } = req.body;

    if (!userId || !teamId || !shares || shares <= 0) {
      return res.status(400).json({ error: 'Invalid request parameters' });
    }

    // Convert to market order
    const result = await exchange.placeMarketOrder(userId, teamId, 'sell', shares);
    res.json({
      success: true,
      shares,
      averagePrice: result.avgPrice,
      totalProceeds: result.totalCost
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ====================
// GAME SIMULATION ENDPOINTS
// ====================

// Simulate a specific game
app.post('/api/simulate-game', async (req, res) => {
  try {
    const { team1Id, team2Id } = req.body;

    if (!team1Id || !team2Id) {
      return res.status(400).json({ error: 'Both team IDs required' });
    }

    if (team1Id === team2Id) {
      return res.status(400).json({ error: 'Teams must be different' });
    }

    const result = await exchange.simulateGame(team1Id, team2Id);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Simulate random game
app.post('/api/simulate-random-game', async (req, res) => {
  try {
    const teams = await exchange.getAllTeams();

    if (teams.length < 2) {
      return res.status(400).json({ error: 'Need at least 2 teams' });
    }

    // Pick two random teams
    const team1 = teams[Math.floor(Math.random() * teams.length)];
    let team2 = teams[Math.floor(Math.random() * teams.length)];

    // Ensure different teams
    while (team2.id === team1.id) {
      team2 = teams[Math.floor(Math.random() * teams.length)];
    }

    const result = await exchange.simulateGame(team1.id, team2.id);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ====================
// HISTORY ENDPOINTS
// ====================

// Get recent transactions (legacy)
app.get('/api/transactions/:userId?', async (req, res) => {
  try {
    const userId = req.params.userId || null;
    const limit = parseInt(req.query.limit) || 20;
    const transactions = await exchange.getRecentTransactions(userId, limit);
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all recent trades
app.get('/api/trades', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const trades = await exchange.getAllRecentTrades(limit);
    res.json(trades);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get recent games
app.get('/api/games', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const games = await exchange.getRecentGames(limit);
    res.json(games);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ====================
// MARKET DATA ENDPOINTS
// ====================

// Get market statistics
app.get('/api/market/stats', async (req, res) => {
  try {
    const stats = await exchange.getMarketStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ====================
// LEGACY PREVIEW ENDPOINT
// ====================

// Trade preview (modified for order book system)
app.post('/api/trade/preview', async (req, res) => {
  try {
    const { teamId, shares, action } = req.body;

    if (!teamId || !shares || !action) {
      return res.status(400).json({ error: 'Missing parameters' });
    }

    const team = await exchange.getTeam(teamId);
    const marketPrice = orderBook.getMarketPrice(teamId);

    // Get order book depth
    const depth = orderBook.getOrderBookDepth(teamId, 20);
    const orders = action === 'buy' ? depth.asks : depth.bids;

    if (orders.length === 0) {
      return res.json({
        valid: false,
        reason: 'No liquidity available. Place a limit order instead.',
        fairValue: team.fairValue,
        suggestedPrice: team.fairValue
      });
    }

    // Calculate average price and total cost
    let remaining = shares;
    let totalCost = 0;

    for (const level of orders) {
      const fillQty = Math.min(remaining, level.quantity);
      totalCost += fillQty * parseFloat(level.price);
      remaining -= fillQty;
      if (remaining <= 0) break;
    }

    if (remaining > 0) {
      return res.json({
        valid: false,
        reason: `Only ${shares - remaining} shares available at current prices`,
        availableQuantity: shares - remaining,
        fairValue: team.fairValue
      });
    }

    const avgPrice = totalCost / shares;
    const priceImpact = Math.abs((avgPrice - team.fairValue) / team.fairValue) * 100;

    res.json({
      valid: true,
      averagePrice: avgPrice.toFixed(2),
      totalCost: totalCost.toFixed(2),
      priceImpact: priceImpact.toFixed(2),
      fairValue: team.fairValue.toFixed(2),
      bestPrice: orders[0].price,
      marketMidPrice: marketPrice?.midPrice?.toFixed(2) || team.fairValue.toFixed(2)
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`\n🏆 Sports Exchange P2P API running on http://localhost:${PORT}`);
  console.log(`\nNew Features:`);
  console.log(`  • P2P Order Book Trading`);
  console.log(`  • Performance-Based Fair Value Pricing`);
  console.log(`  • ELO Rating System`);
  console.log(`  • Limit & Market Orders`);
  console.log(`  • Circuit Breakers`);
  console.log(`\nEndpoints:`);
  console.log(`  POST /api/orders/limit    - Place limit order`);
  console.log(`  POST /api/orders/market   - Place market order`);
  console.log(`  GET  /api/teams/:id       - Get team with order book`);
  console.log(`  GET  /api/portfolio/:id   - Get portfolio with open orders`);
  console.log(`\n`);
});
