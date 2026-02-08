import React, { useState, useEffect } from 'react';

const API_BASE = 'http://localhost:3001/api';

function TradePanel({ team, portfolio, onTrade, onClose }) {
  const [action, setAction] = useState('buy');
  const [shares, setShares] = useState(1);
  const [preview, setPreview] = useState(null);

  const userShares = portfolio?.holdings?.find(h => h.team_id === team.id)?.shares || 0;
  const currentPrice = team.marketPrice || team.fairValue || 1000;
  const maxBuyShares = Math.floor(portfolio.cashBalance / currentPrice);
  const maxSellShares = userShares;

  useEffect(() => {
    const fetchPreview = async () => {
      if (shares <= 0) {
        setPreview(null);
        return;
      }

      try {
        const response = await fetch(`${API_BASE}/trade/preview`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ teamId: team.id, shares, action })
        });

        const data = await response.json();
        setPreview(data);
      } catch (error) {
        console.error('Failed to fetch preview:', error);
      }
    };

    const debounce = setTimeout(fetchPreview, 300);
    return () => clearTimeout(debounce);
  }, [shares, action, team.id]);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (action === 'buy' && shares > maxBuyShares) {
      alert('Insufficient funds');
      return;
    }

    if (action === 'sell' && shares > maxSellShares) {
      alert('Insufficient shares');
      return;
    }

    if (!preview || !preview.valid) {
      alert(preview?.reason || 'Invalid trade');
      return;
    }

    onTrade(team.id, shares, action);
  };

  return (
    <div className="trade-panel">
      <div className="trade-header">
        <h2>{team.name}</h2>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>

      <div className="team-info">
        <div className="info-row">
          <span>Record:</span>
          <span>{team.wins}-{team.losses} ({team.winPercentage}%)</span>
        </div>
        {team.elo_rating && (
          <div className="info-row">
            <span>ELO Rating:</span>
            <span>{team.elo_rating}</span>
          </div>
        )}
        <div className="info-row">
          <span>Fair Value:</span>
          <span className="fair-value">${team.fairValue?.toFixed(2) || 'N/A'}</span>
        </div>
        <div className="info-row">
          <span>Market Price:</span>
          <span className="price">${currentPrice.toFixed(2)}</span>
        </div>
        {team.bestBid && team.bestAsk && (
          <div className="info-row">
            <span>Bid/Ask:</span>
            <span className="spread">${team.bestBid.toFixed(2)} / ${team.bestAsk.toFixed(2)}</span>
          </div>
        )}
        <div className="info-row">
          <span>You Own:</span>
          <span>{userShares} shares</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="trade-form">
        <div className="action-selector">
          <button
            type="button"
            className={`action-btn ${action === 'buy' ? 'active' : ''}`}
            onClick={() => setAction('buy')}
          >
            Buy
          </button>
          <button
            type="button"
            className={`action-btn ${action === 'sell' ? 'active' : ''}`}
            onClick={() => setAction('sell')}
            disabled={maxSellShares === 0}
          >
            Sell
          </button>
        </div>

        <div className="input-group">
          <label>Number of Shares</label>
          <input
            type="number"
            min="1"
            max={action === 'buy' ? maxBuyShares : maxSellShares}
            value={shares}
            onChange={(e) => setShares(parseInt(e.target.value) || 0)}
            required
          />
          <div className="input-hint">
            Max: {action === 'buy' ? maxBuyShares : maxSellShares} shares
          </div>
        </div>

        {preview && preview.valid && (
          <div className="trade-preview">
            <h3>Trade Preview</h3>
            <div className="preview-row">
              <span>Average Price:</span>
              <span>${preview.averagePrice.toFixed(2)}/share</span>
            </div>
            <div className="preview-row">
              <span>Total {action === 'buy' ? 'Cost' : 'Proceeds'}:</span>
              <span className="total">${preview.totalCost.toFixed(2)}</span>
            </div>
            <div className="preview-row">
              <span>Price Impact:</span>
              <span className={preview.priceImpact > 2 ? 'warning' : ''}>
                {preview.priceImpact.toFixed(2)}%
              </span>
            </div>
            {preview.priceImpact > 2 && (
              <div className="warning-text">
                High price impact - consider reducing order size
              </div>
            )}
          </div>
        )}

        {preview && !preview.valid && (
          <div className="error-message">{preview.reason}</div>
        )}

        <button
          type="submit"
          className="submit-btn"
          disabled={!preview || !preview.valid || shares <= 0}
        >
          {action === 'buy' ? 'Buy' : 'Sell'} {shares} Share{shares !== 1 ? 's' : ''}
        </button>
      </form>

      <div className="trade-info">
        <h3>How Pricing Works</h3>
        <ul>
          <li>Price is based on team performance (win %)</li>
          <li>Better teams cost more, worse teams cost less</li>
          <li>Large orders have price impact (slippage)</li>
          <li>Liquidity is guaranteed - no rug pulls possible</li>
        </ul>
      </div>
    </div>
  );
}

export default TradePanel;
