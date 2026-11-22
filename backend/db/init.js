const db = require('./pool');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('pre_final','final','recent_grad','alumni','admin')),
    batch_year INTEGER NOT NULL,
    branch TEXT NOT NULL,
    bio TEXT,
    current_company TEXT,
    current_role TEXT,
    linkedin_url TEXT,
    github_url TEXT,
    skills TEXT DEFAULT '[]',
    mentorship_areas TEXT DEFAULT '[]',
    looking_for TEXT DEFAULT '[]',
    open_to_mentor INTEGER DEFAULT 0,
    open_to_messages INTEGER DEFAULT 1,
    is_verified INTEGER DEFAULT 0,
    avatar_url TEXT,
    last_seen TEXT DEFAULT (datetime('now')),
    theme_preference TEXT DEFAULT 'system',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY,
    author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('job','internship','experience','resource','event','ask','general')),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    company TEXT,
    role TEXT,
    deadline TEXT,
    external_url TEXT,
    tags TEXT DEFAULT '[]',
    likes_count INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS post_likes (
    user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    post_id TEXT REFERENCES posts(id) ON DELETE CASCADE,
    created_at TEXT DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, post_id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS referrals (
    id TEXT PRIMARY KEY,
    poster_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company TEXT NOT NULL,
    role TEXT NOT NULL,
    description TEXT,
    slots_available INTEGER DEFAULT 1,
    deadline TEXT,
    jd_url TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS referral_applications (
    id TEXT PRIMARY KEY,
    referral_id TEXT NOT NULL REFERENCES referrals(id) ON DELETE CASCADE,
    applicant_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    note TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(referral_id, applicant_id)
  );

  CREATE TABLE IF NOT EXISTS mentorships (
    id TEXT PRIMARY KEY,
    mentor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mentee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    goal TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending','active','completed','rejected')),
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(mentor_id, mentee_id)
  );

  CREATE TABLE IF NOT EXISTS resources (
    id TEXT PRIMARY KEY,
    author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL CHECK (category IN ('resume','interview','roadmap','event_recording','other')),
    url TEXT,
    upvotes INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS resource_upvotes (
    user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    resource_id TEXT REFERENCES resources(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, resource_id)
  );

  CREATE TABLE IF NOT EXISTS connections (
    id TEXT PRIMARY KEY,
    requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected')),
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    UNIQUE(requester_id, receiver_id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    link_type TEXT,
    link_id TEXT,
    is_read INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS job_applications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company TEXT NOT NULL,
    role TEXT NOT NULL,
    type TEXT DEFAULT 'internship' CHECK (type IN ('internship', 'full_time', 'contract')),
    status TEXT NOT NULL DEFAULT 'applied' CHECK (status IN ('applied', 'assessment', 'interview', 'offer', 'rejected')),
    location TEXT,
    salary_or_stipend TEXT,
    applied_date TEXT DEFAULT (date('now')),
    next_round_date TEXT,
    job_url TEXT,
    notes TEXT,
    referral_id TEXT REFERENCES referrals(id) ON DELETE SET NULL,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('branch','batch','placement','interest')),
    description TEXT NOT NULL,
    icon TEXT DEFAULT '👥',
    cover_gradient TEXT DEFAULT 'linear-gradient(135deg, #4f46e5, #06b6d4)',
    created_by TEXT REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS group_members (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT DEFAULT 'member' CHECK (role IN ('member', 'moderator', 'admin')),
    joined_at TEXT DEFAULT (datetime('now')),
    UNIQUE(group_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS resumes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    data_json TEXT NOT NULL,
    template TEXT DEFAULT 'modern_ats',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS resume_reviews (
    id TEXT PRIMARY KEY,
    resume_id TEXT NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reviewer_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    target_role TEXT NOT NULL,
    target_company TEXT,
    student_notes TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_review', 'completed', 'declined')),
    score_ats INTEGER DEFAULT 0,
    score_impact INTEGER DEFAULT 0,
    score_skills INTEGER DEFAULT 0,
    overall_feedback TEXT,
    action_items TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS opportunities (
    id TEXT PRIMARY KEY,
    external_id TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    company TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('job', 'internship', 'course')),
    work_mode TEXT DEFAULT 'remote' CHECK (work_mode IN ('remote', 'onsite', 'hybrid')),
    location TEXT DEFAULT 'Worldwide / Remote',
    salary_or_stipend TEXT DEFAULT 'Competitive',
    eligibility TEXT DEFAULT 'Open to eligible college students & graduates',
    required_skills TEXT DEFAULT '[]',
    description TEXT,
    source_name TEXT NOT NULL,
    source_url TEXT,
    apply_url TEXT NOT NULL,
    deadline TEXT DEFAULT 'Rolling Applications',
    posted_at TEXT DEFAULT (datetime('now')),
    is_active INTEGER DEFAULT 1,
    tags TEXT DEFAULT '[]',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS bookmarks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(user_id, opportunity_id)
  );

  -- ── Performance Indexes ──
  CREATE INDEX IF NOT EXISTS idx_opportunities_type_active ON opportunities(type, is_active);
  CREATE INDEX IF NOT EXISTS idx_opportunities_work_mode ON opportunities(work_mode);
  CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON bookmarks(user_id);
  CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
  CREATE INDEX IF NOT EXISTS idx_users_role_verified ON users(role, is_verified);
  CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_posts_type ON posts(type);
  CREATE INDEX IF NOT EXISTS idx_posts_group_id ON posts(group_id);
  CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author_id);
  CREATE INDEX IF NOT EXISTS idx_messages_pair ON messages(sender_id, receiver_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_connections_users ON connections(requester_id, receiver_id);
  CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_tracker_user_status ON job_applications(user_id, status);
  CREATE INDEX IF NOT EXISTS idx_resumes_user ON resumes(user_id);
  CREATE INDEX IF NOT EXISTS idx_group_members_group_user ON group_members(group_id, user_id);
`);

// ── Migrations: add columns to existing tables if they don't exist ──
const addColumnIfMissing = (table, column, definition) => {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.find(c => c.name === column)) {
    db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`).run();
    console.log(`  ✅ Migrated: ${table}.${column} added`);
  }
};

addColumnIfMissing('users', 'last_seen', "TEXT DEFAULT NULL");
addColumnIfMissing('users', 'theme_preference', "TEXT DEFAULT 'system'");
addColumnIfMissing('posts', 'group_id', "TEXT REFERENCES groups(id) ON DELETE CASCADE");

// Upgrade notifications table if restricted by old check constraint
const notifTable = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='notifications'").get();
if (notifTable && notifTable.sql.includes("CHECK (type IN")) {
  try {
    db.exec(`
      CREATE TABLE notifications_new (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        link_type TEXT,
        link_id TEXT,
        is_read INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now'))
      );
      INSERT INTO notifications_new SELECT * FROM notifications;
      DROP TABLE notifications;
      ALTER TABLE notifications_new RENAME TO notifications;
    `);
    console.log('  ✅ Migrated: notifications table constraint upgraded');
  } catch (e) {
    console.error('Notification migration notice:', e.message);
  }
}

// ── Seed Default Groups if not exists ──
const defaultGroups = [
  // Branch Groups
  {
    id: 'grp-branch-cse',
    name: 'Computer Science & Engineering',
    slug: 'cse',
    category: 'branch',
    description: 'Official department community for CSE students and alumni. Coding, lab doubts, and tech discussions.',
    icon: '💻',
    cover_gradient: 'linear-gradient(135deg, #4f46e5, #3b82f6)'
  },
  {
    id: 'grp-branch-aiml',
    name: 'AI & Machine Learning Hub',
    slug: 'aiml',
    category: 'branch',
    description: 'Deep Learning, NLP, Computer Vision, research papers, Kaggle competitions, and generative AI.',
    icon: '🤖',
    cover_gradient: 'linear-gradient(135deg, #7c3aed, #ec4899)'
  },
  {
    id: 'grp-branch-ece',
    name: 'Electronics & Communication (ECE)',
    slug: 'ece',
    category: 'branch',
    description: 'Embedded Systems, IoT, VLSI, Signal Processing, Robotics, and hardware-software integration.',
    icon: '⚡',
    cover_gradient: 'linear-gradient(135deg, #059669, #10b981)'
  },
  {
    id: 'grp-branch-mech',
    name: 'Mechanical & Core Engineering',
    slug: 'mech',
    category: 'branch',
    description: 'CAD/CAM, Automotive, Automation, Thermodynamics, and core industry placement opportunities.',
    icon: '⚙️',
    cover_gradient: 'linear-gradient(135deg, #d97706, #f59e0b)'
  },

  // Batch Groups
  {
    id: 'grp-batch-2025',
    name: 'Batch of 2025 (Graduating & Placements)',
    slug: 'batch-2025',
    category: 'batch',
    description: 'Final year hub for campus placement drives, joining dates, offer discussions, and farewell coordination.',
    icon: '🎓',
    cover_gradient: 'linear-gradient(135deg, #dc2626, #f43f5e)'
  },
  {
    id: 'grp-batch-2026',
    name: 'Batch of 2026 (Pre-Finals & Internships)',
    slug: 'batch-2026',
    category: 'batch',
    description: 'Pre-final year network for summer internships, 6-month training drives, and resume reviews.',
    icon: '🚀',
    cover_gradient: 'linear-gradient(135deg, #2563eb, #06b6d4)'
  },
  {
    id: 'grp-batch-2027',
    name: 'Batch of 2027 (Foundations & Hackathons)',
    slug: 'batch-2027',
    category: 'batch',
    description: 'Junior year community for college societies, hackathons, open-source first steps, and study circles.',
    icon: '📚',
    cover_gradient: 'linear-gradient(135deg, #0d9488, #14b8a6)'
  },

  // Placement & Prep Groups
  {
    id: 'grp-prep-dsa',
    name: 'DSA & LeetCode Grind',
    slug: 'dsa-prep',
    category: 'placement',
    description: 'Daily LeetCode discussions, Striver SDE sheet problems, contest debriefs, and OA pattern analysis.',
    icon: '🎯',
    cover_gradient: 'linear-gradient(135deg, #8b5cf6, #d946ef)'
  },
  {
    id: 'grp-prep-offcampus',
    name: 'Off-Campus Hiring & Referrals',
    slug: 'off-campus-alerts',
    category: 'placement',
    description: 'Immediate alerts on off-campus hiring drives, career portal openings, and referral opportunities.',
    icon: '💼',
    cover_gradient: 'linear-gradient(135deg, #0284c7, #38bdf8)'
  },
  {
    id: 'grp-interest-builders',
    name: 'Full-Stack & Open Source Builders',
    slug: 'dev-builders',
    category: 'interest',
    description: 'Showcase side projects, find hackathon teammates, discuss React/Node/Cloud architectures and open source.',
    icon: '🌐',
    cover_gradient: 'linear-gradient(135deg, #16a34a, #84cc16)'
  }
];

const insertGroupStmt = db.prepare(`
  INSERT OR IGNORE INTO groups (id, name, slug, category, description, icon, cover_gradient, created_at)
  VALUES (@id, @name, @slug, @category, @description, @icon, @cover_gradient, datetime('now'))
`);

const insertMemberStmt = db.prepare(`
  INSERT OR IGNORE INTO group_members (id, group_id, user_id, role, joined_at)
  VALUES (?, ?, ?, 'member', datetime('now'))
`);

const { v4: uuidv4 } = require('uuid');

for (const grp of defaultGroups) {
  insertGroupStmt.run(grp);
}

// Auto-enroll all existing users into relevant groups
const allUsers = db.prepare('SELECT id, branch, batch_year FROM users').all();
for (const u of allUsers) {
  // Common groups
  insertMemberStmt.run(uuidv4(), 'grp-prep-dsa', u.id);
  insertMemberStmt.run(uuidv4(), 'grp-prep-offcampus', u.id);

  // Branch matching
  const b = (u.branch || '').toLowerCase();
  if (b.includes('cs') || b.includes('comp')) insertMemberStmt.run(uuidv4(), 'grp-branch-cse', u.id);
  if (b.includes('ai') || b.includes('ml')) insertMemberStmt.run(uuidv4(), 'grp-branch-aiml', u.id);
  if (b.includes('ec') || b.includes('elect')) insertMemberStmt.run(uuidv4(), 'grp-branch-ece', u.id);
  if (b.includes('mech')) insertMemberStmt.run(uuidv4(), 'grp-branch-mech', u.id);

  // Batch matching
  if (u.batch_year === 2025) insertMemberStmt.run(uuidv4(), 'grp-batch-2025', u.id);
  if (u.batch_year === 2026) insertMemberStmt.run(uuidv4(), 'grp-batch-2026', u.id);
  if (u.batch_year === 2027) insertMemberStmt.run(uuidv4(), 'grp-batch-2027', u.id);
}

console.log('✅ SQLite database initialized with Groups & Communities');


