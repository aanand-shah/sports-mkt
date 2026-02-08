import React, { useState, useEffect } from 'react';
import './App.css';
import TeamsList from './components/TeamsList';
import Portfolio from './components/Portfolio';
import TradePanel from './components/TradePanel';
import GameSimulator from './components/GameSimulator';
import RecentActivity from './components/RecentActivity';

const API_BASE = 'http://localhost:3001/api';
const USER_ID = 'demo-user';

function App() {
  const [teams, setTeams] = useState([]);
  const [portfolio, setPortfolio] = useState(null);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  const fetchTeams = async () => {
    try {
      const response = await fetch(`${API_BASE}/teams`);
      const data = await response.json();
      setTeams(data);
    } catch (error) {
      showNotification('Failed to fetch teams', 'error');
    }
  };

  const fetchPortfolio = async () => {
    try {
      const response = await fetch(`${API_BASE}/portfolio/${USER_ID}`);
      const data = await response.json();
      setPortfolio(data);
    } catch (error) {
      showNotification('Failed to fetch portfolio', 'error');
    }
  };

  const refreshData = async () => {
    await Promise.all([fetchTeams(), fetchPortfolio()]);
  };

  useEffect(() => {
    const initialize = async () => {
      await refreshData();
      setLoading(false);
    };
    initialize();

    // Auto-refresh every 5 seconds
    const interval = setInterval(refreshData, 5000);
    return () => clearInterval(interval);
  }, []);

  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const handleTrade = async (teamId, shares, action) => {
    try {
      const endpoint = action === 'buy' ? 'buy' : 'sell';
      const response = await fetch(`${API_BASE}/trade/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: USER_ID, teamId, shares })
      });

      const data = await response.json();

      if (response.ok) {
        showNotification(
          `${action === 'buy' ? 'Bought' : 'Sold'} ${shares} shares at $${data.averagePrice}/share`,
          'success'
        );
        await refreshData();
        setSelectedTeam(null);
      } else {
        showNotification(data.error, 'error');
      }
    } catch (error) {
      showNotification('Trade failed', 'error');
    }
  };

  const handleSimulateGame = async (team1Id, team2Id) => {
    try {
      const endpoint = team1Id && team2Id
        ? 'simulate-game'
        : 'simulate-random-game';

      const body = team1Id && team2Id
        ? { team1Id, team2Id }
        : {};

      const response = await fetch(`${API_BASE}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await response.json();

      if (response.ok) {
        showNotification(
          `${data.winner} defeated ${data.loser}!`,
          'success'
        );
        await refreshData();
      } else {
        showNotification(data.error, 'error');
      }
    } catch (error) {
      showNotification('Failed to simulate game', 'error');
    }
  };

  if (loading) {
    return <div className="loading">Loading Sports Exchange...</div>;
  }

  return (
    <div className="app">
      <header className="header">
        <h1>🏆 Sports Team Securities Exchange</h1>
        <p className="subtitle">Performance-Based Trading • Guaranteed Liquidity</p>
      </header>

      {notification && (
        <div className={`notification ${notification.type}`}>
          {notification.message}
        </div>
      )}

      <div className="main-content">
        <div className="left-panel">
          <Portfolio portfolio={portfolio} />
          <GameSimulator teams={teams} onSimulate={handleSimulateGame} />
        </div>

        <div className="center-panel">
          <TeamsList
            teams={teams}
            selectedTeam={selectedTeam}
            onSelectTeam={setSelectedTeam}
            portfolio={portfolio}
          />
        </div>

        <div className="right-panel">
          {selectedTeam ? (
            <TradePanel
              team={selectedTeam}
              portfolio={portfolio}
              onTrade={handleTrade}
              onClose={() => setSelectedTeam(null)}
            />
          ) : (
            <div className="placeholder">
              <p>Select a team to trade</p>
            </div>
          )}
          <RecentActivity userId={USER_ID} />
        </div>
      </div>
    </div>
  );
}

export default App;
