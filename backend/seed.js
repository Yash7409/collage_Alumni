const db = require('./db/pool');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

// Ensure schema is up to date
require('./db/init');

const users = [
  {
    name: 'College Admin',
    email: 'admin@college.edu',
    password: 'adminpassword123',
    role: 'admin',
    batch_year: 2018,
    branch: 'Administration',
    bio: 'Official College Network Administrator.',
    current_company: 'College Administration',
    current_role: 'Platform Admin',
    skills: ['Administration', 'Management'],
    mentorship_areas: [],
    looking_for: [],
    open_to_mentor: 0,
    is_verified: 1
  },
  {
    name: 'Test Student',
    email: 'test@college.edu',
    password: 'test1234',
    role: 'final',
    batch_year: 2025,
    branch: 'Computer Science Engineering',
    bio: 'Final year CS student passionate about software development and open source.',
    current_company: 'Google (Intern)',
    current_role: 'Software Engineer Intern',
    skills: ['Python', 'React', 'Node.js', 'DSA', 'System Design'],
    mentorship_areas: ['Interview Prep', 'Resume Review', 'Project Guidance'],
    looking_for: ['Full-time Job', 'Referrals', 'Mentor'],
    open_to_mentor: 1,
    is_verified: 1
  },
  {
    name: 'Priya Alumni',
    email: 'priya@gmail.com',
    password: 'test1234',
    role: 'alumni',
    batch_year: 2022,
    branch: 'Electronics & Communication',
    bio: 'SDE-2 at Microsoft. Love helping juniors crack placements!',
    current_company: 'Microsoft',
    current_role: 'SDE-2',
    skills: ['C++', 'Azure', 'System Design', 'DSA', 'Leadership'],
    mentorship_areas: ['Interview Prep', 'Referrals', 'Career Guidance', 'Higher Studies'],
    looking_for: [],
    open_to_mentor: 1,
    is_verified: 1
  },
  {
    name: 'Arjun Pre-Final',
    email: 'arjun@college.edu',
    password: 'test1234',
    role: 'pre_final',
    batch_year: 2026,
    branch: 'Mechanical Engineering',
    bio: 'Exploring software development and looking for internship opportunities.',
    current_company: null,
    current_role: null,
    skills: ['C', 'Python', 'MATLAB'],
    mentorship_areas: [],
    looking_for: ['Internship', 'Project Collaborators', 'Mentor'],
    open_to_mentor: 0,
    is_verified: 1
  },
  {
    name: 'Rohan Pending (Alumni)',
    email: 'rohan.pending@alumni.org',
    password: 'test1234',
    role: 'alumni',
    batch_year: 2021,
    branch: 'Computer Science Engineering',
    bio: 'Software Engineer at Amazon looking to reconnect with college.',
    current_company: 'Amazon',
    current_role: 'Software Engineer',
    skills: ['Java', 'AWS', 'Distributed Systems'],
    mentorship_areas: ['Interview Prep', 'Referrals'],
    looking_for: [],
    open_to_mentor: 1,
    is_verified: 0 // Pending admin verification
  }
];

const checkUser = db.prepare('SELECT id FROM users WHERE email = ?');
const insertUser = db.prepare(`
  INSERT INTO users
  (id, name, email, password_hash, role, batch_year, branch, bio, current_company, current_role,
   is_verified, open_to_mentor, open_to_messages, skills, mentorship_areas, looking_for)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
`);
const updateUser = db.prepare(`
  UPDATE users SET
    name = ?, password_hash = ?, role = ?, batch_year = ?, branch = ?,
    bio = ?, current_company = ?, current_role = ?, is_verified = ?,
    open_to_mentor = ?, skills = ?, mentorship_areas = ?, looking_for = ?
  WHERE id = ?
`);

for (const u of users) {
  const hash = bcrypt.hashSync(u.password, 12);
  const existing = checkUser.get(u.email);

  if (existing) {
    updateUser.run(
      u.name, hash, u.role, u.batch_year, u.branch,
      u.bio, u.current_company, u.current_role, u.is_verified,
      u.open_to_mentor,
      JSON.stringify(u.skills),
      JSON.stringify(u.mentorship_areas),
      JSON.stringify(u.looking_for),
      existing.id
    );
    console.log(`🔄 Updated: ${u.name} (${u.email}) [Role: ${u.role}, Verified: ${u.is_verified}]`);
  } else {
    const id = uuidv4();
    insertUser.run(
      id, u.name, u.email, hash, u.role, u.batch_year, u.branch,
      u.bio, u.current_company, u.current_role,
      u.is_verified, u.open_to_mentor,
      JSON.stringify(u.skills),
      JSON.stringify(u.mentorship_areas),
      JSON.stringify(u.looking_for)
    );
    console.log(`✅ Created: ${u.name} (${u.email}) [Role: ${u.role}, Verified: ${u.is_verified}]`);
  }
}

console.log('\n--- READY LOGIN ACCOUNTS ---');
console.log('1. Admin:       admin@college.edu        | adminpassword123');
console.log('2. Final Year:  test@college.edu         | test1234');
console.log('3. Alumni:      priya@gmail.com          | test1234');
console.log('4. Pre-Final:   arjun@college.edu        | test1234');
console.log('5. Pending:     rohan.pending@alumni.org | test1234  (Pending admin approval)');
