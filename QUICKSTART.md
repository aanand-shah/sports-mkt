# Quick Start Guide - P2P Trading Exchange

## First Time Setup

### Step 1: Install Dependencies (if not done already)
```bash
npm run install-all
```

### Step 2: Initialize with Trading Liquidity
```bash
./RESET.sh
```

This will:
- ✅ Clear any old database
- ✅ Create 10 teams with ELO ratings
- ✅ Simulate 15 games to create performance variance
- ✅ **Seed market liquidity** (automated market makers)
- ✅ Create buy/sell orders for all teams

You'll see output like:
```
Shadow Wolves:
  Bids: $2016.92 (5), $2128.97 (10)
  Asks: $2353.07 (10), $2465.12 (5)
  Spread: 10.0%
```

This means **trading is enabled!**

### Step 3: Start the Application
```bash
npm run dev
```

This starts both:
- Backend API on http://localhost:3001
- Frontend UI on http://localhost:3000

**Open your browser to:** http://localhost:3000

---

## Understanding the System

### You Have Two Prices for Each Team

1. **Fair Value** (Gray text)
   - Calculated from team performance
   - Based on: Win rate + ELO rating + Recent form + Streaks
   - Cannot be manipulated
   - Example: 3-1 team with ELO 1531 = $2,155 FV

2. **Market Price** (Blue text)
   - Set by P2P trading (buy/sell orders)
   - Mid-point between best bid and best ask
   - Can deviate from fair value (creates opportunities!)
   - Example: Bid $2,052 + Ask $2,268 = $2,160 market price

### Your Starting Position

- **Cash Balance**: $50,000
- **Holdings**: None (buy some teams!)
- **Open Orders**: None

---

## How to Trade

### Method 1: Market Orders (Quick Trading)

1. **Click any team** in the grid
2. **Trade panel opens** on the right showing:
   - Team record (wins-losses)
   - ELO rating
   - Fair Value (performance-based)
   - Market Price (P2P)
   - Best Bid/Ask (if orders exist)

3. **Select Buy or Sell**
   - Buy: Takes from lowest ask orders
   - Sell: Takes from highest bid orders

4. **Enter number of shares**
   - Max buy: Limited by your cash
   - Max sell: Limited by shares you own

5. **Review preview**
   - Average price
   - Total cost/proceeds
   - Price impact

6. **Click the trade button**
   - Order executes immediately
   - Portfolio updates

### Method 2: Limit Orders (Advanced - Via API)

Place orders at specific prices:

```bash
# Buy 10 shares of team 1 at $2,000
curl -X POST http://localhost:3001/api/orders/limit \
  -H "Content-Type: application/json" \
  -d '{"userId":"demo-user","teamId":1,"side":"buy","price":2000,"quantity":10}'

# Sell 5 shares of team 1 at $2,500
curl -X POST http://localhost:3001/api/orders/limit \
  -H "Content-Type: application/json" \
  -d '{"userId":"demo-user","teamId":1,"side":"sell","price":2500,"quantity":5}'
```

Your orders sit in the book until matched!

---

## Understanding the Order Book

Each team has an **order book** with:

### Bids (Buy Orders)
People who want to buy at certain prices:
```
$2,052 - 10 shares  ← Highest bid (best price for sellers)
$1,944 - 5 shares
```

### Asks (Sell Orders)
People who want to sell at certain prices:
```
$2,268 - 10 shares  ← Lowest ask (best price for buyers)
$2,376 - 5 shares
```

### The Spread
Difference between best bid and best ask:
- `Spread = $2,268 - $2,052 = $216`
- `Spread % = 10%`
- This is the cost of immediate trading

**When you buy**: You pay the ask price ($2,268)
**When you sell**: You receive the bid price ($2,052)

---

## Simulating Games

### Why Simulate?
- Changes team records
- Updates ELO ratings
- Moves fair values
- Creates trading opportunities

### How to Simulate

**Random Game:**
1. Click **"🎲 Simulate Random Game"** button
2. System picks two random teams
3. Determines winner based on ELO probability
4. Updates records and prices

**Specific Matchup:**
1. Use dropdowns to select two teams
2. Click **"Simulate Game"**
3. Watch results

### What Happens After a Game

**Winner:**
- ✅ Record improves (e.g., 3-1 → 4-1)
- ✅ ELO rating increases
- ✅ Fair value goes UP
- ✅ Market may lag → Buy opportunity!

**Loser:**
- ❌ Record worsens (e.g., 3-1 → 3-2)
- ❌ ELO rating decreases
- ❌ Fair value goes DOWN
- ❌ Market may lag → Sell opportunity!

---

## Trading Strategies

### Strategy 1: Buy Low, Sell High
1. Find teams with **low fair values** (bad records)
2. Buy their shares (cheap!)
3. Simulate games until they win some
4. Fair value increases
5. Sell at higher price

### Strategy 2: Arbitrage
1. Look for teams where **Market < Fair Value** (undervalued)
2. Buy at market price
3. Wait for market to catch up to fair value
4. Sell when Market ≥ Fair Value

### Strategy 3: Momentum Trading
1. Find team on **winning streak** (currentStreak > 0)
2. Streak likely to continue (ELO advantage)
3. Buy before next game
4. Sell after they win again

### Strategy 4: Contrarian
1. Find team on **losing streak** (currentStreak < 0)
2. Streaks don't last forever
3. Buy while cheap
4. Wait for regression to mean
5. Profit when they bounce back

---

## Watching Your Portfolio

### Top Left Panel Shows:

**Cash Balance**
- Starts at $50,000
- Decreases when you buy
- Increases when you sell

**Holdings Value**
- Sum of (shares × current market price)
- Updates as prices change
- Can go up or down

**Total Value**
- Cash + Holdings
- Your net worth
- Goal: Grow this!

**Return**
- $ amount gained/lost
- % return from starting $50k
- Green = profit, Red = loss

### Holdings List
- Each team you own shares in
- Shows: shares, current price, total value
- Shows: fair value, bid, ask

### Open Orders (if any)
- Limit orders you've placed
- Shows: side (buy/sell), quantity, price
- Cancel via API if needed

---

## Common Questions

### "Why can't I trade?"
**Check:**
1. Did you run `./RESET.sh` first?
2. Is backend running? (should see port 3001)
3. Is there liquidity? (should see Bid/Ask prices)
4. Do you have enough cash/shares?

If still failing, run:
```bash
node seed-liquidity.js
```

### "Prices seem stuck"
- Market prices only change when people trade
- Fair values change when games are simulated
- Simulate more games to move prices

### "I bought but price didn't change"
- You matched existing orders in the book
- Your trade doesn't impact the spread unless you clear a level
- This is normal P2P behavior

### "Spread is too wide"
- 10% spread is normal with market makers
- You can place better limit orders
- More trading = tighter spreads

### "Market price ≠ Fair value"
- This is EXPECTED and creates opportunities!
- Market = supply/demand (P2P)
- Fair value = performance (algorithmic)
- Circuit breakers keep it within ±30%

---

## Key Concepts

### ELO Rating
- Like chess ratings
- Start at 1500
- Increase when you win
- Decrease when you lose
- Beating stronger teams = bigger gain

### Fair Value Formula
```
Fair Value = BASE_PRICE × Composite Score × (ELO/1500)

Where Composite Score includes:
  - Win Rate (50% weight)
  - Recent Form (30% weight)
  - Streak (10% weight)
  - Consistency (10% weight)
```

### Circuit Breakers
- Limit orders outside ±30% of fair value: **REJECTED**
- Market price >30% from fair value: **TRADING HALTED**
- Prevents manipulation while allowing price discovery

### Market Makers
- Automated bots with lots of cash/shares
- Place buy orders below fair value
- Place sell orders above fair value
- Provide liquidity so you can always trade

---

## Advanced Tips

### Check Order Book
```bash
curl http://localhost:3001/api/teams/1/orderbook
```

### View Your Orders
```bash
curl http://localhost:3001/api/orders/user/demo-user
```

### Cancel an Order
```bash
curl -X DELETE http://localhost:3001/api/orders/ORDER_ID \
  -H "Content-Type: application/json" \
  -d '{"userId":"demo-user"}'
```

### Get Market Stats
```bash
curl http://localhost:3001/api/market/stats
```

### See Recent Trades
```bash
curl http://localhost:3001/api/trades?limit=20
```

---

## Troubleshooting

### Backend won't start
```bash
# Check if port 3001 is in use
lsof -i :3001

# Kill it
pkill -f "node backend"

# Restart
npm run backend
```

### Frontend won't load
```bash
# Check if port 3000 is in use
lsof -i :3000

# Kill it
pkill -f "vite"

# Restart
cd frontend && npm run dev
```

### Database is corrupted
```bash
./RESET.sh
```

### Orders disappeared
Orders are in database. Restart backend to reload:
```bash
pkill -f "node backend"
npm run backend
```

---

## Quick Commands Reference

```bash
# Full reset (clears DB, initializes, seeds liquidity)
./RESET.sh

# Start both servers
npm run dev

# Just initialize (no liquidity)
node initialize.js

# Just seed liquidity
node seed-liquidity.js

# Test backend
node test-backend.js

# Install dependencies
npm run install-all
```

---

## What to Do Now

1. **Run setup**: `./RESET.sh`
2. **Start app**: `npm run dev`
3. **Open browser**: http://localhost:3000
4. **Click a team**: See the trade panel
5. **Try buying**: Should work immediately!
6. **Simulate games**: Watch prices change
7. **Build portfolio**: Buy low, sell high!

---

## Summary

✅ **Starting Balance**: $50,000
✅ **Teams Available**: 10 with varied records
✅ **Liquidity**: Seeded automatically by market makers
✅ **Trading**: Enabled via P2P order book
✅ **Pricing**: Fair value anchors market prices
✅ **Games**: Simulate to change team performance

**You're ready to trade!** 🚀
