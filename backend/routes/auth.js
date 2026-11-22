const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/pool');

const router = express.Router();

const ALLOWED_ROLES = ['pre_final', 'final', 'recent_grad', 'alumni'];
const JWT_SECRET = process.env.JWT_SECRET;

router.post('/register', async (req, res) => {
  const { name, email, password, role, batch_year, branch } = req.body;

  // ── Validation ──
  if (!name || !email || !password || !role || !batch_year || !branch)
    return res.status(400).json({ error: 'All fields are required' });

  // Block admin self-registration
  if (!ALLOWED_ROLES.includes(role))
    return res.status(400).json({ error: 'Invalid role selected' });

  if (password.length < 8)
    return res.status(400).json({ error: 'Password must be at least 8 characters' });

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return res.status(400).json({ error: 'Invalid email format' });

  const batchNum = parseInt(batch_year);
  if (isNaN(batchNum) || batchNum < 1990 || batchNum > 2035)
    return res.status(400).json({ error: 'Invalid batch year' });

  const emailDomain = process.env.COLLEGE_EMAIL_DOMAIN || 'college.edu';
  const isStudentEmail = email.toLowerCase().endsWith('@' + emailDomain.toLowerCase());
  const isAlumni = ['recent_grad', 'alumni'].includes(role);
  // Students with college email are auto-verified; alumni need admin approval
  const is_verified = isStudentEmail && !isAlumni ? 1 : 0;

  try {
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(email);
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const password_hash = await bcrypt.hash(password, 12);
    const id = uuidv4();
    db.prepare(
      `INSERT INTO users (id,name,email,password_hash,role,batch_year,branch,is_verified)
       VALUES (?,?,?,?,?,?,?,?)`
    ).run(id, name.trim(), email.toLowerCase().trim(), password_hash, role, batchNum, branch.trim(), is_verified);

    const user = { id, name: name.trim(), email: email.toLowerCase().trim(), role, is_verified: Boolean(is_verified) };
    const token = jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({
      message: is_verified ? 'Account created and verified!' : 'Account created. Awaiting admin verification.',
      token, user
    });
  } catch (err) {
    console.error('[Register Error]', err);
    res.status(500).json({ error: 'Server error. Please try again.' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  try {
    const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(email.trim());
    if (!user) return res.status(401).json({ error: 'Invalid email or password' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid email or password' });

    if (!user.is_verified)
      return res.status(403).json({ error: 'Your account is pending admin verification. Please wait for approval.' });

    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    const { password_hash, ...safeUser } = user;
    safeUser.skills = JSON.parse(safeUser.skills || '[]');
    safeUser.mentorship_areas = JSON.parse(safeUser.mentorship_areas || '[]');
    safeUser.looking_for = JSON.parse(safeUser.looking_for || '[]');
    safeUser.open_to_mentor = Boolean(safeUser.open_to_mentor);
    safeUser.open_to_messages = Boolean(safeUser.open_to_messages);
    safeUser.is_verified = Boolean(safeUser.is_verified);
    res.json({ token, user: safeUser });
  } catch (err) {
    console.error('[Login Error]', err);
    res.status(500).json({ error: 'Server error. Please try again.' });
  }
});

module.exports = router;
