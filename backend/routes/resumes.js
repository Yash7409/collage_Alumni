const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/pool');
const auth = require('../middleware/auth');
const { createNotification } = require('./notifications');

const router = express.Router();

// Helper to construct default pre-filled resume from user profile
function buildDefaultResumeData(user) {
  let parsedSkills = [];
  try {
    parsedSkills = JSON.parse(user.skills || '[]');
  } catch (e) {
    parsedSkills = [];
  }

  return {
    personal: {
      fullName: user.name || '',
      headline: user.current_role ? `${user.current_role} | ${user.branch || 'Student'}` : `${user.branch || 'Engineering'} Student`,
      email: user.email || '',
      phone: '',
      location: 'Bengaluru, India',
      linkedin: user.linkedin_url || '',
      github: user.github_url || '',
      portfolio: ''
    },
    summary: user.bio || 'Motivated software engineering student with strong computer science fundamentals, hands-on experience in full-stack development and data structures. Eager to solve challenging problems and contribute to scalable products.',
    education: [
      {
        institution: 'University Institute of Engineering & Technology',
        degree: `Bachelor of Technology in ${user.branch || 'Computer Science'}`,
        batchYear: user.batch_year ? `${user.batch_year - 4} - ${user.batch_year}` : '2022 - 2026',
        cgpaOrPercentage: '8.4 / 10 CGPA'
      }
    ],
    experience: user.current_company ? [
      {
        company: user.current_company,
        role: user.current_role || 'Software Engineering Intern',
        duration: 'June 2025 - Present',
        location: 'Bengaluru / Hybrid',
        bulletPoints: [
          'Engineered backend REST APIs with Node.js and SQLite, improving data retrieval efficiency by 25%.',
          'Collaborated with senior engineers on architecture review, testing, and CI/CD automated deployments.'
        ]
      }
    ] : [
      {
        company: 'Tech Innovators Inc.',
        role: 'Software Development Intern',
        duration: 'June 2025 - Aug 2025',
        location: 'Bengaluru / Remote',
        bulletPoints: [
          'Built responsive user interface components with modern JavaScript and CSS, serving 1,000+ daily active users.',
          'Integrated authentication middlewares and optimized SQL queries to reduce latency by 30%.'
        ]
      }
    ],
    projects: [
      {
        title: 'College Connect — Alumni & Student Collaboration Platform',
        techStack: 'Node.js, Express, SQLite, Vanilla JS, CSS3, REST APIs',
        link: 'https://github.com/example/college-connect',
        bulletPoints: [
          'Designed and developed a complete campus networking platform with job tracker, mentorship, and group communities.',
          'Implemented secure JWT-based authentication with bcrypt hashing, rate limiting, and role-based access control.'
        ]
      },
      {
        title: 'Algorithmic Problem Solver & Analytics Dashboard',
        techStack: 'Python, Flask, Chart.js, Docker',
        link: 'https://github.com/example/algo-solver',
        bulletPoints: [
          'Created automated performance benchmarking tool for Graph and Tree algorithms handling 100K+ inputs.',
          'Visualized time complexity comparisons and runtime distributions using interactive charts.'
        ]
      }
    ],
    skills: {
      languages: 'C++, Python, JavaScript (ES6+), SQL, HTML5, CSS3',
      frameworks: 'Node.js, Express, React, TailwindCSS',
      developerTools: 'Git, GitHub, VS Code, Postman, Linux CLI, Docker',
      coreFundamentals: 'Data Structures & Algorithms, Object-Oriented Programming, DBMS, Computer Networks, Operating Systems'
    },
    certifications: [
      'Problem Solving (Intermediate) — HackerRank',
      'Postman API Fundamentals Student Expert'
    ]
  };
}

// GET /api/resumes — list all resumes for student
router.get('/', auth, (req, res) => {
  const rows = db.prepare(`
    SELECT id, title, template, created_at, updated_at
    FROM resumes
    WHERE user_id = ?
    ORDER BY updated_at DESC
  `).all(req.user.id);

  res.json(rows);
});

// GET /api/resumes/default — pre-fill resume from student profile
router.get('/default', auth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const defaultData = buildDefaultResumeData(user);
  res.json({
    title: `${user.name.split(' ')[0]}'s Standard SDE Resume`,
    template: 'modern_ats',
    data: defaultData
  });
});

// GET /api/resumes/:id — single resume
router.get('/:id', auth, (req, res) => {
  // Allow owner OR a reviewer who has an active review request for this resume
  const resume = db.prepare(`
    SELECT r.* FROM resumes r
    WHERE r.id = ? AND (
      r.user_id = ?
      OR EXISTS(SELECT 1 FROM resume_reviews WHERE resume_id = r.id AND (reviewer_id = ? OR reviewer_id IS NULL))
    )
  `).get(req.params.id, req.user.id, req.user.id);

  if (!resume) return res.status(404).json({ error: 'Resume not found' });

  try {
    resume.data = JSON.parse(resume.data_json);
  } catch (e) {
    resume.data = {};
  }
  delete resume.data_json;

  res.json(resume);
});

// POST /api/resumes — create new resume
router.post('/', auth, (req, res) => {
  const { title, template, data } = req.body;
  if (!title || !title.trim()) return res.status(400).json({ error: 'Resume title is required' });

  const id = uuidv4();
  const dataJson = JSON.stringify(data || {});

  db.prepare(`
    INSERT INTO resumes (id, user_id, title, data_json, template, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))
  `).run(id, req.user.id, title.trim(), dataJson, template || 'modern_ats');

  res.status(201).json({
    id,
    user_id: req.user.id,
    title: title.trim(),
    template: template || 'modern_ats',
    data: data || {}
  });
});

// PUT /api/resumes/:id — update resume
router.put('/:id', auth, (req, res) => {
  const { title, template, data } = req.body;
  const resume = db.prepare('SELECT id FROM resumes WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!resume) return res.status(404).json({ error: 'Resume not found or forbidden' });

  const dataJson = JSON.stringify(data || {});

  db.prepare(`
    UPDATE resumes
    SET title = COALESCE(?, title),
        template = COALESCE(?, template),
        data_json = ?,
        updated_at = datetime('now')
    WHERE id = ? AND user_id = ?
  `).run(title ? title.trim() : null, template || null, dataJson, req.params.id, req.user.id);

  res.json({ message: 'Resume updated successfully' });
});

// DELETE /api/resumes/:id — delete resume
router.delete('/:id', auth, (req, res) => {
  const resume = db.prepare('SELECT id FROM resumes WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!resume) return res.status(404).json({ error: 'Resume not found or forbidden' });

  db.prepare('DELETE FROM resumes WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ message: 'Resume deleted successfully' });
});

// POST /api/resumes/:id/review-request — request review from alumni
router.post('/:id/review-request', auth, (req, res) => {
  const { reviewer_id, target_role, target_company, student_notes } = req.body;

  if (!target_role || !target_role.trim()) {
    return res.status(400).json({ error: 'Target role is required' });
  }

  const resume = db.prepare('SELECT * FROM resumes WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!resume) return res.status(404).json({ error: 'Resume not found' });

  const reviewId = uuidv4();
  db.prepare(`
    INSERT INTO resume_reviews (
      id, resume_id, student_id, reviewer_id, target_role, target_company, student_notes, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', datetime('now'), datetime('now'))
  `).run(
    reviewId,
    resume.id,
    req.user.id,
    reviewer_id || null,
    target_role.trim(),
    target_company ? target_company.trim() : null,
    student_notes ? student_notes.trim() : null
  );

  const student = db.prepare('SELECT name FROM users WHERE id = ?').get(req.user.id);

  if (reviewer_id) {
    createNotification(
      reviewer_id,
      'resume_review_request',
      `${student?.name || 'A student'} requested a Resume Review 📄`,
      `Targeting ${target_role.trim()}${target_company ? ' at ' + target_company.trim() : ''}`,
      'resume_review',
      reviewId
    );
  } else {
    // Notify alumni open to mentorship
    const mentors = db.prepare("SELECT id FROM users WHERE role IN ('alumni', 'recent_grad') AND open_to_mentor = 1 LIMIT 5").all();
    for (const m of mentors) {
      createNotification(
        m.id,
        'resume_review_request',
        `New Open Resume Review Request 📄`,
        `${student?.name} is targeting ${target_role.trim()}${target_company ? ' at ' + target_company.trim() : ''}`,
        'resume_review',
        reviewId
      );
    }
  }

  res.status(201).json({
    id: reviewId,
    status: 'pending',
    message: 'Resume review request submitted successfully!'
  });
});

// GET /api/resumes/reviews/mine — reviews requested by current student
router.get('/reviews/mine', auth, (req, res) => {
  const reviews = db.prepare(`
    SELECT rv.*, r.title as resume_title,
      u.name as reviewer_name, u.current_company as reviewer_company, u.current_role as reviewer_role
    FROM resume_reviews rv
    JOIN resumes r ON rv.resume_id = r.id
    LEFT JOIN users u ON rv.reviewer_id = u.id
    WHERE rv.student_id = ?
    ORDER BY rv.created_at DESC
  `).all(req.user.id);

  res.json(reviews);
});

// GET /api/resumes/reviews/incoming — reviews for alumni/mentor queue
router.get('/reviews/incoming', auth, (req, res) => {
  const reviews = db.prepare(`
    SELECT rv.*, r.title as resume_title,
      u.name as student_name, u.branch as student_branch, u.batch_year as student_batch_year
    FROM resume_reviews rv
    JOIN resumes r ON rv.resume_id = r.id
    JOIN users u ON rv.student_id = u.id
    WHERE rv.reviewer_id = ? OR (rv.reviewer_id IS NULL AND rv.status = 'pending')
    ORDER BY
      CASE rv.status WHEN 'pending' THEN 1 WHEN 'in_review' THEN 2 ELSE 3 END,
      rv.created_at DESC
  `).all(req.user.id);

  res.json(reviews);
});

// GET /api/resumes/reviews/:id — single review with resume data
router.get('/reviews/:id', auth, (req, res) => {
  const review = db.prepare(`
    SELECT rv.*, r.title as resume_title, r.data_json as resume_data_json, r.template as resume_template,
      s.name as student_name, s.email as student_email, s.branch as student_branch, s.batch_year as student_batch_year,
      s.linkedin_url as student_linkedin, s.github_url as student_github,
      rvw.name as reviewer_name, rvw.current_company as reviewer_company, rvw.current_role as reviewer_role
    FROM resume_reviews rv
    JOIN resumes r ON rv.resume_id = r.id
    JOIN users s ON rv.student_id = s.id
    LEFT JOIN users rvw ON rv.reviewer_id = rvw.id
    WHERE rv.id = ? AND (rv.student_id = ? OR rv.reviewer_id = ? OR rv.reviewer_id IS NULL)
  `).get(req.params.id, req.user.id, req.user.id);

  if (!review) return res.status(404).json({ error: 'Review not found' });

  try {
    review.resume_data = JSON.parse(review.resume_data_json);
  } catch (e) {
    review.resume_data = {};
  }
  delete review.resume_data_json;

  res.json(review);
});

// PUT /api/resumes/reviews/:id/feedback — alumni submits feedback
router.put('/reviews/:id/feedback', auth, (req, res) => {
  const { score_ats, score_impact, score_skills, overall_feedback, action_items } = req.body;

  const review = db.prepare(`
    SELECT * FROM resume_reviews
    WHERE id = ? AND (reviewer_id = ? OR reviewer_id IS NULL)
  `).get(req.params.id, req.user.id);

  if (!review) return res.status(404).json({ error: 'Review not found or unauthorized' });

  if (!overall_feedback || !overall_feedback.trim()) {
    return res.status(400).json({ error: 'Overall feedback is required' });
  }

  db.prepare(`
    UPDATE resume_reviews
    SET reviewer_id = ?,
        score_ats = ?,
        score_impact = ?,
        score_skills = ?,
        overall_feedback = ?,
        action_items = ?,
        status = 'completed',
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    req.user.id,
    parseInt(score_ats) || 0,
    parseInt(score_impact) || 0,
    parseInt(score_skills) || 0,
    overall_feedback.trim(),
    action_items ? action_items.trim() : null,
    req.params.id
  );

  const reviewer = db.prepare('SELECT name FROM users WHERE id = ?').get(req.user.id);
  const avg = Math.round(((parseInt(score_ats) || 0) + (parseInt(score_impact) || 0) + (parseInt(score_skills) || 0)) / 3);

  createNotification(
    review.student_id,
    'resume_review_feedback',
    `${reviewer?.name || 'Alumni'} reviewed your resume! 📄⭐`,
    `Score: ${avg}/5 — Click to view actionable feedback and scorecard.`,
    'resume_review',
    review.id
  );

  res.json({ message: 'Feedback submitted successfully!' });
});

module.exports = router;
