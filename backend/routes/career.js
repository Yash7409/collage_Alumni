const express = require('express');
const router = express.Router();
const careerService = require('../services/careerService');
const { verifyToken, optionalToken } = require('../middleware/auth');
const sqliteDb = require('../db/pool');

/**
 * GET /api/career/opportunities
 * Query params: q, type, work_mode, skill, page, limit
 */
router.get('/opportunities', optionalToken, async (req, res, next) => {
  try {
    const { q, type, work_mode, skill, page, limit } = req.query;
    const userId = req.user ? req.user.id : null;

    const result = await careerService.getOpportunities({
      q,
      type,
      work_mode,
      skill,
      page,
      limit,
      userId
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/career/stats
 * Overview numbers for Career Hub dashboard
 */
router.get('/stats', async (req, res, next) => {
  try {
    const totalRow = sqliteDb.prepare('SELECT COUNT(*) as c FROM opportunities WHERE is_active = 1').get();
    const jobsRow = sqliteDb.prepare("SELECT COUNT(*) as c FROM opportunities WHERE is_active = 1 AND type = 'job'").get();
    const internsRow = sqliteDb.prepare("SELECT COUNT(*) as c FROM opportunities WHERE is_active = 1 AND type = 'internship'").get();
    const coursesRow = sqliteDb.prepare("SELECT COUNT(*) as c FROM opportunities WHERE is_active = 1 AND type = 'course'").get();
    const remoteRow = sqliteDb.prepare("SELECT COUNT(*) as c FROM opportunities WHERE is_active = 1 AND work_mode = 'remote'").get();

    res.json({
      total: totalRow ? totalRow.c : 0,
      jobs: jobsRow ? jobsRow.c : 0,
      internships: internsRow ? internsRow.c : 0,
      courses: coursesRow ? coursesRow.c : 0,
      remote: remoteRow ? remoteRow.c : 0
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/career/recommendations
 * Personalized matches for authenticated student/user
 */
router.get('/recommendations', verifyToken, async (req, res, next) => {
  try {
    const user = sqliteDb.prepare('SELECT id, branch, skills FROM users WHERE id = ?').get(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const recommendations = await careerService.getRecommendations(user);
    res.json({ recommendations });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/career/bookmarks
 * Get all bookmarked opportunities for current user
 */
router.get('/bookmarks', verifyToken, async (req, res, next) => {
  try {
    const bookmarks = await careerService.getBookmarks(req.user.id);
    res.json({ bookmarks });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/career/opportunities/:id/bookmark
 * Toggle bookmark for an opportunity
 */
router.post('/opportunities/:id/bookmark', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await careerService.toggleBookmark(req.user.id, id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/career/opportunities/:id/track
 * 1-Click Track to Application Kanban
 */
router.post('/opportunities/:id/track', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;
    const result = await careerService.trackOpportunity(req.user.id, id, notes);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/career/sync
 * Trigger sync of live jobs & opportunities from official APIs
 */
router.post('/sync', verifyToken, async (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin only' });
  }
  try {
    const result = await careerService.syncAll();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/career/opportunities/:id
 * Single opportunity detail
 */
router.get('/opportunities/:id', optionalToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const opp = sqliteDb.prepare('SELECT * FROM opportunities WHERE id = ?').get(id);
    if (!opp) {
      return res.status(404).json({ error: 'Opportunity not found' });
    }

    let is_bookmarked = false;
    if (req.user) {
      const b = sqliteDb.prepare('SELECT id FROM bookmarks WHERE user_id = ? AND opportunity_id = ?').get(req.user.id, id);
      is_bookmarked = Boolean(b);
    }

    res.json({
      ...opp,
      required_skills: JSON.parse(opp.required_skills || '[]'),
      tags: JSON.parse(opp.tags || '[]'),
      is_bookmarked
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
