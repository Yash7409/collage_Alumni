const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/pool');
const auth = require('../middleware/auth');
const { createNotification } = require('./notifications');

const router = express.Router();

// Helper: Get all accepted connection user IDs for a given user
function getConnectedUserIds(userId) {
  const rows = db.prepare(`
    SELECT
      CASE WHEN requester_id = ? THEN receiver_id ELSE requester_id END as friend_id
    FROM connections
    WHERE (requester_id = ? OR receiver_id = ?) AND status = 'accepted'
  `).all(userId, userId, userId);
  return rows.map(r => r.friend_id);
}

// POST /api/connections/request/:targetUserId — Send a connection request
router.post('/request/:targetUserId', auth, (req, res) => {
  const targetId = req.params.targetUserId;
  const currentId = req.user.id;

  if (targetId === currentId) {
    return res.status(400).json({ error: 'You cannot connect with yourself' });
  }

  const target = db.prepare('SELECT id, name, is_verified FROM users WHERE id = ?').get(targetId);
  if (!target || !target.is_verified) {
    return res.status(404).json({ error: 'User not found or not verified' });
  }

  // Check if connection already exists in either direction
  const existing = db.prepare(`
    SELECT * FROM connections
    WHERE (requester_id = ? AND receiver_id = ?) OR (requester_id = ? AND receiver_id = ?)
  `).get(currentId, targetId, targetId, currentId);

  if (existing) {
    if (existing.status === 'accepted') {
      return res.status(400).json({ error: 'You are already connected' });
    }
    if (existing.status === 'pending') {
      if (existing.requester_id === currentId) {
        return res.status(400).json({ error: 'Connection request already sent' });
      } else {
        // Automatically accept if the other person already sent a request
        db.prepare("UPDATE connections SET status = 'accepted', updated_at = datetime('now') WHERE id = ?")
          .run(existing.id);

        const requester = db.prepare('SELECT name FROM users WHERE id = ?').get(currentId);
        createNotification(
          targetId,
          'connect_accepted',
          'Connection Request Accepted 🎉',
          `${requester?.name || 'Someone'} connected with you!`,
          'profile',
          currentId
        );

        return res.json({ message: 'Connected successfully', status: 'accepted', connectionId: existing.id });
      }
    }
    // If rejected previously, reset to pending from current user
    db.prepare(`
      UPDATE connections
      SET requester_id = ?, receiver_id = ?, status = 'pending', updated_at = datetime('now')
      WHERE id = ?
    `).run(currentId, targetId, existing.id);

    const requester = db.prepare('SELECT name FROM users WHERE id = ?').get(currentId);
    createNotification(
      targetId,
      'connect_request',
      'New Connection Request',
      `${requester?.name || 'A college member'} sent you a connection request`,
      'profile',
      currentId
    );

    return res.json({ message: 'Connection request sent', status: 'pending', connectionId: existing.id });
  }

  // Insert fresh request
  const newId = uuidv4();
  db.prepare(`
    INSERT INTO connections (id, requester_id, receiver_id, status)
    VALUES (?, ?, ?, 'pending')
  `).run(newId, currentId, targetId);

  const requester = db.prepare('SELECT name FROM users WHERE id = ?').get(currentId);
  createNotification(
    targetId,
    'connect_request',
    'New Connection Request',
    `${requester?.name || 'A college member'} sent you a connection request`,
    'profile',
    currentId
  );

  res.status(201).json({ message: 'Connection request sent', status: 'pending', connectionId: newId });
});

// PUT /api/connections/:connectionId/accept — Accept connection request
router.put('/:connectionId/accept', auth, (req, res) => {
  const conn = db.prepare('SELECT * FROM connections WHERE id = ?').get(req.params.connectionId);
  if (!conn) return res.status(404).json({ error: 'Connection request not found' });

  if (conn.receiver_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized to accept this request' });
  }

  db.prepare("UPDATE connections SET status = 'accepted', updated_at = datetime('now') WHERE id = ?")
    .run(conn.id);

  const receiver = db.prepare('SELECT name FROM users WHERE id = ?').get(req.user.id);
  createNotification(
    conn.requester_id,
    'connect_accepted',
    'Connection Request Accepted 🎉',
    `${receiver?.name || 'Someone'} accepted your connection request!`,
    'profile',
    req.user.id
  );

  res.json({ message: 'Connection accepted', status: 'accepted' });
});

// PUT /api/connections/:connectionId/reject — Decline connection request
router.put('/:connectionId/reject', auth, (req, res) => {
  const conn = db.prepare('SELECT * FROM connections WHERE id = ?').get(req.params.connectionId);
  if (!conn) return res.status(404).json({ error: 'Connection request not found' });

  if (conn.receiver_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized to decline this request' });
  }

  db.prepare("UPDATE connections SET status = 'rejected', updated_at = datetime('now') WHERE id = ?")
    .run(conn.id);

  res.json({ message: 'Connection declined', status: 'rejected' });
});

// DELETE /api/connections/:targetUserId — Remove connection or cancel sent request
router.delete('/:targetUserId', auth, (req, res) => {
  const targetId = req.params.targetUserId;
  const currentId = req.user.id;

  const result = db.prepare(`
    DELETE FROM connections
    WHERE (requester_id = ? AND receiver_id = ?) OR (requester_id = ? AND receiver_id = ?)
  `).run(currentId, targetId, targetId, currentId);

  if (!result.changes) {
    return res.status(404).json({ error: 'Connection record not found' });
  }

  res.json({ message: 'Connection removed or request cancelled' });
});

// GET /api/connections/status/:targetUserId — Get connection status with target user
router.get('/status/:targetUserId', auth, (req, res) => {
  const targetId = req.params.targetUserId;
  const currentId = req.user.id;

  if (targetId === currentId) {
    return res.json({ status: 'self' });
  }

  const conn = db.prepare(`
    SELECT * FROM connections
    WHERE (requester_id = ? AND receiver_id = ?) OR (requester_id = ? AND receiver_id = ?)
  `).get(currentId, targetId, targetId, currentId);

  if (!conn) {
    return res.json({ status: 'none' });
  }

  if (conn.status === 'accepted') {
    return res.json({ status: 'accepted', connectionId: conn.id });
  }

  if (conn.status === 'pending') {
    if (conn.requester_id === currentId) {
      return res.json({ status: 'pending_sent', connectionId: conn.id });
    } else {
      return res.json({ status: 'pending_received', connectionId: conn.id });
    }
  }

  res.json({ status: 'rejected', connectionId: conn.id });
});

// GET /api/connections/mine — List all accepted connections of current user
router.get('/mine', auth, (req, res) => {
  const friendIds = getConnectedUserIds(req.user.id);
  if (!friendIds.length) {
    return res.json([]);
  }

  const placeholders = friendIds.map(() => '?').join(',');
  const users = db.prepare(`
    SELECT id, name, role, batch_year, branch, current_company, current_role, avatar_url, last_seen
    FROM users
    WHERE id IN (${placeholders})
    ORDER BY name ASC
  `).all(...friendIds);

  res.json(users);
});

// GET /api/connections/incoming — List pending incoming requests
router.get('/incoming', auth, (req, res) => {
  const rows = db.prepare(`
    SELECT c.id as connection_id, c.created_at,
           u.id as user_id, u.name, u.role, u.batch_year, u.branch, u.current_company, u.current_role, u.avatar_url
    FROM connections c
    JOIN users u ON c.requester_id = u.id
    WHERE c.receiver_id = ? AND c.status = 'pending'
    ORDER BY c.created_at DESC
  `).all(req.user.id);

  res.json(rows);
});

// GET /api/connections/mutual/:targetUserId — Get mutual connections between current user and target user
router.get('/mutual/:targetUserId', auth, (req, res) => {
  const targetId = req.params.targetUserId;
  const currentId = req.user.id;

  if (targetId === currentId) {
    return res.json({ count: 0, users: [] });
  }

  const myFriends = getConnectedUserIds(currentId);
  const targetFriends = getConnectedUserIds(targetId);

  const mutualIds = myFriends.filter(id => targetFriends.includes(id));
  if (!mutualIds.length) {
    return res.json({ count: 0, users: [] });
  }

  const placeholders = mutualIds.map(() => '?').join(',');
  const mutualUsers = db.prepare(`
    SELECT id, name, role, current_company, current_role, avatar_url
    FROM users
    WHERE id IN (${placeholders})
    LIMIT 10
  `).all(...mutualIds);

  res.json({
    count: mutualIds.length,
    users: mutualUsers
  });
});

// GET /api/connections/shared-interests/:targetUserId — Calculate shared interests/skills
router.get('/shared-interests/:targetUserId', auth, (req, res) => {
  const targetId = req.params.targetUserId;
  const currentId = req.user.id;

  const me = db.prepare('SELECT branch, batch_year, skills, mentorship_areas, looking_for FROM users WHERE id = ?').get(currentId);
  const target = db.prepare('SELECT branch, batch_year, skills, mentorship_areas, looking_for FROM users WHERE id = ?').get(targetId);

  if (!me || !target) {
    return res.status(404).json({ error: 'User not found' });
  }

  const parseJson = str => {
    try { return JSON.parse(str || '[]'); } catch(e) { return []; }
  };

  const mySkills = parseJson(me.skills).map(s => s.trim().toLowerCase());
  const targetSkillsRaw = parseJson(target.skills);
  const sharedSkills = targetSkillsRaw.filter(s => mySkills.includes(s.trim().toLowerCase()));

  const myMentorAreas = parseJson(me.mentorship_areas).map(s => s.trim().toLowerCase());
  const targetMentorAreasRaw = parseJson(target.mentorship_areas);
  const sharedMentorship = targetMentorAreasRaw.filter(s => myMentorAreas.includes(s.trim().toLowerCase()));

  const myLooking = parseJson(me.looking_for).map(s => s.trim().toLowerCase());
  const targetLookingRaw = parseJson(target.looking_for);
  const sharedLooking = targetLookingRaw.filter(s => myLooking.includes(s.trim().toLowerCase()));

  const sameBranch = Boolean(me.branch && target.branch && me.branch.toLowerCase().trim() === target.branch.toLowerCase().trim());
  const sameBatch = Boolean(me.batch_year && target.batch_year && me.batch_year === target.batch_year);

  res.json({
    sharedSkills,
    sharedMentorship,
    sharedLooking,
    sameBranch,
    sameBatch,
    totalSharedCount: sharedSkills.length + sharedMentorship.length + sharedLooking.length + (sameBranch ? 1 : 0) + (sameBatch ? 1 : 0)
  });
});

module.exports = router;
