const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/pool');
const auth = require('../middleware/auth');
const { createNotification } = require('./notifications');

const router = express.Router();

// GET /api/posts — cursor-based paginated feed
router.get('/', auth, (req, res) => {
  const { type, cursor, limit } = req.query;
  const numLimit = Math.min(Math.max(parseInt(limit) || 10, 1), 50);

  let conditions = ["(p.group_id IS NULL OR p.group_id = '')"];
  let params = [req.user.id];

  if (type) {
    conditions.push('p.type = ?');
    params.push(type);
  }
  if (cursor) {
    conditions.push('p.created_at < ?');
    params.push(cursor);
  }

  let sql = `
    SELECT p.*, u.name as author_name, u.role as author_role, u.batch_year, u.avatar_url,
    EXISTS(SELECT 1 FROM post_likes WHERE post_id=p.id AND user_id=?) as liked_by_me
    FROM posts p JOIN users u ON p.author_id=u.id
    WHERE ${conditions.join(' AND ')}
    ORDER BY p.created_at DESC
    LIMIT ?
  `;
  params.push(numLimit + 1);

  const rows = db.prepare(sql).all(...params);
  const hasMore = rows.length > numLimit;
  const items = hasMore ? rows.slice(0, numLimit) : rows;
  const posts = items.map(p => ({ ...p, liked_by_me: Boolean(p.liked_by_me) }));
  const nextCursor = posts.length ? posts[posts.length - 1].created_at : null;

  res.json({
    posts,
    has_more: hasMore,
    next_cursor: nextCursor
  });
});

// POST /api/posts
router.post('/', auth, (req, res) => {
  const { type, title, content, company, role, deadline, external_url, tags } = req.body;
  if (!type || !title || !content) return res.status(400).json({ error: 'type, title, content required' });
  const id = uuidv4();
  db.prepare(
    `INSERT INTO posts (id,author_id,type,title,content,company,role,deadline,external_url,tags)
     VALUES (?,?,?,?,?,?,?,?,?,?)`
  ).run(id, req.user.id, type, title, content, company, role, deadline, external_url, JSON.stringify(tags || []));
  res.status(201).json(db.prepare('SELECT * FROM posts WHERE id=?').get(id));
});

// DELETE /api/posts/:id
router.delete('/:id', auth, (req, res) => {
  const post = db.prepare('SELECT author_id FROM posts WHERE id=?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Not found' });
  if (post.author_id !== req.user.id && req.user.role !== 'admin')
    return res.status(403).json({ error: 'Forbidden' });
  db.prepare('DELETE FROM posts WHERE id=?').run(req.params.id);
  res.json({ message: 'Deleted' });
});

// POST /api/posts/:id/like
router.post('/:id/like', auth, (req, res) => {
  const existing = db.prepare('SELECT 1 FROM post_likes WHERE user_id=? AND post_id=?').get(req.user.id, req.params.id);
  if (existing) {
    db.prepare('DELETE FROM post_likes WHERE user_id=? AND post_id=?').run(req.user.id, req.params.id);
    db.prepare('UPDATE posts SET likes_count=likes_count-1 WHERE id=?').run(req.params.id);
    res.json({ liked: false });
  } else {
    db.prepare('INSERT INTO post_likes (user_id,post_id) VALUES (?,?)').run(req.user.id, req.params.id);
    db.prepare('UPDATE posts SET likes_count=likes_count+1 WHERE id=?').run(req.params.id);
    res.json({ liked: true });
  }
});

// GET /api/posts/:id/comments
router.get('/:id/comments', auth, (req, res) => {
  const rows = db.prepare(
    `SELECT c.*, u.name as author_name, u.avatar_url FROM comments c
     JOIN users u ON c.author_id=u.id WHERE c.post_id=? ORDER BY c.created_at ASC`
  ).all(req.params.id);
  res.json(rows);
});

// POST /api/posts/:id/comments — with notification
router.post('/:id/comments', auth, (req, res) => {
  const { content } = req.body;
  if (!content || !content.trim()) return res.status(400).json({ error: 'Content required' });

  const post = db.prepare('SELECT author_id, title FROM posts WHERE id=?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found' });

  const id = uuidv4();
  db.prepare('INSERT INTO comments (id,post_id,author_id,content) VALUES (?,?,?,?)')
    .run(id, req.params.id, req.user.id, content.trim());

  // Notify post author (not self)
  if (post.author_id !== req.user.id) {
    const commenter = db.prepare('SELECT name FROM users WHERE id=?').get(req.user.id);
    createNotification(
      post.author_id,
      'comment',
      `${commenter?.name} commented on your post`,
      `"${content.trim().slice(0, 80)}${content.length > 80 ? '...' : ''}"`,
      'post',
      req.params.id
    );
  }

  res.status(201).json(db.prepare('SELECT * FROM comments WHERE id=?').get(id));
});

module.exports = router;
