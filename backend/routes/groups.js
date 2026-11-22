const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/pool');
const auth = require('../middleware/auth');

const router = express.Router();

const VALID_CATEGORIES = ['branch', 'batch', 'placement', 'interest'];

// Helper to resolve group ID (supports id or slug)
function resolveGroup(identifier) {
  return db.prepare('SELECT * FROM groups WHERE id = ? OR slug = ?').get(identifier, identifier);
}

// GET /api/groups — list groups with stats and membership
router.get('/', auth, (req, res) => {
  const { category, search, my } = req.query;
  const conditions = [];
  const params = [req.user.id];

  if (category && VALID_CATEGORIES.includes(category)) {
    conditions.push('g.category = ?');
    params.push(category);
  }

  if (search && search.trim()) {
    conditions.push('(g.name LIKE ? OR g.description LIKE ?)');
    params.push(`%${search.trim()}%`, `%${search.trim()}%`);
  }

  if (my === 'true') {
    conditions.push('EXISTS(SELECT 1 FROM group_members WHERE group_id = g.id AND user_id = ?)');
    params.push(req.user.id);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const groups = db.prepare(`
    SELECT g.*,
      (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) AS members_count,
      (SELECT COUNT(*) FROM posts WHERE group_id = g.id) AS posts_count,
      EXISTS(SELECT 1 FROM group_members WHERE group_id = g.id AND user_id = ?) AS is_member
    FROM groups g
    ${whereClause}
    ORDER BY is_member DESC, members_count DESC, g.name ASC
  `).all(...params);

  res.json(groups.map(g => ({
    ...g,
    is_member: Boolean(g.is_member)
  })));
});

// GET /api/groups/:id — single group details
router.get('/:id', auth, (req, res) => {
  const group = resolveGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });

  const stats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM group_members WHERE group_id = ?) AS members_count,
      (SELECT COUNT(*) FROM posts WHERE group_id = ?) AS posts_count,
      (SELECT role FROM group_members WHERE group_id = ? AND user_id = ?) AS my_role
  `).get(group.id, group.id, group.id, req.user.id);

  res.json({
    ...group,
    members_count: stats.members_count || 0,
    posts_count: stats.posts_count || 0,
    is_member: Boolean(stats.my_role),
    my_role: stats.my_role || null
  });
});

// POST /api/groups — create new custom group
router.post('/', auth, (req, res) => {
  const { name, category, description, icon, cover_gradient } = req.body;

  if (!name || !name.trim() || !description || !description.trim()) {
    return res.status(400).json({ error: 'Group name and description are required' });
  }

  const grpCategory = VALID_CATEGORIES.includes(category) ? category : 'interest';
  const id = uuidv4();
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + id.slice(0, 4);

  db.prepare(`
    INSERT INTO groups (id, name, slug, category, description, icon, cover_gradient, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  `).run(
    id,
    name.trim(),
    slug,
    grpCategory,
    description.trim(),
    icon || '👥',
    cover_gradient || 'linear-gradient(135deg, #4f46e5, #06b6d4)',
    req.user.id
  );

  // Add creator as admin
  db.prepare(`
    INSERT INTO group_members (id, group_id, user_id, role, joined_at)
    VALUES (?, ?, ?, 'admin', datetime('now'))
  `).run(uuidv4(), id, req.user.id);

  const created = db.prepare(`
    SELECT g.*, 1 AS members_count, 0 AS posts_count, 1 AS is_member
    FROM groups g WHERE g.id = ?
  `).get(id);

  res.status(201).json({ ...created, is_member: true });
});

// POST /api/groups/:id/join — join group
router.post('/:id/join', auth, (req, res) => {
  const group = resolveGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });

  const existing = db.prepare('SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?')
    .get(group.id, req.user.id);

  if (!existing) {
    db.prepare(`
      INSERT INTO group_members (id, group_id, user_id, role, joined_at)
      VALUES (?, ?, ?, 'member', datetime('now'))
    `).run(uuidv4(), group.id, req.user.id);
  }

  const count = db.prepare('SELECT COUNT(*) as count FROM group_members WHERE group_id = ?')
    .get(group.id).count;

  res.json({ joined: true, members_count: count });
});

// POST /api/groups/:id/leave — leave group
router.post('/:id/leave', auth, (req, res) => {
  const group = resolveGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });

  db.prepare('DELETE FROM group_members WHERE group_id = ? AND user_id = ?')
    .run(group.id, req.user.id);

  const count = db.prepare('SELECT COUNT(*) as count FROM group_members WHERE group_id = ?')
    .get(group.id).count;

  res.json({ joined: false, members_count: count });
});

// GET /api/groups/:id/members — list members in group
router.get('/:id/members', auth, (req, res) => {
  const group = resolveGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });

  const members = db.prepare(`
    SELECT u.id, u.name, u.role, u.branch, u.batch_year, u.current_company, u.current_role, u.avatar_url,
      gm.role AS member_role, gm.joined_at,
      CASE
        WHEN u.id = ? THEN 'self'
        WHEN EXISTS(SELECT 1 FROM connections WHERE status = 'accepted' AND ((requester_id = ? AND receiver_id = u.id) OR (requester_id = u.id AND receiver_id = ?))) THEN 'connected'
        WHEN EXISTS(SELECT 1 FROM connections WHERE requester_id = ? AND receiver_id = u.id AND status = 'pending') THEN 'pending_sent'
        WHEN EXISTS(SELECT 1 FROM connections WHERE requester_id = u.id AND receiver_id = ? AND status = 'pending') THEN 'pending_received'
        ELSE 'none'
      END AS connection_status
    FROM group_members gm
    JOIN users u ON gm.user_id = u.id
    WHERE gm.group_id = ?
    ORDER BY
      CASE gm.role WHEN 'admin' THEN 1 WHEN 'moderator' THEN 2 ELSE 3 END,
      gm.joined_at ASC
  `).all(req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, group.id);

  res.json(members);
});

// GET /api/groups/:id/posts — list group discussions
router.get('/:id/posts', auth, (req, res) => {
  const group = resolveGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });

  const posts = db.prepare(`
    SELECT p.*,
      u.name AS author_name, u.role AS author_role, u.branch AS author_branch, u.batch_year, u.avatar_url,
      EXISTS(SELECT 1 FROM post_likes WHERE post_id = p.id AND user_id = ?) AS liked_by_me,
      (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count
    FROM posts p
    JOIN users u ON p.author_id = u.id
    WHERE p.group_id = ?
    ORDER BY p.created_at DESC
    LIMIT 60
  `).all(req.user.id, group.id);

  res.json(posts.map(p => ({
    ...p,
    liked_by_me: Boolean(p.liked_by_me)
  })));
});

// POST /api/groups/:id/posts — create post inside group
router.post('/:id/posts', auth, (req, res) => {
  const group = resolveGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });

  const { title, content, type, company, role, external_url, tags } = req.body;
  if (!title || !title.trim() || !content || !content.trim()) {
    return res.status(400).json({ error: 'Title and content are required' });
  }

  const postType = ['job','internship','experience','resource','event','ask','general'].includes(type) ? type : 'general';
  const id = uuidv4();

  // Auto-join the group if not already a member
  const memberCheck = db.prepare('SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?')
    .get(group.id, req.user.id);
  if (!memberCheck) {
    db.prepare(`
      INSERT INTO group_members (id, group_id, user_id, role, joined_at)
      VALUES (?, ?, ?, 'member', datetime('now'))
    `).run(uuidv4(), group.id, req.user.id);
  }

  db.prepare(`
    INSERT INTO posts (
      id, author_id, group_id, type, title, content, company, role, external_url, tags, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  `).run(
    id,
    req.user.id,
    group.id,
    postType,
    title.trim(),
    content.trim(),
    company ? company.trim() : null,
    role ? role.trim() : null,
    external_url ? external_url.trim() : null,
    JSON.stringify(tags || [])
  );

  const created = db.prepare(`
    SELECT p.*,
      u.name AS author_name, u.role AS author_role, u.branch AS author_branch, u.batch_year, u.avatar_url,
      0 AS liked_by_me, 0 AS comments_count
    FROM posts p
    JOIN users u ON p.author_id = u.id
    WHERE p.id = ?
  `).get(id);

  res.status(201).json({ ...created, liked_by_me: false });
});

module.exports = router;
