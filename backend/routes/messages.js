const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/pool');
const auth = require('../middleware/auth');
const { createNotification } = require('./notifications');

const router = express.Router();

// GET /api/messages — inbox with unread counts and last_seen
router.get('/', auth, (req, res) => {
  const currentUserId = req.user.id;

  // Find all distinct conversation partners
  const partners = db.prepare(`
    SELECT DISTINCT
      CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END as other_user
    FROM messages
    WHERE sender_id = ? OR receiver_id = ?
  `).all(currentUserId, currentUserId, currentUserId);

  const inbox = [];
  for (const p of partners) {
    const otherId = p.other_user;
    const user = db.prepare('SELECT id, name, avatar_url, role, last_seen FROM users WHERE id = ?').get(otherId);
    if (!user) continue;

    const lastMsg = db.prepare(`
      SELECT content, created_at, sender_id FROM messages
      WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
      ORDER BY created_at DESC LIMIT 1
    `).get(currentUserId, otherId, otherId, currentUserId);

    const unread = db.prepare(`
      SELECT COUNT(*) as count FROM messages
      WHERE sender_id = ? AND receiver_id = ? AND is_read = 0
    `).get(otherId, currentUserId);

    inbox.push({
      other_user: otherId,
      other_name: user.name,
      avatar_url: user.avatar_url,
      other_role: user.role,
      last_seen: user.last_seen,
      last_message: lastMsg ? lastMsg.content : '',
      created_at: lastMsg ? lastMsg.created_at : null,
      unread_count: unread.count
    });
  }

  // Sort by latest message
  inbox.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  res.json(inbox);
});

// GET /api/messages/:userId — conversation
router.get('/:userId', auth, (req, res) => {
  const otherUser = db.prepare('SELECT id, name, role, last_seen, avatar_url FROM users WHERE id = ?').get(req.params.userId);
  if (!otherUser) return res.status(404).json({ error: 'User not found' });

  const msgs = db.prepare(`
    SELECT m.*, u.name as sender_name FROM messages m
    JOIN users u ON m.sender_id=u.id
    WHERE (m.sender_id=? AND m.receiver_id=?) OR (m.sender_id=? AND m.receiver_id=?)
    ORDER BY m.created_at ASC
  `).all(req.user.id, req.params.userId, req.params.userId, req.user.id);

  // Mark received messages as read
  db.prepare('UPDATE messages SET is_read=1 WHERE receiver_id=? AND sender_id=? AND is_read=0')
    .run(req.user.id, req.params.userId);

  res.json({
    user: otherUser,
    messages: msgs
  });
});

// POST /api/messages/:userId — send
router.post('/:userId', auth, (req, res) => {
  const { content } = req.body;
  if (!content || !content.trim()) return res.status(400).json({ error: 'Content required' });

  const id = uuidv4();
  const trimmed = content.trim();

  db.prepare('INSERT INTO messages (id,sender_id,receiver_id,content) VALUES (?,?,?,?)')
    .run(id, req.user.id, req.params.userId, trimmed);

  const sender = db.prepare('SELECT name FROM users WHERE id=?').get(req.user.id);
  createNotification(
    req.params.userId,
    'message',
    `Message from ${sender?.name || 'Someone'}`,
    trimmed.slice(0, 80),
    'message',
    req.user.id
  );

  const newMsg = db.prepare(`
    SELECT m.*, u.name as sender_name FROM messages m
    JOIN users u ON m.sender_id=u.id WHERE m.id=?
  `).get(id);

  res.status(201).json(newMsg);
});

module.exports = router;
