# System Architecture

## Overview
```
┌─────────────────────────────────────────────────────────────┐
│                     SPORTS EXCHANGE SYSTEM                  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐         ┌──────────────────┐            │
│  │   Frontend   │ <─────> │   Backend API    │            │
│  │  React + UI  │  HTTP   │   Express.js     │            │
│  └──────────────┘         └────────┬─────────┘            │
│       :3000                         │                       │
│                                     ▼                       │
│                          ┌──────────────────┐              │
│                          │ Pricing Engine   │              │
│                          │  AMM Algorithm   │              │
│                          └──────────────────┘              │
│                                     │                       │
│                                     ▼                       │
│                          ┌──────────────────┐              │
│                          │   Database       │              │
│                          │   SQLite         │              │
│                          └──────────────────┘              │
└─────────────────────────────────────────────────────────────┘
```

## Core Components

### 1. Pricing Engine (Anti-Rug Pull System)

#### Performance-Based Pricing
```
Input: Team Record (wins, losses)
Output: Base Share Price

Formula:
  winPct = wins / (wins + losses)
  price = BASE_PRICE × (1 + 9 × winPct²)

Example:
  0-10 team (0% wins)   → $100/share
  5-5 team (50% wins)   → $325/share
  10-0 team (100% wins) → $1000/share
```

#### AMM Liquidity (Constant Product Formula)
```
x × y = k

Where:
  x = virtual token reserve
  y = virtual currency reserve
  k = liquidity constant (1,000,000)

For a buy order:
  1. Calculate current reserves from price
  2. Remove tokens from pool
  3. Calculate new currency needed (k ÷ new_x)
  4. Price impact = cost difference

For a sell order:
  1. Calculate current reserves
  2. Add tokens to pool
  3. Calculate currency received
  4. Price impact = proceeds difference
```

#### Trade Validation
```
Step 1: Calculate price impact
  impact = |new_price - current_price| / current_price × 100

Step 2: Check slippage tolerance
  if impact > 5% → REJECT (prevents manipulation)

Step 3: Verify funds/shares
  Buy:  user_cash ≥ total_cost
  Sell: user_shares ≥ shares_to_sell

Step 4: Preview before execution
  Show: average_price, total_cost, impact%
```

### 2. Game Simulation

#### Win Probability Model
```
For Team A vs Team B:

prob_A = win_pct_A / (win_pct_A + win_pct_B)

If no games played:
  prob_A = 0.5 (50% each)

After determining winner:
  1. Update team records
  2. Recalculate prices
  3. Broadcast to all clients
```

### 3. Portfolio Management

#### Initial State
- Cash: $10,000
- Holdings: None
- Total Value: $10,000

#### After Trades
```
Total Value = Cash + Σ(shares × current_price)

Return % = (Total_Value - 10000) / 10000 × 100
```

## Data Flow

### Trading Flow
```
1. User clicks team → Trade Panel opens

2. User enters order → Frontend calculates preview
   POST /api/trade/preview
   {
     teamId: 5,
     shares: 10,
     action: "buy"
   }

3. Backend validates → Returns impact
   {
     valid: true,
     averagePrice: 325.50,
     totalCost: 3255.00,
     priceImpact: 1.2
   }

4. User confirms → Execute trade
   POST /api/trade/buy
   {
     userId: "demo-user",
     teamId: 5,
     shares: 10
   }

5. Backend processes:
   a. Deduct cash from user
   b. Add shares to portfolio
   c. Record transaction
   d. Return success

6. Frontend refreshes:
   - Portfolio updates
   - Team list updates
   - Transaction history updates
```

### Game Simulation Flow
```
1. User clicks simulate → Random teams selected

2. Backend determines winner:
   - Calculate win probabilities
   - Random selection based on probability
   - Update team records

3. Pricing engine recalculates:
   - Winner: price increases
   - Loser: price decreases

4. Database updates:
   - Team records
   - Game history

5. Frontend polls for updates:
   - Team prices refresh
   - Portfolio values recalculate
```

## Anti-Rug Pull Mechanisms

### 1. Algorithmic Pricing
- Prices cannot be manipulated by trades alone
- Performance is the only price driver
- No "market maker" can withdraw liquidity

### 2. Constant Product Formula
- Always provides liquidity
- Large orders face increasing prices (slippage)
- Mathematically impossible to drain pool

### 3. Slippage Protection
- Maximum 5% price impact per trade
- Forces users to break up large orders
- Prevents flash crashes

### 4. Transparent Calculations
- All pricing formulas are public
- Users can verify prices independently
- No hidden fees or spreads

## Extensibility Points

### Adding News-Based Pricing
```javascript
// Current
price = performancePrice(wins, losses)

// Extended
price = performancePrice(wins, losses) × newsMultiplier(events)

newsMultiplier(events) {
  positive events (trades, wins) → 1.0 to 1.3
  negative events (injuries, losses) → 0.7 to 1.0

  Return: weighted average of recent events
}
```

### Adding Options/Derivatives
```javascript
// Call Option: Right to buy at strike price
{
  type: "call",
  strike: 500,
  expiry: timestamp,
  premium: calculated_price
}

// Put Option: Right to sell at strike price
{
  type: "put",
  strike: 300,
  expiry: timestamp,
  premium: calculated_price
}
```

### Adding Staking/Yield
```javascript
// Stake shares to earn yield
{
  stakedShares: 100,
  teamId: 5,
  yieldRate: 0.05, // 5% APY
  rewards: calculated daily based on record
}
```

## Security Considerations

### Current Implementation
- Single user system (demo-user)
- No authentication required
- Local SQLite database

### Production Requirements
- User authentication (JWT tokens)
- Multi-user support
- PostgreSQL or similar
- Rate limiting on trades
- WebSocket for real-time updates
- Transaction rollback on failures

## Performance Optimizations

### Implemented
- Auto-refresh every 5 seconds (not real-time)
- Efficient database queries with indexes
- Frontend memoization of calculations

### Future Improvements
- WebSocket for instant updates
- Redis caching for team prices
- Database connection pooling
- Batch trade processing
- Optimistic UI updates

## Database Schema Details

```sql
-- Teams with performance data
CREATE TABLE teams (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  wins INTEGER DEFAULT 0,
  losses INTEGER DEFAULT 0,
  base_price REAL DEFAULT 100.0,
  liquidity_pool REAL DEFAULT 10000.0
);

-- User holdings
CREATE TABLE portfolios (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  team_id INTEGER NOT NULL,
  shares REAL DEFAULT 0,
  UNIQUE(user_id, team_id)
);

-- Trade history
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  team_id INTEGER NOT NULL,
  type TEXT NOT NULL,      -- 'BUY' or 'SELL'
  shares REAL NOT NULL,
  price REAL NOT NULL,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- User accounts
CREATE TABLE users (
  user_id TEXT PRIMARY KEY,
  cash_balance REAL DEFAULT 10000.0
);

-- Game results
CREATE TABLE games (
  id INTEGER PRIMARY KEY,
  team1_id INTEGER NOT NULL,
  team2_id INTEGER NOT NULL,
  winner_id INTEGER,
  played_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## API Contract

### Teams
- `GET /api/teams` - List all with prices
- `GET /api/teams/:id` - Single team details

### Trading
- `POST /api/trade/preview` - Calculate impact before trade
- `POST /api/trade/buy` - Execute buy order
- `POST /api/trade/sell` - Execute sell order

### Portfolio
- `GET /api/portfolio/:userId` - Get holdings and balance

### Games
- `POST /api/simulate-game` - Simulate specific matchup
- `POST /api/simulate-random-game` - Random matchup
- `GET /api/games` - Recent game history

### History
- `GET /api/transactions/:userId?` - Transaction history
