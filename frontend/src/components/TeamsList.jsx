import React from 'react';

function TeamsList({ teams, selectedTeam, onSelectTeam, portfolio }) {
  const getHoldingShares = (teamId) => {
    if (!portfolio || !portfolio.holdings) return 0;
    const holding = portfolio.holdings.find(h => h.team_id === teamId);
    return holding ? holding.shares : 0;
  };

  const sortedTeams = [...teams].sort((a, b) => {
    // Sort by ELO rating (highest first)
    return (b.elo_rating || 1500) - (a.elo_rating || 1500);
  });

  return (
    <div className="teams-list">
      <h2>League Teams</h2>
      <div className="teams-grid">
        {sortedTeams.map((team, index) => {
          const shares = getHoldingShares(team.id);
          const isSelected = selectedTeam?.id === team.id;

          return (
            <div
              key={team.id}
              className={`team-card ${isSelected ? 'selected' : ''} ${shares > 0 ? 'owned' : ''}`}
              onClick={() => onSelectTeam(team)}
            >
              <div className="team-header">
                <div className="team-rank">#{index + 1}</div>
                <div className="team-name">{team.name}</div>
                {shares > 0 && (
                  <div className="owned-badge">{shares} shares</div>
                )}
              </div>

              <div className="team-stats">
                <div className="stat">
                  <span className="stat-label">Record</span>
                  <span className="stat-value">{team.wins}-{team.losses}</span>
                </div>
                <div className="stat">
                  <span className="stat-label">Win %</span>
                  <span className="stat-value">{team.winPercentage}%</span>
                </div>
              </div>

              <div className="team-price">
                <div className="price-row">
                  <span className="price-label">Fair Value</span>
                  <span className="price-value-small">${team.fairValue?.toFixed(2) || 'N/A'}</span>
                </div>
                <div className="price-row">
                  <span className="price-label">Market</span>
                  <span className="price-value">${team.marketPrice?.toFixed(2) || team.fairValue?.toFixed(2) || 'N/A'}</span>
                </div>
                {team.bestBid && team.bestAsk && (
                  <div className="spread-info">
                    Bid: ${team.bestBid.toFixed(2)} | Ask: ${team.bestAsk.toFixed(2)}
                  </div>
                )}
                {!team.bestBid && !team.bestAsk && (
                  <div className="no-liquidity">No orders yet</div>
                )}
              </div>

              {team.elo_rating && (
                <div className="elo-rating">
                  ELO: {team.elo_rating}
                </div>
              )}

              {shares > 0 && (
                <div className="holding-value">
                  Holdings: ${(shares * (team.marketPrice || team.fairValue)).toFixed(2)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default TeamsList;
