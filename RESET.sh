#!/bin/bash

echo "🔄 Resetting Sports Exchange to Fresh State..."
echo ""

# Kill any running node processes
echo "1. Stopping any running processes..."
pkill -9 node 2>/dev/null
sleep 2
echo "   ✓ Processes stopped"
echo ""

# Delete database
echo "2. Clearing database..."
rm -f backend/sports-exchange.db
echo "   ✓ Database cleared"
echo ""

# Initialize with sample data
echo "3. Initializing with sample games..."
node initialize.js
echo ""

# Seed liquidity
echo "4. Seeding market liquidity..."
node seed-liquidity.js
echo ""

echo "✅ Reset complete!"
echo ""
echo "Start the application with:"
echo "  npm run dev"
echo ""
echo "Then open: http://localhost:3000"
echo ""
