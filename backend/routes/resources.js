const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/pool');
const auth = require('../middleware/auth');

const router = express.Router();

// GET /api/resources
router.get('/', auth, (req, res) => {
  const { category } = req.query;
  let sql = `
    SELECT r.*, u.name as author_name, u.role as author_role, u.avatar_url,
    EXISTS(SELECT 1 FROM resource_upvotes WHERE resource_id=r.id AND user_id=?) as upvoted_by_me
    FROM resources r JOIN users u ON r.author_id=u.id
  `;
  const params = [req.user.id];
  if (category) { sql += ' WHERE r.category=?'; params.push(category); }
  sql += ' ORDER BY r.upvotes DESC, r.created_at DESC';
  const rows = db.prepare(sql).all(...params);
  res.json(rows.map(r => ({ ...r, upvoted_by_me: Boolean(r.upvoted_by_me) })));
});

// POST /api/resources
router.post('/', auth, (req, res) => {
  const { title, description, category, url } = req.body;
  if (!title || !category) return res.status(400).json({ error: 'title and category required' });
  const id = uuidv4();
  db.prepare('INSERT INTO resources (id,author_id,title,description,category,url) VALUES (?,?,?,?,?,?)')
    .run(id, req.user.id, title, description, category, url);
  res.status(201).json(db.prepare('SELECT * FROM resources WHERE id=?').get(id));
});

// POST /api/resources/:id/upvote
router.post('/:id/upvote', auth, (req, res) => {
  const existing = db.prepare('SELECT 1 FROM resource_upvotes WHERE user_id=? AND resource_id=?').get(req.user.id, req.params.id);
  if (existing) {
    db.prepare('DELETE FROM resource_upvotes WHERE user_id=? AND resource_id=?').run(req.user.id, req.params.id);
    db.prepare('UPDATE resources SET upvotes=upvotes-1 WHERE id=?').run(req.params.id);
    res.json({ upvoted: false });
  } else {
    db.prepare('INSERT INTO resource_upvotes (user_id,resource_id) VALUES (?,?)').run(req.user.id, req.params.id);
    db.prepare('UPDATE resources SET upvotes=upvotes+1 WHERE id=?').run(req.params.id);
    res.json({ upvoted: true });
  }
});

module.exports = router;
