const express = require('express');
const db = require('../db/pool');
const auth = require('../middleware/auth');

const router = express.Router();

// GET /api/search?q=query&category=all
router.get('/', auth, (req, res) => {
  const query = (req.query.q || '').trim();
  const category = (req.query.category || 'all').toLowerCase();

  if (!query || query.length < 2) {
    return res.json({
      query: '',
      results: {
        users: [],
        posts: [],
        referrals: [],
        resources: [],
        groups: [],
        opportunities: []
      },
      total: 0
    });
  }

  const like = `%${query}%`;
  const results = {
    users: [],
    posts: [],
    referrals: [],
    resources: [],
    groups: [],
    opportunities: []
  };

  // 1. Users
  if (['all', 'users'].includes(category)) {
    results.users = db.prepare(`
      SELECT id, name, role, batch_year, branch, current_company, current_role, avatar_url, skills
      FROM users
      WHERE is_verified = 1 AND id != ? AND (
        name LIKE ? OR current_company LIKE ? OR current_role LIKE ? OR branch LIKE ? OR skills LIKE ?
      )
      LIMIT 10
    `).all(req.user.id, like, like, like, like, like).map(u => ({
      ...u,
      skills: JSON.parse(u.skills || '[]')
    }));
  }

  // 2. Posts
  if (['all', 'posts'].includes(category)) {
    results.posts = db.prepare(`
      SELECT p.id, p.title, p.content, p.type, p.company, p.created_at,
             u.name as author_name, u.role as author_role
      FROM posts p
      JOIN users u ON p.author_id = u.id
      WHERE (p.group_id IS NULL OR p.group_id = '') AND (
        p.title LIKE ? OR p.content LIKE ? OR p.company LIKE ? OR p.tags LIKE ?
      )
      ORDER BY p.created_at DESC
      LIMIT 10
    `).all(like, like, like, like);
  }

  // 3. Referrals
  if (['all', 'referrals'].includes(category)) {
    results.referrals = db.prepare(`
      SELECT r.id, r.company, r.role, r.description, r.slots_available, r.deadline, r.created_at,
             u.name as poster_name, u.current_company as poster_company
      FROM referrals r
      JOIN users u ON r.poster_id = u.id
      WHERE r.is_active = 1 AND (
        r.company LIKE ? OR r.role LIKE ? OR r.description LIKE ?
      )
      ORDER BY r.created_at DESC
      LIMIT 10
    `).all(like, like, like);
  }

  // 4. Resources
  if (['all', 'resources'].includes(category)) {
    results.resources = db.prepare(`
      SELECT r.id, r.title, r.category, r.description, r.url, r.upvotes, r.created_at,
             u.name as author_name
      FROM resources r
      JOIN users u ON r.author_id = u.id
      WHERE r.title LIKE ? OR r.description LIKE ? OR r.category LIKE ?
      ORDER BY r.upvotes DESC, r.created_at DESC
      LIMIT 10
    `).all(like, like, like);
  }

  // 5. Groups
  if (['all', 'groups'].includes(category)) {
    results.groups = db.prepare(`
      SELECT g.id, g.name, g.description, g.category, g.icon, g.cover_gradient,
             (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) AS members_count
      FROM groups g
      WHERE g.name LIKE ? OR g.description LIKE ? OR g.category LIKE ?
      ORDER BY members_count DESC
      LIMIT 10
    `).all(like, like, like);
  }

  // 6. Career Hub Opportunities (Jobs, Internships, Verified Courses)
  if (['all', 'opportunities'].includes(category)) {
    results.opportunities = db.prepare(`
      SELECT id, title, company, type, work_mode, location, salary_or_stipend, source_name, apply_url, required_skills
      FROM opportunities
      WHERE is_active = 1 AND (
        title LIKE ? OR company LIKE ? OR description LIKE ? OR required_skills LIKE ?
      )
      ORDER BY created_at DESC
      LIMIT 10
    `).all(like, like, like, like).map(o => ({
      ...o,
      required_skills: JSON.parse(o.required_skills || '[]')
    }));
  }

  const total = results.users.length + results.posts.length + results.referrals.length + results.resources.length + results.groups.length + results.opportunities.length;

  res.json({
    query,
    results,
    total
  });
});

module.exports = router;
