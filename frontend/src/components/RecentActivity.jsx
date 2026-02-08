import React, { useState, useEffect } from 'react';

const API_BASE = 'http://localhost:3001/api';

function RecentActivity({ userId }) {
  const [transactions, setTransactions] = useState([]);
  const [games, setGames] = useState([]);
  const [activeTab, setActiveTab] = useState('transactions');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [txResponse, gamesResponse] = await Promise.all([
          fetch(`${API_BASE}/transactions/${userId}?limit=10`),
          fetch(`${API_BASE}/games?limit=10`)
        ]);

        const txData = await txResponse.json();
        const gamesData = await gamesResponse.json();

        setTransactions(txData);
        setGames(gamesData);
      } catch (error) {
        console.error('Failed to fetch activity:', error);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [userId]);

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="recent-activity">
      <div className="activity-tabs">
        <button
          className={`tab ${activeTab === 'transactions' ? 'active' : ''}`}
          onClick={() => setActiveTab('transactions')}
        >
          My Trades
        </button>
        <button
          className={`tab ${activeTab === 'games' ? 'active' : ''}`}
          onClick={() => setActiveTab('games')}
        >
          Recent Games
        </button>
      </div>

      {activeTab === 'transactions' ? (
        <div className="transactions-list">
          {transactions.length === 0 ? (
            <div className="empty-state">No trades yet</div>
          ) : (
            transactions.map(tx => (
              <div key={tx.id} className={`activity-item ${tx.type.toLowerCase()}`}>
                <div className="activity-main">
                  <span className="activity-type">{tx.type}</span>
                  <span className="activity-team">{tx.team_name}</span>
                </div>
                <div className="activity-details">
                  <span>{tx.shares} shares @ ${tx.price.toFixed(2)}</span>
                  <span className="activity-time">{formatDate(tx.timestamp)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="games-list">
          {games.length === 0 ? (
            <div className="empty-state">No games played yet</div>
          ) : (
            games.map(game => (
              <div key={game.id} className="activity-item game">
                <div className="game-result">
                  <span className="winner">{game.winner_name}</span>
                  <span className="vs">defeated</span>
                  <span className="loser">
                    {game.team1_id === game.winner_id ? game.team2_name : game.team1_name}
                  </span>
                </div>
                <div className="activity-time">{formatDate(game.played_at)}</div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default RecentActivity;
