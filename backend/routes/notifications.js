const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/pool');
const auth = require('../middleware/auth');

const router = express.Router();

// ── Helper: create a notification ──
function createNotification(user_id, type, title, body, link_type = null, link_id = null) {
  if (!user_id) return;
  try {
    db.prepare(
      `INSERT INTO notifications (id, user_id, type, title, body, link_type, link_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(uuidv4(), user_id, type, title, body, link_type, link_id);
  } catch (e) {
    console.error('[Notification Error]', e.message);
  }
}

// GET /api/notifications — latest 30 notifications
router.get('/', auth, (req, res) => {
  const rows = db.prepare(
    `SELECT * FROM notifications WHERE user_id = ?
     ORDER BY created_at DESC LIMIT 30`
  ).all(req.user.id);
  res.json(rows.map(n => ({ ...n, is_read: Boolean(n.is_read) })));
});

// GET /api/notifications/count — unread count
router.get('/count', auth, (req, res) => {
  const row = db.prepare(
    'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0'
  ).get(req.user.id);
  res.json({ count: row.count });
});

// POST /api/notifications/:id/read
router.post('/:id/read', auth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user.id);
  res.json({ ok: true });
});

// POST /api/notifications/read-all
router.post('/read-all', auth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

module.exports = router;
module.exports.createNotification = createNotification;
