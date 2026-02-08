const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class Database {
  constructor() {
    this.db = new sqlite3.Database(path.join(__dirname, 'sports-exchange.db'));
    this.initialize();
  }

  initialize() {
    this.db.serialize(() => {
      // Teams table with ELO and performance tracking
      this.db.run(`
        CREATE TABLE IF NOT EXISTS teams (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          wins INTEGER DEFAULT 0,
          losses INTEGER DEFAULT 0,
          elo_rating INTEGER DEFAULT 1500,
          base_price REAL DEFAULT 1000.0,
          last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // User portfolios
      this.db.run(`
        CREATE TABLE IF NOT EXISTS portfolios (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id TEXT NOT NULL,
          team_id INTEGER NOT NULL,
          shares REAL DEFAULT 0,
          FOREIGN KEY (team_id) REFERENCES teams(id),
          UNIQUE(user_id, team_id)
        )
      `);

      // Transactions history (legacy - kept for backward compatibility)
      this.db.run(`
        CREATE TABLE IF NOT EXISTS transactions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id TEXT NOT NULL,
          team_id INTEGER NOT NULL,
          type TEXT NOT NULL,
          shares REAL NOT NULL,
          price REAL NOT NULL,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (team_id) REFERENCES teams(id)
        )
      `);

      // Orders table - central limit order book
      this.db.run(`
        CREATE TABLE IF NOT EXISTS orders (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id TEXT NOT NULL,
          team_id INTEGER NOT NULL,
          side TEXT NOT NULL,
          order_type TEXT NOT NULL,
          price REAL NOT NULL,
          quantity REAL NOT NULL,
          filled_quantity REAL DEFAULT 0,
          status TEXT DEFAULT 'active',
          created_at INTEGER NOT NULL,
          updated_at INTEGER DEFAULT NULL,
          FOREIGN KEY (team_id) REFERENCES teams(id),
          CHECK (side IN ('buy', 'sell')),
          CHECK (order_type IN ('limit', 'market')),
          CHECK (status IN ('active', 'partial', 'filled', 'cancelled'))
        )
      `);

      // Trades table - executed trades between orders
      this.db.run(`
        CREATE TABLE IF NOT EXISTS trades (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          team_id INTEGER NOT NULL,
          buyer_id TEXT NOT NULL,
          seller_id TEXT NOT NULL,
          price REAL NOT NULL,
          quantity REAL NOT NULL,
          taker_order_id INTEGER NOT NULL,
          maker_order_id INTEGER NOT NULL,
          executed_at INTEGER NOT NULL,
          FOREIGN KEY (team_id) REFERENCES teams(id),
          FOREIGN KEY (taker_order_id) REFERENCES orders(id),
          FOREIGN KEY (maker_order_id) REFERENCES orders(id)
        )
      `);

      // User balances
      this.db.run(`
        CREATE TABLE IF NOT EXISTS users (
          user_id TEXT PRIMARY KEY,
          cash_balance REAL DEFAULT 50000.0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Games/matches
      this.db.run(`
        CREATE TABLE IF NOT EXISTS games (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          team1_id INTEGER NOT NULL,
          team2_id INTEGER NOT NULL,
          winner_id INTEGER,
          team1_score INTEGER DEFAULT NULL,
          team2_score INTEGER DEFAULT NULL,
          played_at INTEGER NOT NULL,
          FOREIGN KEY (team1_id) REFERENCES teams(id),
          FOREIGN KEY (team2_id) REFERENCES teams(id),
          FOREIGN KEY (winner_id) REFERENCES teams(id)
        )
      `);

      // Market statistics for teams
      this.db.run(`
        CREATE TABLE IF NOT EXISTS market_stats (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          team_id INTEGER NOT NULL,
          date DATE NOT NULL,
          open_price REAL,
          high_price REAL,
          low_price REAL,
          close_price REAL,
          volume REAL DEFAULT 0,
          num_trades INTEGER DEFAULT 0,
          FOREIGN KEY (team_id) REFERENCES teams(id),
          UNIQUE(team_id, date)
        )
      `);

      // Create indexes for performance
      this.db.run('CREATE INDEX IF NOT EXISTS idx_orders_team_status ON orders(team_id, status)');
      this.db.run('CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id)');
      this.db.run('CREATE INDEX IF NOT EXISTS idx_trades_team ON trades(team_id, executed_at DESC)');
      this.db.run('CREATE INDEX IF NOT EXISTS idx_trades_time ON trades(executed_at DESC)');
      this.db.run('CREATE INDEX IF NOT EXISTS idx_games_team ON games(team1_id, team2_id, played_at DESC)');
      this.db.run('CREATE INDEX IF NOT EXISTS idx_portfolios_user ON portfolios(user_id)');
    });
  }

  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      });
    });
  }

  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  close() {
    return new Promise((resolve, reject) => {
      this.db.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
}

module.exports = new Database();
