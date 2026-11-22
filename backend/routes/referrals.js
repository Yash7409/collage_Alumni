const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/pool');
const auth = require('../middleware/auth');
const { createNotification } = require('./notifications');

const router = express.Router();

// GET /api/referrals
router.get('/', auth, (req, res) => {
  const rows = db.prepare(`
    SELECT r.*, u.name as poster_name, u.role as poster_role, u.batch_year, u.avatar_url,
    EXISTS(SELECT 1 FROM referral_applications WHERE referral_id=r.id AND applicant_id=?) as applied
    FROM referrals r JOIN users u ON r.poster_id=u.id
    WHERE r.is_active=1 ORDER BY r.created_at DESC
  `).all(req.user.id);
  res.json(rows.map(r => ({ ...r, applied: Boolean(r.applied) })));
});

// POST /api/referrals
router.post('/', auth, (req, res) => {
  if (!['recent_grad', 'alumni'].includes(req.user.role))
    return res.status(403).json({ error: 'Only alumni can post referrals' });
  const { company, role, description, slots_available, deadline, jd_url } = req.body;
  if (!company || !role) return res.status(400).json({ error: 'company and role required' });
  const id = uuidv4();
  db.prepare(
    `INSERT INTO referrals (id,poster_id,company,role,description,slots_available,deadline,jd_url)
     VALUES (?,?,?,?,?,?,?,?)`
  ).run(id, req.user.id, company, role, description, slots_available || 1, deadline, jd_url);
  res.status(201).json(db.prepare('SELECT * FROM referrals WHERE id=?').get(id));
});

// POST /api/referrals/:id/apply
router.post('/:id/apply', auth, (req, res) => {
  const { note } = req.body;
  const ref = db.prepare('SELECT poster_id, company, role FROM referrals WHERE id=?').get(req.params.id);
  if (!ref) return res.status(404).json({ error: 'Referral not found' });
  if (ref.poster_id === req.user.id) return res.status(400).json({ error: 'Cannot apply to your own referral' });

  try {
    const id = uuidv4();
    db.prepare('INSERT INTO referral_applications (id,referral_id,applicant_id,note) VALUES (?,?,?,?)')
      .run(id, req.params.id, req.user.id, note);

    const applicant = db.prepare('SELECT name FROM users WHERE id=?').get(req.user.id);
    createNotification(
      ref.poster_id,
      'referral_application',
      `New Referral Application: ${ref.company}`,
      `${applicant?.name || 'A student'} applied for ${ref.role}`,
      'referral',
      req.params.id
    );

    // Auto-sync into student's Job Tracker
    try {
      const trackerId = uuidv4();
      db.prepare(`
        INSERT INTO job_applications (
          id, user_id, company, role, type, status,
          job_url, notes, referral_id
        ) VALUES (?, ?, ?, ?, 'full_time', 'applied', ?, ?, ?)
      `).run(
        trackerId,
        req.user.id,
        ref.company,
        ref.role,
        ref.jd_url || null,
        note ? `Referral Note: "${note}"` : 'Applied via College Connect Referral Board',
        req.params.id
      );
    } catch (err) {
      // Non-blocking
    }

    res.status(201).json(db.prepare('SELECT * FROM referral_applications WHERE id=?').get(id));
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Already applied' });
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/referrals/:id/applications
router.get('/:id/applications', auth, (req, res) => {
  const ref = db.prepare('SELECT poster_id FROM referrals WHERE id=?').get(req.params.id);
  if (!ref) return res.status(404).json({ error: 'Not found' });
  if (ref.poster_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  const rows = db.prepare(`
    SELECT ra.*, u.name, u.email, u.batch_year, u.branch, u.role as applicant_role, u.avatar_url
    FROM referral_applications ra JOIN users u ON ra.applicant_id=u.id
    WHERE ra.referral_id=? ORDER BY ra.created_at ASC
  `).all(req.params.id);
  res.json(rows);
});

// PUT /api/referrals/applications/:appId
router.put('/applications/:appId', auth, (req, res) => {
  const { status } = req.body;
  if (!['accepted', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid status' });

  const appRecord = db.prepare(`
    SELECT ra.*, r.poster_id, r.company, r.role
    FROM referral_applications ra
    JOIN referrals r ON ra.referral_id = r.id
    WHERE ra.id = ?
  `).get(req.params.appId);

  if (!appRecord) return res.status(404).json({ error: 'Application not found' });
  if (appRecord.poster_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });

  db.prepare('UPDATE referral_applications SET status=? WHERE id=?').run(status, req.params.appId);

  // Sync stage to student's Job Tracker if referral is tracked
  try {
    if (status === 'accepted') {
      db.prepare("UPDATE job_applications SET status = 'interview', updated_at = datetime('now') WHERE referral_id = ? AND user_id = ?")
        .run(appRecord.referral_id, appRecord.applicant_id);
    } else if (status === 'rejected') {
      db.prepare("UPDATE job_applications SET status = 'rejected', updated_at = datetime('now') WHERE referral_id = ? AND user_id = ?")
        .run(appRecord.referral_id, appRecord.applicant_id);
    }
  } catch (err) {
    // Non-blocking
  }

  // Notify applicant
  const poster = db.prepare('SELECT name FROM users WHERE id=?').get(req.user.id);
  createNotification(
    appRecord.applicant_id,
    'referral_update',
    `Referral Application ${status === 'accepted' ? 'Accepted 🎉' : 'Declined'}`,
    `${poster?.name || 'The referrer'} has ${status} your referral application for ${appRecord.company} (${appRecord.role}).`,
    'referral',
    appRecord.referral_id
  );

  res.json(db.prepare('SELECT * FROM referral_applications WHERE id=?').get(req.params.appId));
});

module.exports = router;
