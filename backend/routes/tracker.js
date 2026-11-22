const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/pool');
const auth = require('../middleware/auth');

const router = express.Router();

const VALID_STAGES = ['applied', 'assessment', 'interview', 'offer', 'rejected'];
const VALID_TYPES = ['internship', 'full_time', 'contract'];

// GET /api/tracker — list all applications for current user
router.get('/', auth, (req, res) => {
  const { status, type, search } = req.query;
  let conditions = ['user_id = ?'];
  let params = [req.user.id];

  if (status && VALID_STAGES.includes(status)) {
    conditions.push('status = ?');
    params.push(status);
  }

  if (type && VALID_TYPES.includes(type)) {
    conditions.push('type = ?');
    params.push(type);
  }

  if (search) {
    conditions.push('(company LIKE ? OR role LIKE ? OR location LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const rows = db.prepare(`
    SELECT * FROM job_applications
    WHERE ${conditions.join(' AND ')}
    ORDER BY
      CASE status
        WHEN 'offer' THEN 1
        WHEN 'interview' THEN 2
        WHEN 'assessment' THEN 3
        WHEN 'applied' THEN 4
        WHEN 'rejected' THEN 5
        ELSE 6
      END,
      updated_at DESC
  `).all(...params);

  res.json(rows);
});

// GET /api/tracker/stats — get count per stage
router.get('/stats', auth, (req, res) => {
  const stats = {
    applied: 0,
    assessment: 0,
    interview: 0,
    offer: 0,
    rejected: 0,
    total: 0
  };

  const rows = db.prepare(`
    SELECT status, COUNT(*) as count
    FROM job_applications
    WHERE user_id = ?
    GROUP BY status
  `).all(req.user.id);

  for (const r of rows) {
    if (stats.hasOwnProperty(r.status)) {
      stats[r.status] = r.count;
    }
    stats.total += r.count;
  }

  res.json(stats);
});

// GET /api/tracker/:id — single application
router.get('/:id', auth, (req, res) => {
  const app = db.prepare('SELECT * FROM job_applications WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!app) return res.status(404).json({ error: 'Application not found' });
  res.json(app);
});

// POST /api/tracker — add new application
router.post('/', auth, (req, res) => {
  const { company, role, type, status, location, salary_or_stipend, applied_date, next_round_date, job_url, notes, referral_id } = req.body;

  if (!company || !company.trim() || !role || !role.trim()) {
    return res.status(400).json({ error: 'Company and Role are required' });
  }

  const appStatus = VALID_STAGES.includes(status) ? status : 'applied';
  const appType = VALID_TYPES.includes(type) ? type : 'internship';
  const id = uuidv4();

  db.prepare(`
    INSERT INTO job_applications (
      id, user_id, company, role, type, status,
      location, salary_or_stipend, applied_date, next_round_date,
      job_url, notes, referral_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.user.id,
    company.trim(),
    role.trim(),
    appType,
    appStatus,
    location ? location.trim() : null,
    salary_or_stipend ? salary_or_stipend.trim() : null,
    applied_date || new Date().toISOString().split('T')[0],
    next_round_date || null,
    job_url ? job_url.trim() : null,
    notes ? notes.trim() : null,
    referral_id || null
  );

  const created = db.prepare('SELECT * FROM job_applications WHERE id = ?').get(id);
  res.status(201).json(created);
});

// PUT /api/tracker/:id — update application details
router.put('/:id', auth, (req, res) => {
  const existing = db.prepare('SELECT id FROM job_applications WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Application not found' });

  const { company, role, type, status, location, salary_or_stipend, applied_date, next_round_date, job_url, notes } = req.body;

  if (!company || !company.trim() || !role || !role.trim()) {
    return res.status(400).json({ error: 'Company and Role are required' });
  }

  const appStatus = VALID_STAGES.includes(status) ? status : 'applied';
  const appType = VALID_TYPES.includes(type) ? type : 'internship';

  db.prepare(`
    UPDATE job_applications
    SET company = ?, role = ?, type = ?, status = ?,
        location = ?, salary_or_stipend = ?, applied_date = ?, next_round_date = ?,
        job_url = ?, notes = ?, updated_at = datetime('now')
    WHERE id = ? AND user_id = ?
  `).run(
    company.trim(),
    role.trim(),
    appType,
    appStatus,
    location ? location.trim() : null,
    salary_or_stipend ? salary_or_stipend.trim() : null,
    applied_date || null,
    next_round_date || null,
    job_url ? job_url.trim() : null,
    notes ? notes.trim() : null,
    req.params.id,
    req.user.id
  );

  const updated = db.prepare('SELECT * FROM job_applications WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// PUT /api/tracker/:id/stage — quick move to new stage
router.put('/:id/stage', auth, (req, res) => {
  const { status } = req.body;
  if (!VALID_STAGES.includes(status)) {
    return res.status(400).json({ error: 'Invalid stage' });
  }

  const result = db.prepare(`
    UPDATE job_applications
    SET status = ?, updated_at = datetime('now')
    WHERE id = ? AND user_id = ?
  `).run(status, req.params.id, req.user.id);

  if (!result.changes) {
    return res.status(404).json({ error: 'Application not found' });
  }

  const updated = db.prepare('SELECT * FROM job_applications WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// DELETE /api/tracker/:id — delete application
router.delete('/:id', auth, (req, res) => {
  const result = db.prepare('DELETE FROM job_applications WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user.id);
  if (!result.changes) {
    return res.status(404).json({ error: 'Application not found' });
  }
  res.json({ message: 'Application deleted successfully' });
});

module.exports = router;
