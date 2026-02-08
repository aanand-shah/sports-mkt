# Sports Team Securities Exchange

A **P2P securities exchange** for sports teams where team values are determined by **performance-based fair value pricing**, and users trade with each other through a **central limit order book**. Market prices can deviate from fair value within circuit breaker bounds, creating arbitrage opportunities while preventing manipulation.

## 🚀 Quick Start

```bash
# Install dependencies
npm run install-all

# Initialize with liquidity
./RESET.sh

# Start the application
npm run dev
```

Open http://localhost:3000 and start trading!

**See [QUICKSTART.md](QUICKSTART.md) for detailed instructions.**

---

## Key Features

### 🎯 Performance-Based Fair Value Pricing
Team securities have an algorithmic "fair value" based purely on performance:
- **Win Rate** (50% weight) - Overall record using sigmoid curve
- **Recent Form** (30% weight) - Last 5 games weighted heavily
- **Streak Momentum** (10% weight) - Current win/loss streak
- **Consistency** (10% weight) - Performance variance (stable teams worth more)
- **ELO Rating System** - Chess-style ratings that adjust after each game

**Example Fair Values:**
- 0-0 team, ELO 1500: **$1,000**
- 5-5 team, ELO 1500: **~$1,300**
- 8-2 team, ELO 1650: **~$2,800**
- 10-0 team, ELO 1800: **~$4,500**

### 📊 P2P Order Book Trading
Users trade with each other (not against a pool):
- **Limit Orders** - Place buy/sell orders at specific prices
- **Market Orders** - Execute immediately at best available price
- **Price-Time Priority** - Fair matching algorithm
- **Partial Fills** - Orders can be partially executed
- **Real Counterparties** - No synthetic liquidity

### 🛡️ Circuit Breakers (Anti-Manipulation)
Fair value anchors the market:
- Limit orders outside **±30% of fair value** are rejected
- Market price deviation >30% → **Trading halted**
- Allows natural price discovery within bounds
- Prevents pump-and-dump schemes

### 🤖 Automated Market Makers
Bootstrap liquidity with automated bots:
- Place buy orders 5-10% below fair value
- Place sell orders 5-10% above fair value
- Create ~10% spreads for all teams
- Enable immediate trading on fresh systems

### 🎮 Game Simulation
- Simulate games to change team performance
- Win probability based on ELO ratings
- Automatic price updates after each game
- Complete game history tracking

---

## Architecture

### Backend (`/backend`)
- **database.js** - SQLite with orders, trades, teams, portfolios, games
- **pricing-engine.js** - Fair value calculations, ELO ratings, circuit breakers
- **order-book.js** - Central limit order book matching engine (CLOB)
- **exchange.js** - Coordinator for trading, portfolios, games
- **server.js** - Express REST API

### Frontend (`/frontend`)
- **React + Vite** application
- Real-time updates every 5 seconds
- Shows both fair value and market price
- Trading interface with order preview
- Portfolio tracking with open orders

---

## How It Works

### Fair Value vs Market Price

**Fair Value (Algorithmic):**
- Calculated from performance metrics
- Updated after every game
- Cannot be manipulated
- Serves as price anchor

**Market Price (P2P):**
- Mid-point of best bid/best ask
- Set by user orders in order book
- Can deviate from fair value
- Creates trading opportunities

**Example:**
```
Team: Shadow Wolves (3-1, ELO 1533)
Fair Value: $2,160
Best Bid: $2,052 (highest buy order)
Best Ask: $2,268 (lowest sell order)
Market Price: $2,160 (mid-point)
Spread: $216 (10%)
```

### Order Book Trading

**Placing Orders:**
1. User places buy limit @ $2,000 (below FV)
2. Order sits in book waiting for match
3. Another user places sell @ $2,000
4. Orders match automatically
5. Trade executes, shares transfer

**Market Orders:**
1. User wants to buy 10 shares NOW
2. System walks through ask orders
3. Takes best prices until filled
4. Average execution price calculated
5. Trade completes immediately

### ELO Rating System

Teams start at **1500 ELO**:
- Win → gain ELO (more vs stronger opponents)
- Lose → lose ELO (more vs weaker opponents)
- ELO affects fair value: `fairValue *= (elo/1500)`

**Example:**
```
Thunder Hawks (1500) vs Steel Dragons (1600)
Win probability: 36% for Thunder Hawks
Thunder Hawks win! (upset)
New ratings:
  Thunder Hawks: 1500 → 1532 (+32)
  Steel Dragons: 1600 → 1568 (-32)
Fair values update accordingly
```

---

## Installation

```bash
# Install all dependencies (backend + frontend)
npm run install-all
```

This installs:
- Backend: Express, SQLite, CORS
- Frontend: React, Vite

---

## Running the Application

### First Time Setup

```bash
# 1. Initialize database with games and liquidity
./RESET.sh

# 2. Start both servers
npm run dev
```

### Subsequent Runs

```bash
npm run dev
```

**Ports:**
- Backend API: http://localhost:3001
- Frontend UI: http://localhost:3000

### Other Commands

```bash
# Run servers separately
npm run backend      # API only (port 3001)
npm run frontend     # UI only (port 3000)

# Reset everything
./RESET.sh           # Clear DB, initialize, seed liquidity

# Initialize without liquidity
node initialize.js

# Add liquidity manually
node seed-liquidity.js

# Test backend
node test-backend.js
```

---

## Using the Application

### 1. View Teams
- Teams ranked by ELO rating
- Each shows: Record, ELO, Fair Value, Market Price
- Bid/Ask spread if orders exist
- "No orders yet" if no liquidity

### 2. Trade Shares
**Click any team** to open trade panel:
- View team stats and prices
- Select Buy or Sell
- Enter number of shares
- See trade preview (cost/proceeds)
- Execute trade

**What happens:**
- Buy: Matches against lowest ask orders
- Sell: Matches against highest bid orders
- Portfolio updates immediately
- Transaction recorded

### 3. Simulate Games
**Random Game:**
- Click "🎲 Simulate Random Game"
- System picks two teams
- Determines winner by ELO probability
- Updates records and prices

**Specific Matchup:**
- Select two teams from dropdowns
- Click "Simulate Game"
- Watch results

### 4. Watch Portfolio
**Top left panel shows:**
- Cash balance (starts at $50,000)
- Holdings value (shares × market price)
- Total value (cash + holdings)
- Return ($ and % from start)
- Current holdings with prices
- Open orders (limit orders you placed)

---

## API Endpoints

### Teams
```bash
GET  /api/teams              # All teams with prices
GET  /api/teams/:id          # Specific team with order book
GET  /api/teams/:id/orderbook # Order book depth
GET  /api/teams/:id/trades   # Recent trades
```

### Trading (P2P Order Book)
```bash
POST /api/orders/limit       # Place limit order
POST /api/orders/market      # Place market order
DELETE /api/orders/:id       # Cancel order
GET  /api/orders/user/:userId # User's orders
```

### Portfolio
```bash
GET  /api/portfolio/:userId  # Cash, holdings, open orders
```

### Games
```bash
POST /api/simulate-game          # Specific matchup
POST /api/simulate-random-game   # Random teams
GET  /api/games                  # Game history
```

### Market Data
```bash
GET  /api/market/stats       # Market cap, volume, spreads
GET  /api/trades             # Recent trades across all teams
GET  /api/transactions/:userId # User's transaction history
```

### Legacy (Backward Compatible)
```bash
POST /api/trade/buy          # Market buy (legacy)
POST /api/trade/sell         # Market sell (legacy)
POST /api/trade/preview      # Preview trade cost
```

---

## Trading Strategies

### Buy Low, Sell High
1. Find teams with bad records (low FV)
2. Buy cheap shares
3. Simulate games until they win
4. Sell at higher price

### Arbitrage
1. Find teams where Market < Fair Value (undervalued)
2. Buy at market price
3. Wait for market to catch up
4. Sell when Market ≥ FV

### Momentum
1. Find team on winning streak
2. Buy before next game (streak likely continues)
3. Sell after they win again

### Contrarian
1. Find team on losing streak
2. Buy while cheap (streaks don't last)
3. Wait for bounce back
4. Profit from regression to mean

---

## Technical Details

### Fair Value Formula

```javascript
compositeScore =
  winRateScore(50%) +
  recentFormScore(30%) +
  streakScore(10%) +
  consistencyScore(10%)

fairValue = BASE_PRICE × compositeScore × (elo/1500)

// Bounded by MIN_PRICE ($50) and MAX_PRICE ($10,000)
```

### Order Matching Algorithm

```javascript
// Price-time priority
1. Sort bids by price DESC, then time ASC
2. Sort asks by price ASC, then time ASC
3. When new order arrives:
   - If buy: match against lowest asks
   - If sell: match against highest bids
4. Execute at maker's price
5. Update both portfolios atomically
6. Record trade in database
```

### Circuit Breaker Logic

```javascript
fairValue = calculateFairValue(team)
bounds = {
  lower: fairValue × 0.7,   // -30%
  upper: fairValue × 1.3    // +30%
}

// Reject orders outside bounds
if (orderPrice < bounds.lower || orderPrice > bounds.upper) {
  reject("Price outside circuit breaker bounds")
}

// Halt trading if market diverges
if (marketPrice < bounds.lower || marketPrice > bounds.upper) {
  halt("Market price diverged too far from fair value")
}
```

---

## Database Schema

```sql
-- Teams with ELO ratings
teams: id, name, wins, losses, elo_rating, base_price

-- User portfolios
portfolios: id, user_id, team_id, shares

-- Orders in the book
orders: id, user_id, team_id, side, order_type, price,
        quantity, filled_quantity, status, created_at

-- Executed trades
trades: id, team_id, buyer_id, seller_id, price, quantity,
        taker_order_id, maker_order_id, executed_at

-- User accounts
users: user_id, cash_balance

-- Game results
games: id, team1_id, team2_id, winner_id, played_at

-- Market statistics
market_stats: id, team_id, date, open, high, low, close, volume
```

---

## Documentation

### For Users
- **[QUICKSTART.md](QUICKSTART.md)** - Step-by-step setup and usage guide
- **[START_HERE.md](START_HERE.md)** - Alternative quick start with more detail
- **[TRADING_READY.md](TRADING_READY.md)** - Trading guide and tips

### For Developers
- **[BACKEND_UPGRADE.md](BACKEND_UPGRADE.md)** - Complete technical specification
- **[ARCHITECTURE.md](ARCHITECTURE.md)** - System design and algorithms
- **[SUMMARY.md](SUMMARY.md)** - System overview and features

### Status & Fixes
- **[STATUS.md](STATUS.md)** - Current state and what's working
- **[FIX_APPLIED.md](FIX_APPLIED.md)** - Liquidity fix documentation

---

## Key Concepts Explained

### Why P2P Instead of AMM?

**AMM (Old System):**
- ❌ Synthetic liquidity (no real counterparty)
- ❌ Slippage from formula
- ❌ Not realistic
- ✓ Always could trade

**P2P Order Book (New System):**
- ✓ Real users trading with each other
- ✓ True price discovery
- ✓ Realistic exchange model
- ✓ Fair value prevents manipulation
- ✓ More educational/realistic

### Why Fair Value Matters

Without fair value anchor:
- Prices could become irrational
- Pump-and-dump schemes possible
- No fundamental value

With fair value anchor:
- Prices stay within reasonable bounds
- Performance drives long-term value
- Short-term supply/demand creates opportunities
- Circuit breakers prevent extremes

### Why Market Makers?

On a fresh system:
- No orders exist initially
- Can't execute market orders without counterparty
- Cold start problem

Market makers solve this:
- Provide baseline liquidity
- Enable immediate trading
- Create realistic spreads
- Model real exchange behavior

---

## Extensibility

The system is designed for easy extension:

### News-Based Pricing
```javascript
// Multiply fair value by news sentiment
fairValue *= calculateNewsSentiment(team, recentNews)
```

### Real League Data
```javascript
// Replace simulation with API
const game = await fetchRealGameData(team1, team2)
updateRecordsAndELO(game)
```

### Options/Derivatives
```javascript
// Add calls and puts
placeOption({
  type: 'call',
  strike: 2000,
  expiry: Date.now() + 7*24*60*60*1000,
  premium: calculateOptionPrice(...)
})
```

### Margin Trading
```javascript
// Trade with leverage
placeMarginOrder({
  side: 'buy',
  quantity: 100,
  leverage: 2,
  collateral: 10000
})
```

---

## Troubleshooting

### "No liquidity available"
**Solution:** Run `./RESET.sh` to seed liquidity, or manually:
```bash
node seed-liquidity.js
```

### Teams all show same price
**Solution:** Simulate some games:
```bash
curl -X POST http://localhost:3001/api/simulate-random-game
```

### Can't click teams
**Solution:** Check frontend is running on port 3000, backend on 3001

### Orders disappeared
**Solution:** Orders are in database. Restart backend:
```bash
pkill -f "node backend"
npm run backend
```

### Database corrupted
**Solution:** Reset everything:
```bash
./RESET.sh
```

---

## Performance

- **Order Matching:** O(log n) insertion, O(1) best price lookup
- **In-Memory Book:** Fast matching with DB persistence
- **Indexed Queries:** All tables properly indexed
- **Capacity:** Handles 1000s of orders/trades per second

---

## License

MIT

---

## Contributing

This is an educational project demonstrating:
- P2P order book mechanics
- Performance-based asset pricing
- ELO rating systems
- Circuit breaker mechanisms
- Market maker strategies

Feel free to extend with:
- News sentiment analysis
- Real sports data APIs
- Advanced order types (stop-loss, iceberg, etc.)
- Options and derivatives
- Multi-league support

---

## Support

For issues or questions:
1. Check [QUICKSTART.md](QUICKSTART.md)
2. Check [STATUS.md](STATUS.md)
3. Read [TRADING_READY.md](TRADING_READY.md)
4. Review [BACKEND_UPGRADE.md](BACKEND_UPGRADE.md)

**System is fully functional and ready to use!** 🚀
