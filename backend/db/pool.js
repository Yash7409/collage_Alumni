const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'college_connect.db'));

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

module.exports = db;
