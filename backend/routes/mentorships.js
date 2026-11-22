const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/pool');
const auth = require('../middleware/auth');
const { createNotification } = require('./notifications');

const router = express.Router();

// GET /api/mentorships/mentors
router.get('/mentors', auth, (req, res) => {
  const rows = db.prepare(`
    SELECT id,name,role,batch_year,branch,current_company,current_role,bio,mentorship_areas,avatar_url
    FROM users WHERE open_to_mentor=1 AND is_verified=1 AND id!=?
    ORDER BY created_at DESC
  `).all(req.user.id);
  res.json(rows.map(u => ({
    ...u,
    mentorship_areas: JSON.parse(u.mentorship_areas || '[]')
  })));
});

// POST /api/mentorships/request/:mentorId
router.post('/request/:mentorId', auth, (req, res) => {
  const { goal } = req.body;
  const existing = db.prepare('SELECT id FROM mentorships WHERE mentor_id=? AND mentee_id=?').get(req.params.mentorId, req.user.id);
  if (existing) return res.status(409).json({ error: 'Request already sent' });
  
  const id = uuidv4();
  db.prepare('INSERT INTO mentorships (id,mentor_id,mentee_id,goal) VALUES (?,?,?,?)').run(id, req.params.mentorId, req.user.id, goal);

  // Send notification to mentor
  const mentee = db.prepare('SELECT name FROM users WHERE id=?').get(req.user.id);
  createNotification(
    req.params.mentorId,
    'mentorship_request',
    `New Mentorship Request from ${mentee?.name || 'a student'}`,
    goal ? `Goal: "${goal.slice(0, 100)}${goal.length > 100 ? '...' : ''}"` : 'New mentorship guidance request received.',
    'mentorship',
    id
  );

  res.status(201).json(db.prepare('SELECT * FROM mentorships WHERE id=?').get(id));
});

// GET /api/mentorships/incoming
router.get('/incoming', auth, (req, res) => {
  const rows = db.prepare(`
    SELECT m.*, u.name as mentee_name, u.batch_year, u.branch, u.role as mentee_role, u.id as mentee_id, u.avatar_url
    FROM mentorships m JOIN users u ON m.mentee_id=u.id
    WHERE m.mentor_id=? ORDER BY m.created_at DESC
  `).all(req.user.id);
  res.json(rows);
});

// GET /api/mentorships/mine
router.get('/mine', auth, (req, res) => {
  const rows = db.prepare(`
    SELECT m.*, u.name as mentor_name, u.current_company, u.role as mentor_role, u.avatar_url
    FROM mentorships m JOIN users u ON m.mentor_id=u.id
    WHERE m.mentee_id=? ORDER BY m.created_at DESC
  `).all(req.user.id);
  res.json(rows);
});

// PUT /api/mentorships/:id
router.put('/:id', auth, (req, res) => {
  const { status } = req.body;
  if (!['active', 'completed', 'rejected'].includes(status))
    return res.status(400).json({ error: 'Invalid status' });

  const record = db.prepare('SELECT * FROM mentorships WHERE id=? AND mentor_id=?').get(req.params.id, req.user.id);
  if (!record) return res.status(404).json({ error: 'Not found or not authorized' });

  const result = db.prepare('UPDATE mentorships SET status=? WHERE id=? AND mentor_id=?').run(status, req.params.id, req.user.id);
  if (!result.changes) return res.status(404).json({ error: 'Update failed' });

  // Notify mentee
  const mentor = db.prepare('SELECT name FROM users WHERE id=?').get(req.user.id);
  const statusLabels = { active: 'accepted', completed: 'marked completed', rejected: 'declined' };
  createNotification(
    record.mentee_id,
    'mentorship_update',
    `Mentorship Request ${statusLabels[status] || status}`,
    `${mentor?.name || 'Your mentor'} has ${statusLabels[status] || status} your mentorship request.`,
    'mentorship',
    req.params.id
  );

  res.json(db.prepare('SELECT * FROM mentorships WHERE id=?').get(req.params.id));
});

module.exports = router;
