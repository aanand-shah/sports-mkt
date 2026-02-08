/**
 * Performance-Based Pricing Engine
 *
 * This engine calculates the "fair value" or "reference price" for team securities
 * based purely on performance metrics. This price serves as:
 * 1. A reference point for traders
 * 2. A settlement price for certain order types
 * 3. An anchor preventing extreme market manipulation
 *
 * The market price (P2P) can deviate from this, but this provides the fundamental value.
 */

class PricingEngine {
  constructor() {
    // Base configuration
    this.BASE_PRICE = 1000.0;
    this.MIN_PRICE = 50.0;
    this.MAX_PRICE = 10000.0;

    // Performance metrics weights
    this.WEIGHTS = {
      winRate: 0.50,        // Overall win percentage
      recentForm: 0.30,     // Last 5 games performance
      streak: 0.10,         // Current win/loss streak
      consistency: 0.10     // Standard deviation of performance
    };

    // ELO-style rating system
    this.INITIAL_ELO = 1500;
    this.K_FACTOR = 32;
  }

  /**
   * Calculate fair value price based on comprehensive performance metrics
   */
  calculateFairValue(team, league) {
    const totalGames = team.wins + team.losses;

    if (totalGames === 0) {
      return this.BASE_PRICE;
    }

    // Component 1: Overall Win Rate (50% weight)
    const winRate = team.wins / totalGames;
    const winRateScore = this._calculateWinRateScore(winRate);

    // Component 2: Recent Form (30% weight)
    const recentFormScore = this._calculateRecentFormScore(team);

    // Component 3: Streak Bonus/Penalty (10% weight)
    const streakScore = this._calculateStreakScore(team);

    // Component 4: Consistency (10% weight)
    const consistencyScore = this._calculateConsistencyScore(team);

    // Weighted composite score
    const compositeScore =
      winRateScore * this.WEIGHTS.winRate +
      recentFormScore * this.WEIGHTS.recentForm +
      streakScore * this.WEIGHTS.streak +
      consistencyScore * this.WEIGHTS.consistency;

    // Apply ELO rating adjustment if available
    let eloMultiplier = 1.0;
    if (team.elo_rating) {
      eloMultiplier = team.elo_rating / this.INITIAL_ELO;
    }

    // Calculate base price
    let price = this.BASE_PRICE * compositeScore * eloMultiplier;

    // Apply league-relative adjustment
    if (league && league.avgWinRate !== undefined) {
      const relativePerformance = winRate / (league.avgWinRate || 0.5);
      price *= Math.pow(relativePerformance, 0.3); // Dampened effect
    }

    // Clamp to bounds
    price = Math.max(this.MIN_PRICE, Math.min(this.MAX_PRICE, price));

    return Math.round(price * 100) / 100;
  }

  /**
   * Win rate score using sigmoid curve for smooth scaling
   */
  _calculateWinRateScore(winRate) {
    // Sigmoid function: smooth curve from 0.1 to 3.0
    // 0% wins -> 0.1x, 50% wins -> 1.0x, 100% wins -> 3.0x
    const x = (winRate - 0.5) * 12; // Scale and center
    const sigmoid = 1 / (1 + Math.exp(-x));
    return 0.1 + (sigmoid * 2.9);
  }

  /**
   * Recent form score - last 5 games weighted more heavily
   */
  _calculateRecentFormScore(team) {
    if (!team.recent_games || team.recent_games.length === 0) {
      return 1.0; // Neutral
    }

    const recentGames = team.recent_games.slice(-5);
    const recentWins = recentGames.filter(g => g.won).length;
    const recentRate = recentWins / recentGames.length;

    // Recent form can boost or hurt more than overall record
    return 0.5 + (recentRate * 1.5);
  }

  /**
   * Streak score - momentum matters
   */
  _calculateStreakScore(team) {
    if (!team.current_streak) {
      return 1.0;
    }

    const streakLength = Math.abs(team.current_streak);
    const isWinStreak = team.current_streak > 0;

    // Diminishing returns on long streaks
    const streakImpact = Math.log(streakLength + 1) / 10;

    return isWinStreak
      ? 1.0 + streakImpact
      : 1.0 - streakImpact;
  }

  /**
   * Consistency score - stable teams worth more than volatile ones
   */
  _calculateConsistencyScore(team) {
    if (!team.recent_games || team.recent_games.length < 3) {
      return 1.0;
    }

    // Calculate variance in recent performance
    const recentResults = team.recent_games.slice(-10).map(g => g.won ? 1 : 0);
    const mean = recentResults.reduce((a, b) => a + b, 0) / recentResults.length;
    const variance = recentResults.reduce((sum, val) => {
      return sum + Math.pow(val - mean, 2);
    }, 0) / recentResults.length;

    // Lower variance = more consistent = higher multiplier
    // Variance ranges from 0 (all same) to 0.25 (perfectly alternating)
    const consistency = 1 - (variance * 2); // Convert to 0.5-1.0 range
    return 0.5 + (consistency * 0.5);
  }

  /**
   * Update ELO rating after a game
   */
  updateEloRating(winnerElo, loserElo, expected = null) {
    // Calculate expected win probability
    const expectedWinner = expected || this._expectedScore(winnerElo, loserElo);
    const expectedLoser = 1 - expectedWinner;

    // Update ratings
    const newWinnerElo = winnerElo + this.K_FACTOR * (1 - expectedWinner);
    const newLoserElo = loserElo + this.K_FACTOR * (0 - expectedLoser);

    return {
      winnerElo: Math.round(newWinnerElo),
      loserElo: Math.round(newLoserElo),
      expectedWinProb: expectedWinner
    };
  }

  /**
   * Calculate expected score (win probability) based on ELO
   */
  _expectedScore(ratingA, ratingB) {
    return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  }

  /**
   * Calculate price spread recommendation based on volatility
   */
  calculateRecommendedSpread(team, marketActivity) {
    // Base spread: 0.5%
    let spreadPercent = 0.005;

    // Increase spread for volatile teams
    if (team.recent_games && team.recent_games.length >= 5) {
      const recentResults = team.recent_games.slice(-10).map(g => g.won ? 1 : 0);
      const variance = this._calculateVariance(recentResults);
      spreadPercent += variance * 0.02; // Up to +2% for high volatility
    }

    // Decrease spread for high liquidity
    if (marketActivity && marketActivity.dailyVolume > 10000) {
      spreadPercent *= 0.7;
    }

    return spreadPercent;
  }

  _calculateVariance(values) {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    return values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
  }

  /**
   * Calculate circuit breaker levels - halt trading if price deviates too much
   */
  calculateCircuitBreaker(fairValue) {
    return {
      lowerBound: fairValue * 0.7,  // -30% from fair value
      upperBound: fairValue * 1.3,  // +30% from fair value
      fairValue: fairValue
    };
  }

  /**
   * Evaluate if a market price is reasonable vs fair value
   */
  evaluatePriceDeviation(marketPrice, fairValue) {
    const deviation = Math.abs(marketPrice - fairValue) / fairValue;
    const deviationPercent = deviation * 100;

    let status = 'normal';
    let message = '';

    if (deviationPercent > 30) {
      status = 'halted';
      message = 'Market price deviates >30% from fair value. Trading halted.';
    } else if (deviationPercent > 20) {
      status = 'warning';
      message = 'Market price deviates >20% from fair value. High risk.';
    } else if (deviationPercent > 10) {
      status = 'caution';
      message = 'Market price deviates >10% from fair value.';
    } else {
      status = 'normal';
      message = 'Market price aligned with fair value.';
    }

    return {
      status,
      message,
      deviation: deviationPercent,
      marketPrice,
      fairValue,
      isOvervalued: marketPrice > fairValue,
      isUndervalued: marketPrice < fairValue
    };
  }
}

module.exports = new PricingEngine();
