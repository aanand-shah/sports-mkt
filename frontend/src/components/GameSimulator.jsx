import React, { useState } from 'react';

function GameSimulator({ teams, onSimulate }) {
  const [team1, setTeam1] = useState('');
  const [team2, setTeam2] = useState('');

  const handleRandomGame = () => {
    onSimulate(null, null);
  };

  const handleSpecificGame = (e) => {
    e.preventDefault();
    if (team1 && team2 && team1 !== team2) {
      onSimulate(parseInt(team1), parseInt(team2));
      setTeam1('');
      setTeam2('');
    }
  };

  return (
    <div className="game-simulator">
      <h2>Game Simulator</h2>

      <button className="random-game-btn" onClick={handleRandomGame}>
        🎲 Simulate Random Game
      </button>

      <div className="divider">or</div>

      <form onSubmit={handleSpecificGame} className="specific-game-form">
        <h3>Choose Matchup</h3>
        <div className="team-selectors">
          <select
            value={team1}
            onChange={(e) => setTeam1(e.target.value)}
            required
          >
            <option value="">Select Team 1</option>
            {teams.map(team => (
              <option key={team.id} value={team.id}>
                {team.name} ({team.wins}-{team.losses})
              </option>
            ))}
          </select>

          <span className="vs">vs</span>

          <select
            value={team2}
            onChange={(e) => setTeam2(e.target.value)}
            required
          >
            <option value="">Select Team 2</option>
            {teams.map(team => (
              <option key={team.id} value={team.id} disabled={team.id === parseInt(team1)}>
                {team.name} ({team.wins}-{team.losses})
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="simulate-btn"
          disabled={!team1 || !team2 || team1 === team2}
        >
          Simulate Game
        </button>
      </form>

      <div className="simulator-info">
        <p>Simulating games updates team records and changes share prices based on performance.</p>
      </div>
    </div>
  );
}

export default GameSimulator;
