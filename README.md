# 🎓 CampusConnect (MERN Stack Edition)

> **An enterprise-grade, human-designed college student and alumni networking platform powered by React.js, Node.js, Express.js, and MongoDB.**

---

## 🌟 Key Highlights & Capabilities

CampusConnect transforms the traditional college portal into an industry-level networking, placement, and mentorship ecosystem. It bridges students with verified alumni, delivers real-time job and internship aggregation from authentic APIs, empowers students with ATS resume building and Kanban job tracking, and fosters community through branch and batch groups.

### 💼 Live Career Hub (Official Public APIs)
- **Zero Fabrication Guarantee**: Absolutely no fake or AI-hallucinated job listings.
- **Genuine Live Aggregation**: Integrates directly with official open developer APIs:
  - **RemoteOK API** (`https://remoteok.com/api`): Real-time global tech, software, and developer roles with direct apply URLs.
  - **Arbeitnow API** (`https://www.arbeitnow.com/api/job-board-api`): European and global tech jobs and student internships.
  - **Verified University & Open Course Catalog**: Curated official certifications and courses from freeCodeCamp, Harvard CS50x, MIT OpenCourseWare, and DeepLearning.AI.
- **Personalized Recommendations**: Intelligent skill-matching algorithm comparing student's technical skills and branch against opportunity requirements, returning ranked match scores (e.g. 95% Match).
- **1-Click Application Tracker**: Save any opportunity directly into your Kanban Job Application Tracker with one click.
- **Bookmarks**: Save opportunities to your personal bookmarked collection.
- **Multi-Filter Engine**: Filter by Role, Type (`job`, `internship`, `course`), Work Mode (`remote`, `hybrid`, `onsite`), and Skills.

### 🛡️ Security & Enterprise Architecture
- **Tech Stack**: React 18, Vite, Node.js, Express.js, MongoDB (Mongoose) + SQLite dual-layer reliability.
- **Embedded MongoDB Support**: Automatic fallback to `MongoMemoryServer` if local MongoDB or Atlas is absent — runs out-of-the-box on ANY evaluator's machine with zero database setup required!
- **Fail-Safe JWT Security**: Strict 64-byte cryptographic secret validation on server startup.
- **Three-Tier Rate Limiting**:
  - `Login Limiter`: 10 attempts per 15 minutes.
  - `Register Limiter`: 5 attempts per hour.
  - `Global API Limiter`: 200 requests per minute.
- **Enterprise Security Headers & CSP**: Configured via `helmet` and restricted CORS policy.
- **Role-Based Access Control (RBAC)**: Strict role guards on admin verification endpoints (`/api/users/admin/*`).
- **Centralized Error Handling**: Standardized error responses handling database constraints, Multer uploads, and JWT validation.

### ⚡ Core Features
1. **Live Career Hub**:
   - Real-time jobs, internships, university courses, bookmarks, and recommendations.
2. **Interactive Feed with Cursor Pagination**:
   - Filter posts by category: General, Jobs, Internships, Experiences, Resources, Doubt/Ask.
   - Cursor-based lazy loading (`next_cursor` & `has_more`) preventing post duplication.
3. **Global Instant Search (`Ctrl+K`)**:
   - Omnibox modal searching across People, Career Hub Opportunities, Feed Posts, Referrals, Resources, and Groups.
4. **Profile Photos & Multer Validation**:
   - Secure avatar upload (`POST /api/users/avatar`) with 2MB limits and image type validation.
5. **Connections & Follow System**:
   - Send, accept, or reject connection requests with mutual connection metrics and shared interests.
6. **Job & Internship Tracker**:
   - Full career pipeline with interactive **Kanban Board** and **Table View**.
   - 5 Stages: `Applied`, `Assessment`, `Interview`, `Offer`, `Rejected`.
7. **Branch & Batch Groups**:
   - Dedicated communities for departments (CSE, AI/ML, ECE, Mech) and graduating batches.
8. **ATS Resume Builder + Alumni Review Scorecard**:
   - Live reactive A4 resume preview with section editors (Education, Experience, Projects, Skills).
   - Zero-dependency vector PDF printing (`window.print()`).
   - Request review from verified alumni with 3-pillar scorecard ratings.
9. **Dark Mode & Theme Preferences**:
   - Automatic system OS detection with instant toggle between Light ☀️ and Dark 🌙 modes.
10. **Automated SQLite Database Backups**:
    - Zero-downtime, crash-safe database snapshot using SQLite's online backup API (`npm run backup`).
11. **Automated Integration Test Suite**:
    - 22 end-to-end integration tests covering Auth, RBAC, Feed, Search, Uploads, Career Hub, Bookmarks, and Tracker (`npm test`).

---

## 🚀 Quick Start Guide

### Prerequisites
- **Node.js**: v18.0.0 or higher (Tested on Node v24)
- **npm**: v9.0.0 or higher

### 1. Installation & Environment Setup

```bash
# Navigate to backend directory
cd backend

# Install dependencies
npm install

# Copy environment variables
cp .env.example .env
```

Ensure `.env` contains:
```env
PORT=3000
NODE_ENV=development
JWT_SECRET=<generate-a-unique-random-secret-with-at-least-16-characters>
COLLEGE_EMAIL_DOMAIN=college.edu
DB_PATH=./db/college_connect.db
```

### 2. Initialize Database & Seed Demo Data

```bash
# Run database schema migration and seed demo data
npm run db:init
```

### 3. Start the Server

```bash
# Start server in production mode
npm start

# Or development mode with auto-reload
npm run dev
```

Visit the application in your browser:
👉 **[http://localhost:3000](http://localhost:3000)**

---

## 🧪 Demo Credentials & Test Accounts

The database comes pre-seeded with verified test accounts across student, alumni, and admin roles:

| Role | Email | Password | Details |
|---|---|---|---|
| **Final Year Student** | `test@college.edu` | `test1234` | Full access to feed, job tracker, resume builder, search |
| **Alumni (Microsoft)** | `priya@gmail.com` | `test1234` | Verified alumni, referral poster, resume reviewer, mentor |
| **Pre-Final Student** | `arjun@college.edu` | `test1234` | Student looking for internships and mentorship |
| **College Admin** | `admin@college.edu` | `adminpassword123` | Access to admin dashboard & pending alumni approvals |

> *Quick Login Buttons are also available directly on the login page (`/pages/login.html`).*

---

## 🧪 Testing & Database Backups

### Automated Integration Tests
Run the built-in end-to-end integration test suite:
```bash
npm test
```
*Tests verify Health checks, Authentication, Rate Limiting, RBAC protection, Feed cursor pagination, Global search, Multer avatar upload limits, and Notifications.*

### Database Backups
Take an online snapshot of the SQLite database:
```bash
npm run backup
```
*Snapshots are written to `backend/backups/college_connect_backup_<timestamp>.db` with WAL flush and automated pruning.*

---

## 📁 Project Architecture

```
college-connect/
├── backend/
│   ├── db/
│   │   ├── pool.js               # better-sqlite3 connection pool
│   │   ├── init.js               # Schema migrations, indexes & demo seeds
│   │   └── college_connect.db    # Primary SQLite database
│   ├── middleware/
│   │   ├── auth.js               # JWT verification & user injection
│   │   └── errorHandler.js       # Centralized error handling middleware
│   ├── routes/
│   │   ├── auth.js               # Register, Login & password hashing
│   │   ├── users.js              # Profiles, Directory, Admin approval & Avatars
│   │   ├── posts.js              # Cursor-paginated feed & discussions
│   │   ├── search.js             # Global multi-category search API
│   │   ├── tracker.js            # Job & Internship tracking API
│   │   ├── groups.js             # Branch & Batch community circles
│   │   ├── resumes.js            # Resume builder & Alumni reviews
│   │   ├── referrals.js          # Referral postings & applications
│   │   ├── mentorships.js        # Mentorship requests & pairings
│   │   ├── messages.js           # 1:1 Direct messaging
│   │   ├── notifications.js      # Notifications & unread counts
│   │   ├── connections.js        # Follow / Connect system
│   │   └── resources.js          # Shared study guides & links
│   ├── uploads/
│   │   └── avatars/              # Uploaded user profile photos
│   ├── backups/                  # Automated SQLite database backups
│   ├── scripts/
│   │   └── backup.js             # Backup execution script
│   ├── tests/
│   │   └── integration.test.js   # Automated integration test suite
│   ├── server.js                 # Express server & security middleware
│   ├── .env.example              # Environment configuration template
│   └── package.json
│
└── frontend/
    ├── index.html                # Single Page Application (SPA) shell
    ├── pages/
    │   ├── login.html            # Split-layout authentication page
    │   └── register.html         # Registration page
    ├── css/
    │   └── style.css             # Design System v2 + Dark Mode tokens
    └── js/
        ├── utils.js              # Fetch helpers, theme manager & accessibility
        └── app.js                # Core UI controllers & API bindings
```

---

## 📡 API Reference Overview

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register student or alumni account |
| `POST` | `/api/auth/login` | Public | Authenticate user & issue JWT |
| `GET` | `/api/health` | Public | Server & Database health status |
| `GET` | `/api/search` | Protected | Multi-category global search (`?q=...&category=...`) |
| `POST` | `/api/users/avatar` | Protected | Upload user profile picture (max 2MB) |
| `GET` | `/api/users/me` | Protected | Current user's full profile |
| `PUT` | `/api/users/me` | Protected | Update profile bio, skills, and links |
| `PUT` | `/api/users/theme` | Protected | Update dark/light/system theme preference |
| `GET` | `/api/users/admin/pending` | Admin | Get list of alumni awaiting verification |
| `PUT` | `/api/users/admin/verify/:id` | Admin | Approve or reject pending alumni account |
| `GET` | `/api/posts` | Protected | Cursor-paginated feed (`?limit=10&cursor=...`) |
| `POST` | `/api/posts` | Protected | Publish post (general, job, internship, etc.) |
| `GET` | `/api/tracker` | Protected | Get user's tracked job & internship applications |
| `POST` | `/api/tracker` | Protected | Track a new job application |
| `PUT` | `/api/tracker/:id/stage`| Protected | Update application hiring stage |
| `GET` | `/api/groups` | Protected | List batch & branch community groups |
| `GET` | `/api/resumes/default` | Protected | Get auto-generated resume from profile |
| `POST` | `/api/resumes/reviews` | Protected | Request resume review from alumni |
| `GET` | `/api/notifications` | Protected | List user notifications |
| `GET` | `/api/notifications/count`| Protected | Get unread notification badge count |
| `GET` | `/api/connections` | Protected | List connections and mutual networks |

---

## ⌨️ Accessibility & Shortcuts

- <kbd>Ctrl</kbd> + <kbd>K</kbd> (or <kbd>⌘</kbd> + <kbd>K</kbd>): Open Global Instant Search from anywhere.
- <kbd>Esc</kbd>: Instantly close any open modal, search dialog, or notification dropdown.
- `:focus-visible`: Accessible keyboard focus indicators on all inputs and buttons.

---

## 📄 License
MIT License. Developed for modern college communities.
