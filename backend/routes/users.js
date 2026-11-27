const express = require('express');
const { v4: uuidv4 } = require('uuid');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db/pool');
const auth = require('../middleware/auth');
const { createNotification } = require('./notifications');

const router = express.Router();

// Multer Storage Configuration
const uploadsDir = path.join(__dirname, '../uploads/avatars');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    cb(null, `avatar-${uuidv4()}.upload`);
  }
});

const uploadAvatar = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB limit
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, WebP, and GIF images are allowed (max 2MB)'));
    }
  }
});

function detectImageType(file) {
  const signature = fs.readFileSync(file.path).subarray(0, 12);

  if (signature[0] === 0xff && signature[1] === 0xd8 && signature[2] === 0xff) {
    return { mime: 'image/jpeg', extension: '.jpg' };
  }
  if (signature.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: 'image/png', extension: '.png' };
  }
  if (signature.subarray(0, 6).toString('ascii') === 'GIF87a' ||
      signature.subarray(0, 6).toString('ascii') === 'GIF89a') {
    return { mime: 'image/gif', extension: '.gif' };
  }
  if (signature.subarray(0, 4).toString('ascii') === 'RIFF' &&
      signature.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { mime: 'image/webp', extension: '.webp' };
  }
  return null;
}

function parseUser(u) {
  if (!u) return null;
  return {
    ...u,
    skills: JSON.parse(u.skills || '[]'),
    mentorship_areas: JSON.parse(u.mentorship_areas || '[]'),
    looking_for: JSON.parse(u.looking_for || '[]'),
    open_to_mentor: Boolean(u.open_to_mentor),
    open_to_messages: Boolean(u.open_to_messages),
    is_verified: Boolean(u.is_verified),
    theme_preference: u.theme_preference || 'system',
  };
}

// Helper: Get user's accepted friends
function getAcceptedFriends(userId) {
  return db.prepare(`
    SELECT CASE WHEN requester_id = ? THEN receiver_id ELSE requester_id END as friend_id
    FROM connections
    WHERE (requester_id = ? OR receiver_id = ?) AND status = 'accepted'
  `).all(userId, userId, userId).map(r => r.friend_id);
}

// PUT /api/users/me/ping — update last_seen for online status
router.put('/me/ping', auth, (req, res) => {
  db.prepare("UPDATE users SET last_seen = datetime('now') WHERE id = ?").run(req.user.id);
  res.json({ ok: true });
});

// PUT /api/users/theme — save user theme preference
router.put('/theme', auth, (req, res) => {
  const { theme } = req.body;
  if (!theme || !['light', 'dark', 'system'].includes(theme)) {
    return res.status(400).json({ error: 'Invalid theme. Expected light, dark, or system' });
  }
  db.prepare('UPDATE users SET theme_preference = ? WHERE id = ?').run(theme, req.user.id);
  res.json({ message: 'Theme preference saved', theme });
});

// POST /api/users/avatar — upload profile picture
router.post('/avatar', auth, uploadAvatar.single('avatar'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please choose an image file (JPEG, PNG, WebP) up to 2MB' });
  }

  const detected = detectImageType(req.file);
  if (!detected) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: 'Uploaded file is not a valid JPEG, PNG, WebP, or GIF image' });
  }

  const safeFilename = `avatar-${uuidv4()}${detected.extension}`;
  fs.renameSync(req.file.path, path.join(uploadsDir, safeFilename));
  const avatarUrl = `/uploads/avatars/${safeFilename}`;
  db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(avatarUrl, req.user.id);

  res.json({
    message: 'Profile picture updated successfully',
    avatar_url: avatarUrl
  });
});

// GET /api/users/me — profile with connections stats
router.get('/me', auth, (req, res) => {
  const u = db.prepare(
    `SELECT id,name,email,role,batch_year,branch,bio,current_company,current_role,
     linkedin_url,github_url,skills,mentorship_areas,looking_for,
     open_to_mentor,open_to_messages,avatar_url,last_seen,theme_preference,created_at FROM users WHERE id=?`
  ).get(req.user.id);
  if (!u) return res.status(404).json({ error: 'User not found' });

  // Get network metrics
  const connectionsCount = db.prepare(`
    SELECT COUNT(*) as c FROM connections
    WHERE (requester_id = ? OR receiver_id = ?) AND status = 'accepted'
  `).get(req.user.id, req.user.id).c;

  const pendingRequestsCount = db.prepare(`
    SELECT COUNT(*) as c FROM connections
    WHERE receiver_id = ? AND status = 'pending'
  `).get(req.user.id).c;

  const parsed = parseUser(u);
  res.json({
    ...parsed,
    connections_count: connectionsCount,
    pending_requests_count: pendingRequestsCount
  });
});

// PUT /api/users/me
router.put('/me', auth, (req, res) => {
  const { bio, current_company, current_role, linkedin_url, github_url,
          skills, mentorship_areas, looking_for, open_to_mentor, open_to_messages } = req.body;
  db.prepare(
    `UPDATE users SET bio=?,current_company=?,current_role=?,linkedin_url=?,github_url=?,
     skills=?,mentorship_areas=?,looking_for=?,open_to_mentor=?,open_to_messages=?,last_seen=datetime('now')
     WHERE id=?`
  ).run(
    bio, current_company, current_role, linkedin_url, github_url,
    JSON.stringify(skills || []), JSON.stringify(mentorship_areas || []),
    JSON.stringify(looking_for || []), open_to_mentor ? 1 : 0, open_to_messages ? 1 : 0,
    req.user.id
  );
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  res.json(parseUser(u));
});

// GET /api/users — directory with connection status & mutual count
router.get('/', auth, (req, res) => {
  const { role, branch, batch_year, company, open_to_mentor, search } = req.query;
  let conditions = ['is_verified=1', 'id!=?'];
  let params = [req.user.id];

  if (role) { conditions.push('role=?'); params.push(role); }
  if (branch) { conditions.push('branch LIKE ?'); params.push(`%${branch}%`); }
  if (batch_year) { conditions.push('batch_year=?'); params.push(batch_year); }
  if (company) { conditions.push('current_company LIKE ?'); params.push(`%${company}%`); }
  if (open_to_mentor === 'true') conditions.push('open_to_mentor=1');
  if (search) {
    conditions.push('(name LIKE ? OR current_company LIKE ? OR bio LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const users = db.prepare(
    `SELECT id,name,role,batch_year,branch,bio,current_company,current_role,
     skills,mentorship_areas,open_to_mentor,avatar_url,last_seen
     FROM users WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC LIMIT 50`
  ).all(...params);

  const myFriends = getAcceptedFriends(req.user.id);

  const result = users.map(u => {
    const parsed = parseUser(u);

    // Connection status
    const conn = db.prepare(`
      SELECT * FROM connections
      WHERE (requester_id = ? AND receiver_id = ?) OR (requester_id = ? AND receiver_id = ?)
    `).get(req.user.id, u.id, u.id, req.user.id);

    let connectionStatus = 'none';
    let connectionId = null;
    if (conn) {
      connectionId = conn.id;
      if (conn.status === 'accepted') connectionStatus = 'accepted';
      else if (conn.status === 'pending') {
        connectionStatus = (conn.requester_id === req.user.id) ? 'pending_sent' : 'pending_received';
      } else {
        connectionStatus = 'rejected';
      }
    }

    // Mutual connections count
    const theirFriends = getAcceptedFriends(u.id);
    const mutualCount = myFriends.filter(id => theirFriends.includes(id)).length;

    return {
      ...parsed,
      connection_status: connectionStatus,
      connection_id: connectionId,
      mutual_count: mutualCount
    };
  });

  res.json(result);
});

// GET /api/users/admin/pending — must come BEFORE /:id
router.get('/admin/pending', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  const rows = db.prepare(
    'SELECT id,name,email,role,batch_year,branch,created_at FROM users WHERE is_verified=0 ORDER BY created_at ASC'
  ).all();
  res.json(rows);
});

// GET /api/users/admin/stats — admin statistics
router.get('/admin/stats', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  const totalUsers = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  const pendingUsers = db.prepare('SELECT COUNT(*) as c FROM users WHERE is_verified=0').get().c;
  const verifiedUsers = db.prepare('SELECT COUNT(*) as c FROM users WHERE is_verified=1').get().c;
  const totalPosts = db.prepare('SELECT COUNT(*) as c FROM posts').get().c;
  const totalReferrals = db.prepare('SELECT COUNT(*) as c FROM referrals').get().c;
  const totalMentorships = db.prepare('SELECT COUNT(*) as c FROM mentorships').get().c;
  const totalConnections = db.prepare("SELECT COUNT(*) as c FROM connections WHERE status = 'accepted'").get().c;
  res.json({ totalUsers, pendingUsers, verifiedUsers, totalPosts, totalReferrals, totalMentorships, totalConnections });
});

// GET /api/users/:id — User profile with connection info
router.get('/:id', auth, (req, res) => {
  const u = db.prepare(
    `SELECT id,name,role,batch_year,branch,bio,current_company,current_role,
     linkedin_url,github_url,skills,mentorship_areas,looking_for,
     open_to_mentor,open_to_messages,avatar_url,last_seen,created_at
     FROM users WHERE id=? AND is_verified=1`
  ).get(req.params.id);
  if (!u) return res.status(404).json({ error: 'User not found' });

  const parsed = parseUser(u);

  // Connection status
  const conn = db.prepare(`
    SELECT * FROM connections
    WHERE (requester_id = ? AND receiver_id = ?) OR (requester_id = ? AND receiver_id = ?)
  `).get(req.user.id, u.id, u.id, req.user.id);

  let connectionStatus = 'none';
  let connectionId = null;
  if (conn) {
    connectionId = conn.id;
    if (conn.status === 'accepted') connectionStatus = 'accepted';
    else if (conn.status === 'pending') {
      connectionStatus = (conn.requester_id === req.user.id) ? 'pending_sent' : 'pending_received';
    } else {
      connectionStatus = 'rejected';
    }
  }

  // Mutual connections count
  const myFriends = getAcceptedFriends(req.user.id);
  const theirFriends = getAcceptedFriends(u.id);
  const mutualCount = myFriends.filter(id => theirFriends.includes(id)).length;

  res.json({
    ...parsed,
    connection_status: connectionStatus,
    connection_id: connectionId,
    mutual_count: mutualCount
  });
});

// PUT /api/users/:id/verify
router.put('/:id/verify', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  db.prepare('UPDATE users SET is_verified=1 WHERE id=?').run(req.params.id);
  createNotification(
    req.params.id,
    'system',
    'Account Verified!',
    'Your alumni account has been verified by the administrator. Welcome to College Connect!',
    'profile',
    req.params.id
  );
  res.json({ message: 'User verified successfully' });
});

// DELETE /api/users/:id/reject
router.delete('/:id/reject', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  const u = db.prepare('SELECT id, name FROM users WHERE id=?').get(req.params.id);
  if (!u) return res.status(404).json({ error: 'User not found' });
  db.prepare('DELETE FROM users WHERE id=?').run(req.params.id);
  res.json({ message: 'User registration rejected and removed' });
});

module.exports = router;
