/**
 * Initialize Sports Exchange with Sample Data
 * Run this after clearing the database to set up a working exchange
 */

const exchange = require('./backend/exchange');

async function initialize() {
  console.log('\n🏆 Initializing Sports Exchange...\n');

  try {
    // 1. Initialize league
    console.log('1. Setting up 10 teams...');
    await exchange.initializeLeague();
    console.log('   ✓ Teams created with ELO 1500, Fair Value $1,000\n');

    // 2. Simulate games to create performance variance
    console.log('2. Simulating 15 games to create market conditions...');
    const teams = await exchange.getAllTeams();

    for (let i = 0; i < 15; i++) {
      const team1 = teams[Math.floor(Math.random() * teams.length)];
      let team2 = teams[Math.floor(Math.random() * teams.length)];

      while (team2.id === team1.id) {
        team2 = teams[Math.floor(Math.random() * teams.length)];
      }

      const result = await exchange.simulateGame(team1.id, team2.id);
      console.log(`   Game ${i + 1}: ${result.winner} defeated ${result.loser}`);
    }
    console.log('   ✓ Games simulated\n');

    // 3. Show final team rankings
    console.log('3. Current team standings:\n');
    const finalTeams = await exchange.getAllTeams();

    finalTeams.slice(0, 10).forEach((team, idx) => {
      const record = `${team.wins}-${team.losses}`;
      const fv = `$${team.fairValue.toFixed(2)}`;
      console.log(`   ${idx + 1}. ${team.name.padEnd(20)} ${record.padEnd(6)} ELO ${team.elo_rating.toString().padEnd(6)} FV ${fv}`);
    });

    console.log('\n✅ Exchange initialized!\n');
    console.log('Start the application with:');
    console.log('  npm run dev\n');
    console.log('Then open http://localhost:3000\n');

    console.log('💡 Quick Start Tips:');
    console.log('   • Teams with better records have higher fair values');
    console.log('   • Place limit orders to create a market');
    console.log('   • Simulate more games to see prices change');
    console.log('   • Starting balance: $50,000\n');

    process.exit(0);

  } catch (error) {
    console.error('\n❌ Initialization failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

initialize();
