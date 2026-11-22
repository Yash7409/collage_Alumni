# 🎓 College Connect

> **A modern, private, verified college networking and career collaboration platform connecting students, alumni, and administrators.**

---

## 🌟 Key Highlights & Capabilities

College Connect is designed to solve the college networking gap — allowing students to connect with verified alumni, receive referrals, get 1-on-1 mentorship, build ATS-ready resumes with alumni reviews, collaborate in branch & batch groups, and track internship applications in a centralized workspace.

### 🛡️ Security & Enterprise Architecture
- **Fail-Safe JWT Secret**: Server strictly verifies a strong `JWT_SECRET` (min 16 chars) at startup; fails fast if missing.
- **Three-Tier Rate Limiting**:
  - `Login Limiter`: 10 attempts per 15 minutes.
  - `Register Limiter`: 5 attempts per hour.
  - `Global API Limiter`: 200 requests per minute.
- **Enterprise Security Headers**: Configured via `helmet`.
- **Role-Based Access Control (RBAC)**: Strict role guards on admin routes (`/api/users/admin/*`). Students cannot promote themselves or access administrative queues.
- **Centralized Error Handling**: Standardized error responses handling SQLite constraints, Multer uploads, JWT expiry, and unhandled errors.

### ⚡ Core Features
1. **Interactive Feed with Cursor Pagination**:
   - Filter posts by category: Jobs, Internships, Experiences, Resources, Events, Asks.
   - Cursor-based lazy loading (`next_cursor` & `has_more`) preventing post duplication and improving performance.
2. **Global Instant Search (`Ctrl+K`)**:
   - Omnibox search modal searching across People, Feed Posts, Referrals, Resources, and Groups.
   - Accessible with `Ctrl+K` (or `Cmd+K`) and `Esc` to close.
3. **Profile Photos & Multer Validation**:
   - Upload avatars directly in profile settings (`POST /api/users/avatar`).
   - File validation: JPG, PNG, WebP, GIF up to 2MB.
   - Instant image preview with fallback to initials.
4. **Connections & Follow System**:
   - Send, accept, reject, or cancel connection requests.
   - Displays mutual connection counts and shared skills on user profiles.
5. **Job & Internship Tracker**:
   - Full career management tool with interactive **Kanban Board** (Drag-free stage selector) and **Table View**.
   - 5 Stages: `Applied`, `Assessment`, `Interview`, `Offer`, `Rejected`.
6. **Branch & Batch Groups**:
   - Dedicated communities for departments (CSE, AI/ML, ECE) and placement preparation.
   - Group-specific discussion threads and member rosters.
7. **ATS Resume Builder + Alumni Review Scorecard**:
   - Real-time A4 ATS resume preview with customizable sections.
   - Request review from verified alumni.
   - Alumni submit 3-pillar ratings (ATS & Layout, Impact & Metrics, Skills Relevance) + action items.
8. **Dark Mode & Theme Preferences**:
   - Automatic system OS detection with instant toggle between Light ☀️ and Dark 🌙 modes.
   - Persisted in database per user and synchronized across sessions.
9. **Real-time Notifications**:
   - Instant notification bell dropdown with unread badge counter.
   - Notifications generated on comments, connection requests, referral applications, and reviews.
10. **Automated SQLite Database Backups**:
    - Zero-downtime, crash-safe database snapshot using SQLite's online backup API (`npm run backup`).
    - Automatic retention managing up to 10 latest snapshots in `backend/backups/`.
11. **Automated Integration Test Suite**:
    - End-to-end integration tests covering Auth, RBAC, Feed, Search, Uploads, and Notifications (`npm test`).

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
JWT_SECRET=college_connect_super_secure_jwt_secret_key_2026_production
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
