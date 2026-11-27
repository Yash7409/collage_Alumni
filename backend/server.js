require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const { connectMongo, mongoose } = require('./db/mongo');

// ══════════════════════════════════════════
//  SECURITY: Fail-fast on missing secrets
// ══════════════════════════════════════════
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  console.error('\n❌ FATAL: JWT_SECRET is missing or too weak in .env file!');
  console.error('   Set JWT_SECRET to a strong random string (min 16 chars).\n');
  process.exit(1);
}

// Auto-initialize SQLite schema on first run
require('./db/init');

// Initialize MongoDB layer (Atlas / Local / Embedded MongoMemoryServer)
connectMongo().then(() => {
  console.log('📦 MongoDB layer active and synchronized.');
}).catch(err => {
  console.warn('MongoDB initialization notice:', err.message);
});

const app = express();

// ── Security Headers (helmet with CSP) ──
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "blob:", "https:", "http:"],
      connectSrc: ["'self'", "http://localhost:*", "http://127.0.0.1:*", "https://remoteok.com", "https://www.arbeitnow.com"]
    }
  },
  crossOriginEmbedderPolicy: false
}));

// ── CORS: Restricted & Configurable ──
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim())
  : ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5173', 'http://127.0.0.1:5173'];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }
    if (origin && allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Blocked by CORS policy'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
}));

// ── Body parsing ──
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ── Rate Limiters ──
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  message: { error: 'Too many login attempts. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  message: { error: 'Too many registration attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 200,
  message: { error: 'Too many requests. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false
});

// ── Static frontend & uploads ──
const clientDist = path.join(__dirname, '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
}
app.use(express.static(path.join(__dirname, '../frontend')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── Rate-limited API Routes ──
app.use('/api', apiLimiter);
app.use('/api/auth/login', loginLimiter);
app.use('/api/auth/register', registerLimiter);

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/posts', require('./routes/posts'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/referrals', require('./routes/referrals'));
app.use('/api/mentorships', require('./routes/mentorships'));
app.use('/api/resources', require('./routes/resources'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/connections', require('./routes/connections'));
app.use('/api/tracker', require('./routes/tracker'));
app.use('/api/groups', require('./routes/groups'));
app.use('/api/resumes', require('./routes/resumes'));
app.use('/api/search', require('./routes/search'));
app.use('/api/career', require('./routes/career'));

// ── Health check ──
app.get('/api/health', (req, res) => res.json({
  status: 'ok',
  db: 'sqlite',
  mongodb: mongoose.connection.readyState === 1
    ? 'connected'
    : (process.env.NODE_ENV === 'production' ? 'disabled-or-unavailable' : 'initializing'),
  time: new Date()
}));

// ── 404 for unhandled API routes ──
app.all('/api/*', (req, res) => {
  res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.path}` });
});

// ── Catch-all: serve frontend SPA ──
app.get('*', (req, res) => {
  const clientIndex = path.join(__dirname, '../client/dist/index.html');
  if (fs.existsSync(clientIndex)) {
    return res.sendFile(clientIndex);
  }
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ── Centralized Error Handler ──
app.use(require('./middleware/errorHandler'));

const PORT = process.env.PORT || 3000;
let serverInstance = null;
if (require.main === module) {
  serverInstance = app.listen(PORT, () => {
    console.log(`\n🎓 College Connect is running!`);
    console.log(`   Open:    http://localhost:${PORT}`);
    console.log(`   Mode:    ${process.env.NODE_ENV || 'development'}`);
    console.log(`   Security: ✅ Helmet, Rate Limiting, JWT Validation\n`);
  });
}

module.exports = app;
