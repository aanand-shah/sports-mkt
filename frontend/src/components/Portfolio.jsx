import React from 'react';

function Portfolio({ portfolio }) {
  if (!portfolio) {
    return <div className="portfolio">Loading portfolio...</div>;
  }

  const startingBalance = 50000;
  const portfolioReturn = portfolio.totalValue - startingBalance;
  const portfolioReturnPct = ((portfolioReturn / startingBalance) * 100).toFixed(2);

  return (
    <div className="portfolio">
      <h2>Your Portfolio</h2>

      <div className="portfolio-summary">
        <div className="summary-item">
          <div className="summary-label">Cash Balance</div>
          <div className="summary-value cash">${portfolio.cashBalance.toFixed(2)}</div>
        </div>

        <div className="summary-item">
          <div className="summary-label">Holdings Value</div>
          <div className="summary-value">${portfolio.portfolioValue.toFixed(2)}</div>
        </div>

        <div className="summary-item highlight">
          <div className="summary-label">Total Value</div>
          <div className="summary-value">${portfolio.totalValue.toFixed(2)}</div>
        </div>

        <div className="summary-item">
          <div className="summary-label">Return</div>
          <div className={`summary-value ${portfolioReturn >= 0 ? 'positive' : 'negative'}`}>
            ${portfolioReturn.toFixed(2)} ({portfolioReturnPct}%)
          </div>
        </div>
      </div>

      {portfolio.holdings && portfolio.holdings.length > 0 && (
        <div className="holdings-list">
          <h3>Current Holdings</h3>
          {portfolio.holdings.map(holding => (
            <div key={holding.team_id} className="holding-item">
              <div className="holding-name">{holding.team_name}</div>
              <div className="holding-details">
                <span>{holding.shares} shares @ ${holding.currentPrice.toFixed(2)}</span>
                <span className="holding-value">${holding.currentValue.toFixed(2)}</span>
              </div>
              <div className="holding-prices">
                <span className="fair-value">FV: ${holding.fairValue?.toFixed(2)}</span>
                {holding.bestBid && <span className="bid">Bid: ${holding.bestBid.toFixed(2)}</span>}
                {holding.bestAsk && <span className="ask">Ask: ${holding.bestAsk.toFixed(2)}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {portfolio.openOrders && portfolio.openOrders.length > 0 && (
        <div className="open-orders-list">
          <h3>Open Orders</h3>
          {portfolio.openOrders.map(order => (
            <div key={order.id} className={`order-item ${order.side}`}>
              <div className="order-header">
                <span className="order-side">{order.side.toUpperCase()}</span>
                <span className="order-team">{order.team_name}</span>
              </div>
              <div className="order-details">
                <span>{order.quantity - order.filled_quantity} @ ${order.price.toFixed(2)}</span>
                {order.filled_quantity > 0 && (
                  <span className="filled">({order.filled_quantity} filled)</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Portfolio;
