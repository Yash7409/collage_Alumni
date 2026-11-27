const jwt = require('jsonwebtoken');
const db = require('../db/pool');

// ── Fail-fast: JWT_SECRET must be set ──
const JWT_SECRET = process.env.JWT_SECRET;

function authMiddleware(req, res, next) {
  if (!JWT_SECRET) {
    return res.status(500).json({ error: 'Server misconfiguration: JWT_SECRET not set' });
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT id, role, is_verified FROM users WHERE id = ?').get(decoded.id);
    if (!user) return res.status(401).json({ error: 'User no longer exists' });
    if (!user.is_verified) return res.status(403).json({ error: 'Your account is pending verification' });
    req.user = { id: user.id, role: user.role };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token. Please log in again.' });
  }
}

function optionalToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT id, role, is_verified FROM users WHERE id = ?').get(decoded.id);
    if (user && user.is_verified) {
      req.user = { id: user.id, role: user.role };
    }
  } catch (err) {
    // Ignore invalid optional token
  }
  next();
}

// ── Role-based authorization ──
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Access denied. Required role: ${roles.join(' or ')}` });
    }
    next();
  };
}

module.exports = authMiddleware;
module.exports.verifyToken = authMiddleware;
module.exports.optionalToken = optionalToken;
module.exports.requireRole = requireRole;
