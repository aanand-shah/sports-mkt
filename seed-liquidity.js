/**
 * Seed Liquidity Script
 * Creates initial buy/sell orders for all teams to enable trading
 */

const exchange = require('./backend/exchange');

async function seedLiquidity() {
  console.log('\n💧 Seeding Liquidity for All Teams...\n');

  try {
    // Get all teams
    const teams = await exchange.getAllTeams();

    // Create multiple test users to act as market makers
    const marketMakers = ['market-maker-1', 'market-maker-2', 'market-maker-3'];

    console.log('Creating market maker accounts...');
    const db = require('./backend/database');

    for (const maker of marketMakers) {
      await exchange.getOrCreateUser(maker);
      // Give market makers lots of cash
      await db.run('UPDATE users SET cash_balance = 500000 WHERE user_id = ?', [maker]);
    }
    console.log('✓ Market makers created with $500,000 each\n');

    // Give market makers some shares in each team
    console.log('Distributing shares to market makers...');

    for (const team of teams) {
      for (const maker of marketMakers) {
        await db.run(
          'INSERT OR REPLACE INTO portfolios (user_id, team_id, shares) VALUES (?, ?, ?)',
          [maker, team.id, 50]
        );
      }
    }
    console.log('✓ Shares distributed\n');

    // Place buy and sell orders for each team
    console.log('Placing limit orders...\n');

    for (const team of teams) {
      const fairValue = team.fairValue;

      // Calculate buy prices (below fair value)
      const buyPrice1 = Math.round(fairValue * 0.95 * 100) / 100; // 5% below
      const buyPrice2 = Math.round(fairValue * 0.90 * 100) / 100; // 10% below

      // Calculate sell prices (above fair value)
      const sellPrice1 = Math.round(fairValue * 1.05 * 100) / 100; // 5% above
      const sellPrice2 = Math.round(fairValue * 1.10 * 100) / 100; // 10% above

      try {
        // Place buy orders
        await exchange.placeLimitOrder('market-maker-1', team.id, 'buy', buyPrice1, 10);
        await exchange.placeLimitOrder('market-maker-2', team.id, 'buy', buyPrice2, 5);

        // Place sell orders
        await exchange.placeLimitOrder('market-maker-3', team.id, 'sell', sellPrice1, 10);
        await exchange.placeLimitOrder('market-maker-1', team.id, 'sell', sellPrice2, 5);

        console.log(`  ${team.name}:`);
        console.log(`    Bids: $${buyPrice2} (5), $${buyPrice1} (10)`);
        console.log(`    Asks: $${sellPrice1} (10), $${sellPrice2} (5)`);
        console.log(`    Spread: ${((sellPrice1 - buyPrice1) / fairValue * 100).toFixed(1)}%`);
      } catch (error) {
        console.log(`  ⚠️  ${team.name}: ${error.message}`);
      }
    }

    console.log('\n✅ Liquidity seeded successfully!\n');
    console.log('Market Summary:');
    console.log('  • Buy orders: 2 levels per team (5% and 10% below FV)');
    console.log('  • Sell orders: 2 levels per team (5% and 10% above FV)');
    console.log('  • Typical spread: ~10%');
    console.log('\nYou can now trade on the exchange!\n');

    process.exit(0);

  } catch (error) {
    console.error('\n❌ Failed to seed liquidity:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

seedLiquidity();
