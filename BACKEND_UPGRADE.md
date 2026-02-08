# Backend Upgrade: P2P Order Book System

## Overview

The backend has been completely upgraded from an AMM (Automated Market Maker) system to a **P2P Central Limit Order Book (CLOB)** where users trade directly with each other. Pricing is still strictly based on team performance via a sophisticated fair value algorithm.

## Key Changes

### 1. **Performance-Based Fair Value Pricing**
The pricing engine now calculates a "fair value" for each team based on multiple performance metrics:

- **Win Rate (50% weight)**: Overall win/loss record using sigmoid curve
- **Recent Form (30% weight)**: Last 5 games performance
- **Streak Momentum (10% weight)**: Current win/loss streak impact
- **Consistency (10% weight)**: Performance variance (stable teams worth more)
- **ELO Rating**: Teams now have ELO ratings (starting at 1500) that adjust after each game

**Fair Value Formula:**
```
compositeScore = (winRateScore × 0.5) + (recentFormScore × 0.3) +
                 (streakScore × 0.1) + (consistencyScore × 0.1)

fairValue = BASE_PRICE (1000) × compositeScore × (elo/1500)
```

**Example Prices:**
- 0-0 record: $1,000 (base)
- 5-5 record, 1500 ELO: ~$1,000
- 8-2 record, 1650 ELO: ~$2,500-$3,000
- 10-0 record, 1800 ELO: ~$4,000-$5,000

### 2. **P2P Order Book Trading**

Users now trade with each other through a central limit order book:

#### **Order Types:**
1. **Limit Orders**: Place orders at specific prices
   - Buy limit: "I want to buy X shares at price Y or lower"
   - Sell limit: "I want to sell X shares at price Y or higher"
   - Orders sit in the book until matched or cancelled

2. **Market Orders**: Execute immediately at best available price
   - Takes liquidity from the order book
   - Walks through price levels until filled
   - Fails if insufficient liquidity

#### **Order Matching:**
- **Price-Time Priority**: Best price first, then earliest time
- **Partial Fills**: Orders can be partially filled
- **Maker-Taker**: Maker (passive order) price takes priority
- **Automatic Matching**: New orders match against existing orders instantly

### 3. **Circuit Breakers**

To prevent market manipulation while allowing natural price discovery:

- Fair value acts as an **anchor point**
- Limit orders cannot be placed outside **±30% of fair value**
- If market price deviates >30% from fair value → Trading halted
- If deviation >20% → Warning issued
- If deviation >10% → Caution flag

This allows market to find price within reasonable bounds of fundamental value.

### 4. **ELO Rating System**

Teams now have chess-style ELO ratings:

- Starting ELO: 1500
- K-Factor: 32 (determines how much ratings change)
- Win probability calculated from ELO difference
- Beating stronger teams → bigger ELO gain
- Losing to weaker teams → bigger ELO loss

**ELO Impact on Price:**
```
eloMultiplier = team_elo / 1500

1800 ELO team → 1.2x price multiplier
1200 ELO team → 0.8x price multiplier
```

## New Database Schema

### Orders Table
```sql
CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  team_id INTEGER NOT NULL,
  side TEXT NOT NULL,              -- 'buy' or 'sell'
  order_type TEXT NOT NULL,        -- 'limit' or 'market'
  price REAL NOT NULL,
  quantity REAL NOT NULL,
  filled_quantity REAL DEFAULT 0,
  status TEXT DEFAULT 'active',    -- 'active', 'partial', 'filled', 'cancelled'
  created_at INTEGER NOT NULL
)
```

### Trades Table
```sql
CREATE TABLE trades (
  id INTEGER PRIMARY KEY,
  team_id INTEGER NOT NULL,
  buyer_id TEXT NOT NULL,
  seller_id TEXT NOT NULL,
  price REAL NOT NULL,
  quantity REAL NOT NULL,
  taker_order_id INTEGER NOT NULL,
  maker_order_id INTEGER NOT NULL,
  executed_at INTEGER NOT NULL
)
```

### Updated Teams Table
```sql
CREATE TABLE teams (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  wins INTEGER DEFAULT 0,
  losses INTEGER DEFAULT 0,
  elo_rating INTEGER DEFAULT 1500,  -- NEW
  base_price REAL DEFAULT 1000.0,   -- Changed from 100
  last_updated DATETIME
)
```

## API Changes

### New Endpoints

**Trading:**
```
POST /api/orders/limit
Body: { userId, teamId, side, price, quantity }
Returns: { order, matches, status }

POST /api/orders/market
Body: { userId, teamId, side, quantity }
Returns: { order, matches, avgPrice, totalCost }

DELETE /api/orders/:orderId
Body: { userId }
Returns: { success, refunded }

GET /api/orders/user/:userId?status=active
Returns: Array of user's orders
```

**Market Data:**
```
GET /api/teams/:id/orderbook?levels=10
Returns: { bids: [...], asks: [...] }

GET /api/teams/:id/trades?limit=20
Returns: Array of recent trades

GET /api/market/stats
Returns: { totalMarketCap, dailyVolume, dailyTrades, activeOrders, avgSpread }
```

**Teams (Enhanced):**
```
GET /api/teams/:id
Returns: {
  ...team,
  fairValue: 1234.56,           -- Performance-based price
  marketPrice: 1250.00,         -- Mid-price from order book
  bestBid: 1245.00,
  bestAsk: 1255.00,
  spread: 10.00,
  spreadPercent: 0.8,
  orderBook: { bids, asks },
  recentTrades: [...],
  circuitBreaker: { lowerBound, upperBound, fairValue },
  elo_rating: 1650,
  currentStreak: 3              -- Win streak (positive) or loss streak (negative)
}
```

### Legacy Endpoints (Modified)

```
POST /api/trade/buy  → Now creates market order
POST /api/trade/sell → Now creates market order

POST /api/trade/preview
→ Now checks order book liquidity instead of AMM calculation
Returns: { valid, averagePrice, totalCost, fairValue, suggestedPrice }
```

## How It Works

### Example Trading Flow

1. **Game Results Update Fair Value**
   ```
   Thunder Hawks win → ELO goes from 1500 → 1532
   Record goes from 5-5 → 6-5
   Fair value updates from $1000 → $1150
   ```

2. **User Places Limit Order**
   ```
   User A: "Buy 10 Thunder Hawks @ $1100"
   System checks: $1100 within ±30% of $1150 FV? ✓
   Order added to bids side of order book
   $11,000 cash reserved from User A
   ```

3. **Another User Places Sell Order**
   ```
   User B: "Sell 10 Thunder Hawks @ $1100"
   System matches orders immediately!
   - User A gets 10 shares @ $1100
   - User B gets $11,000 cash
   - Trade recorded in trades table
   - Portfolios updated
   ```

4. **Market Price Forms**
   ```
   If best bid = $1100, best ask = $1120
   Market price (mid) = $1110
   Spread = $20 (1.8%)
   ```

5. **Price Can Deviate from Fair Value**
   ```
   Fair Value: $1150
   Market Price: $1110 (undervalued by 3.5%)

   This is fine! Arbitrage opportunity.
   Smart traders can buy at market, knowing FV is higher.
   ```

6. **Circuit Breaker Protection**
   ```
   Fair Value: $1150
   Circuit breaker range: $805 - $1495 (±30%)

   If someone tries to place order at $1600? → REJECTED
   If market somehow reaches $1500? → HALTED
   ```

## Advantages of This System

### 1. **True Price Discovery**
- Market participants determine price through supply/demand
- Fair value provides reality check/anchor
- Natural arbitrage keeps prices reasonable

### 2. **No Artificial Liquidity**
- Orders are real users with real money
- No synthetic AMM pool that can be gamed
- Spreads reflect actual market conditions

### 3. **Transparent & Fair**
- All orders visible in order book
- Price-time priority is provably fair
- No hidden slippage or manipulation

### 4. **Performance Still Drives Value**
- Fair value anchor based 100% on performance
- Circuit breakers prevent irrational prices
- ELO + recent form + streaks = sophisticated valuation

### 5. **Scalable & Realistic**
- Works like real exchanges (NASDAQ, NYSE)
- Can add more order types (stop-loss, iceberg, etc.)
- Can add options, futures, derivatives later

## Migration Notes

### User Experience Changes

**Before (AMM):**
- Every trade executed immediately
- Price impact calculated via constant product formula
- Always had liquidity (even if expensive)

**After (Order Book):**
- Market orders execute if liquidity exists
- Limit orders may sit unfilled
- Users need to understand bid/ask spread

### Initial Bootstrap Problem

When exchange starts with no orders:
- All teams at ELO 1500, Fair Value $1000
- No liquidity in order books
- Users must place first limit orders

**Solution**: Seed initial orders or run games first to create performance variance

### Frontend Updates Needed

1. Display both Fair Value AND Market Price
2. Show order book depth (bid/ask spread)
3. Allow users to place limit orders (not just market)
4. Show user's open orders
5. Display ELO ratings
6. Show circuit breaker status

## Testing the New System

### 1. Simulate Games
```bash
curl -X POST http://localhost:3001/api/simulate-random-game
```
This creates performance differences and updates fair values.

### 2. Place First Limit Orders
```bash
# User 1 places buy order below fair value
curl -X POST http://localhost:3001/api/orders/limit \
  -H "Content-Type: application/json" \
  -d '{"userId":"user1","teamId":1,"side":"buy","price":950,"quantity":10}'

# User 2 places sell order above fair value
curl -X POST http://localhost:3001/api/orders/limit \
  -H "Content-Type: application/json" \
  -d '{"userId":"user2","teamId":1,"side":"sell","price":1050,"quantity":10}'
```

### 3. Check Order Book
```bash
curl http://localhost:3001/api/teams/1/orderbook
```

### 4. Place Market Order That Matches
```bash
curl -X POST http://localhost:3001/api/orders/limit \
  -H "Content-Type: application/json" \
  -d '{"userId":"user3","teamId":1,"side":"buy","price":1050,"quantity":5}'
```
This will match against User 2's sell order!

### 5. View Recent Trades
```bash
curl http://localhost:3001/api/teams/1/trades
```

## Performance Optimizations

- **In-Memory Order Book**: Orders kept in memory for fast matching
- **Database Indexes**: All tables properly indexed
- **Price-Time Sorting**: Efficient binary search for order insertion
- **Batch Updates**: Multiple portfolio updates in single transaction

## Future Enhancements

1. **News-Based Adjustments**: Multiply fair value by news sentiment
2. **Stop-Loss Orders**: Trigger when price reaches threshold
3. **Iceberg Orders**: Hide order size
4. **Dark Pool**: Anonymous large block trading
5. **Options Trading**: Calls/puts on team performance
6. **Margin Trading**: Leverage with collateral
7. **WebSocket Updates**: Real-time order book streaming

## Configuration

All constants in `pricing-engine.js`:
```javascript
BASE_PRICE = 1000.0      // Starting price
MIN_PRICE = 50.0         // Floor price
MAX_PRICE = 10000.0      // Ceiling price
INITIAL_ELO = 1500       // Starting ELO
K_FACTOR = 32            // ELO sensitivity
```

Circuit breaker in `pricing-engine.js`:
```javascript
calculateCircuitBreaker(fairValue) {
  return {
    lowerBound: fairValue * 0.7,  // -30%
    upperBound: fairValue * 1.3   // +30%
  }
}
```

## Summary

The new system combines:
- **Performance-based fundamental value** (ELO + win rate + form + streaks)
- **Market-driven price discovery** (P2P order book trading)
- **Circuit breaker protection** (±30% deviation limits)

This creates a realistic, fair, and efficient market where team performance drives long-term value, but short-term supply/demand can create trading opportunities within reasonable bounds.
