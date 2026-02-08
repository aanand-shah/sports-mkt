# 🚀 Quick Start Guide

## Fresh Start (Clear Database & Initialize)

### Option 1: Automated Setup (Recommended)
```bash
# Clear database and initialize with sample games
rm -f backend/sports-exchange.db && node initialize.js

# Start the application
npm run dev
```

### Option 2: Manual Setup
```bash
# Clear database
rm -f backend/sports-exchange.db

# Start backend
npm run backend

# In another terminal, simulate some games
curl -X POST http://localhost:3001/api/simulate-random-game
curl -X POST http://localhost:3001/api/simulate-random-game
curl -X POST http://localhost:3001/api/simulate-random-game

# Start frontend
npm run frontend
```

## Opening the Application

Once started, open your browser to:
- **Frontend UI**: http://localhost:3000
- **Backend API**: http://localhost:3001

## Understanding the System

### Team Values

Each team has TWO prices:

1. **Fair Value** (shown in gray)
   - Based 100% on team performance
   - Calculated from: Win rate (50%) + Recent form (30%) + Streak (10%) + Consistency (10%)
   - Multiplied by ELO rating (starts at 1500)
   - Examples:
     - 0-0 team @ 1500 ELO: $1,000
     - 5-5 team @ 1500 ELO: ~$1,300
     - 8-2 team @ 1650 ELO: ~$2,800
     - 10-0 team @ 1800 ELO: ~$4,500

2. **Market Price** (shown in blue)
   - Set by P2P trading in the order book
   - Mid-point between best bid and best ask
   - Can deviate from fair value (creates trading opportunities!)
   - If no orders exist: defaults to fair value

### Trading

**When Starting Fresh:**
- No orders exist yet
- Market price = Fair value
- You need to create the first orders!

**To Create a Market:**
1. Click a team
2. See the Fair Value (algorithmic price)
3. Place buy/sell orders through the trade panel
4. Trade panel uses market orders (executes at best available price)

**How Market Orders Work:**
- "Buy 10 shares" → System looks for best sell orders in order book
- If no sell orders exist → Trade fails ("No liquidity available")
- If sell orders exist → Executes at those prices

**Creating Liquidity:**
To create initial liquidity, you need limit orders. Currently the frontend only supports market orders, so:

**Option A**: Use API directly
```bash
# Place buy limit order 5% below fair value
curl -X POST http://localhost:3001/api/orders/limit \
  -H "Content-Type: application/json" \
  -d '{"userId":"demo-user","teamId":1,"side":"buy","price":950,"quantity":10}'

# Place sell limit order 5% above fair value
curl -X POST http://localhost:3001/api/orders/limit \
  -H "Content-Type: application/json" \
  -d '{"userId":"demo-user","teamId":1,"side":"sell","price":1050,"quantity":10}'
```

**Option B**: Simulate games first
```bash
# Simulate 10 games via UI (click "Simulate Random Game" button)
# This creates performance variance
# Then try trading teams with different records
```

### What to Do First

1. **Simulate Games** (5-10 times)
   - Click "🎲 Simulate Random Game" button
   - This creates winners/losers
   - Fair values will diverge

2. **View Team Prices**
   - Teams ranked by ELO (best at top)
   - See Record, ELO, Fair Value, Market Price
   - Notice "No orders yet" on most teams

3. **Watch Your Portfolio**
   - Starting balance: $50,000
   - Top left panel shows your cash and holdings

4. **Try Trading** (may fail initially due to no liquidity)
   - Click a team
   - Try to buy some shares
   - If it fails: "No liquidity available"
   - This is expected! You need counterparties

### Understanding Errors

**"No liquidity available"**
- Means no one has placed sell orders for that team
- Solution: Place limit orders via API (see above) or use a different team

**"Insufficient funds"**
- You're trying to spend more than $50,000
- Check your cash balance in portfolio

**"Price outside circuit breaker bounds"**
- Trying to place order more than ±30% from fair value
- System prevents manipulation
- Use prices closer to fair value

## Testing the Backend

Want to see the backend in action without the UI?

```bash
# Run the test script
node test-backend.js
```

This will:
- Initialize 10 teams
- Simulate games
- Create test users (Alice & Bob)
- Place limit orders
- Execute market orders
- Show portfolios
- Display market stats

## Key Concepts

### ELO Rating System
- Teams start at 1500 ELO
- Win against stronger opponent → bigger ELO gain
- Lose against weaker opponent → bigger ELO loss
- ELO directly affects fair value

### Order Book
- **Bids**: Buy orders (users want to buy)
- **Asks**: Sell orders (users want to sell)
- **Spread**: Difference between best bid and best ask
- **Market Price**: Mid-point of bid/ask spread

### Fair Value Anchor
- Fair value is CALCULATED, not traded
- Market price is P2P (users trading)
- Circuit breaker prevents market price from going ±30% beyond fair value
- This allows price discovery while preventing manipulation

## Next Steps

### Play Around
1. Simulate 10+ games
2. Watch fair values change
3. Try buying winning teams (expensive!)
4. Try buying losing teams (cheap!)

### Advanced
1. Use API to place limit orders
2. Create your own order book
3. Arbitrage: buy undervalued, sell overvalued
4. Monitor ELO changes after games

## Troubleshooting

**Frontend won't load**
- Make sure backend is running on port 3001
- Check `npm run backend` in one terminal
- Check `npm run frontend` in another terminal

**Backend errors**
- Delete database: `rm -f backend/sports-exchange.db`
- Re-initialize: `node initialize.js`

**"Cannot GET /"**
- Frontend runs on port 3000, not 3001
- Use http://localhost:3000

**Teams all show $1,000**
- No games simulated yet
- Click "Simulate Random Game" several times

## API Documentation

See `BACKEND_UPGRADE.md` for complete API documentation.

Quick examples:

```bash
# Get all teams
curl http://localhost:3001/api/teams

# Get team detail with order book
curl http://localhost:3001/api/teams/1

# Simulate game
curl -X POST http://localhost:3001/api/simulate-random-game

# Place limit order
curl -X POST http://localhost:3001/api/orders/limit \
  -H "Content-Type: application/json" \
  -d '{"userId":"demo-user","teamId":1,"side":"buy","price":900,"quantity":5}'

# Get portfolio
curl http://localhost:3001/api/portfolio/demo-user

# Get market stats
curl http://localhost:3001/api/market/stats
```

## Files & Documentation

- `START_HERE.md` - This file
- `SUMMARY.md` - System overview
- `BACKEND_UPGRADE.md` - Complete technical docs
- `ARCHITECTURE.md` - System design
- `README.md` - Original documentation
- `test-backend.js` - Backend test suite
- `initialize.js` - Database initialization script

## Support

The backend is fully functional with:
- ✅ Performance-based fair value pricing
- ✅ P2P order book trading
- ✅ ELO rating system
- ✅ Circuit breakers
- ✅ Market/limit orders
- ✅ Portfolio management

Frontend limitations:
- ⚠️ Only supports market orders (no limit order UI yet)
- ⚠️ No order book visualization
- ⚠️ No order cancellation UI

Use the API directly for advanced features!

---

**Ready to start?**

```bash
rm -f backend/sports-exchange.db && node initialize.js && npm run dev
```

Then open http://localhost:3000 and start trading! 🏆
