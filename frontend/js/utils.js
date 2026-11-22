// ── API Base ──
const API = (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin !== 'null' && !window.location.origin.startsWith('file:'))
  ? window.location.origin + '/api'
  : 'http://localhost:3000/api';

// ── Token helpers ──
const getToken = () => localStorage.getItem('cc_token');
const getUser  = () => JSON.parse(localStorage.getItem('cc_user') || 'null');
const setAuth  = (token, user) => {
  localStorage.setItem('cc_token', token);
  localStorage.setItem('cc_user', JSON.stringify(user));
  if (user && user.theme_preference) {
    localStorage.setItem('cc_theme', user.theme_preference);
  }
};
const clearAuth = () => { localStorage.removeItem('cc_token'); localStorage.removeItem('cc_user'); };

// ── Fetch wrapper ──
async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };
  const res = await fetch(API + path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    clearAuth();
    if (!window.location.pathname.includes('/pages/login.html')) {
      window.location.href = '/pages/login.html';
    }
    throw new Error('Session expired. Please log in again.');
  }
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// ── Toast ──
function toast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ── Avatar initials & photos ──
function avatarEl(user, size = 'md') {
  const el = document.createElement('div');
  el.className = `avatar avatar-${size}`;

  if (user && user.avatar_url) {
    const img = document.createElement('img');
    img.src = user.avatar_url;
    img.alt = user.name || 'User';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    img.style.borderRadius = '50%';
    img.onerror = () => {
      img.remove();
      renderInitials(el, user);
    };
    el.appendChild(img);
  } else {
    renderInitials(el, user);
  }
  return el;
}

function renderInitials(el, user) {
  const initials = (user?.name || 'U').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  el.textContent = initials;
  el.style.background = stringToColor(user?.name || '');
  el.style.color = 'white';
}

function stringToColor(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  const colors = ['#4f46e5','#0ea5e9','#22c55e','#f59e0b','#ef4444','#8b5cf6','#ec4899','#14b8a6'];
  return colors[Math.abs(hash) % colors.length];
}

// ── HTML Sanitization / XSS Prevention ──
function escapeHtml(str) {
  if (!str && str !== 0) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ── Role badge ──
function roleBadge(role) {
  const labels = { pre_final: 'Pre-Final', final: 'Final Year', recent_grad: 'Recent Grad', alumni: 'Alumni', admin: 'Admin' };
  return `<span class="badge badge-${role}">${labels[role] || role}</span>`;
}

// ── Time helpers ──
function timeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = (Date.now() - new Date(dateStr)) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff/60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff/3600)}h ago`;
  if (diff < 2592000) return `${Math.floor(diff/86400)}d ago`;
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function isOnline(lastSeenStr) {
  if (!lastSeenStr) return false;
  // If active within last 4 minutes
  const diff = (Date.now() - new Date(lastSeenStr)) / 1000;
  return diff >= 0 && diff < 240;
}

function formatLastSeen(lastSeenStr) {
  if (!lastSeenStr) return 'Offline';
  if (isOnline(lastSeenStr)) return 'Active now';
  return 'Active ' + timeAgo(lastSeenStr);
}

// ── Navigation ──
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const page = document.getElementById(pageId);
  if (page) page.classList.add('active');
  const nav = document.querySelector(`.nav-item[data-page="${pageId}"]`);
  if (nav) nav.classList.add('active');

  // Close mobile sidebar on navigation
  toggleMobileSidebar(false);

  // Load page data
  if (pageId === 'page-feed') loadFeed();
  if (pageId === 'page-directory') loadDirectory();
  if (pageId === 'page-referrals') loadReferrals();
  if (pageId === 'page-career') loadCareerHub();
  if (pageId === 'page-mentorship') loadMentorship();
  if (pageId === 'page-resources') loadResources();
  if (pageId === 'page-groups') loadGroups();
  if (pageId === 'page-tracker') loadTracker();
  if (pageId === 'page-resumes') loadResumeBuilder();
  if (pageId === 'page-messages') loadInbox();
  if (pageId === 'page-profile') loadMyProfile();
}

// ── Mobile Sidebar Drawer ──
function toggleMobileSidebar(show = null) {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (!sidebar) return;

  const isOpen = sidebar.classList.contains('open');
  const shouldOpen = show !== null ? show : !isOpen;

  if (shouldOpen) {
    sidebar.classList.add('open');
    if (backdrop) backdrop.classList.add('active');
    document.body.style.overflow = 'hidden';
  } else {
    sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('active');
    document.body.style.overflow = '';
  }
}

// ── Modal helpers ──
function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

// ── Auth Guard ──
function requireAuth() {
  if (!getToken()) {
    window.location.href = '/pages/login.html';
    return false;
  }
  return true;
}

function logout() {
  clearAuth();
  window.location.href = '/pages/login.html';
}

// ── Utility: escape HTML to prevent XSS ──
function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ══════════════════════════════════════════
// THEME MANAGEMENT (Dark Mode & Preference Sync)
// ══════════════════════════════════════════
function getStoredTheme() {
  return localStorage.getItem('cc_theme') || 'system';
}

function getSystemTheme() {
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getEffectiveTheme(preference) {
  const p = preference || getStoredTheme();
  return p === 'system' ? getSystemTheme() : p;
}

function updateThemeUI(effectiveTheme) {
  const isDark = effectiveTheme === 'dark';
  document.querySelectorAll('.theme-icon-light').forEach(el => el.style.display = isDark ? 'inline-block' : 'none');
  document.querySelectorAll('.theme-icon-dark').forEach(el => el.style.display = isDark ? 'none' : 'inline-block');
  document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
    btn.setAttribute('title', isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode');
    btn.setAttribute('aria-label', isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode');
  });
}

function applyTheme(preference, saveToBackend = true) {
  const effective = getEffectiveTheme(preference);
  document.documentElement.setAttribute('data-theme', effective);
  localStorage.setItem('cc_theme', preference);
  updateThemeUI(effective);

  // Sync to user profile if logged in
  if (saveToBackend && typeof getToken === 'function' && getToken()) {
    apiFetch('/users/theme', {
      method: 'PUT',
      body: JSON.stringify({ theme: preference })
    }).then(() => {
      const user = getUser();
      if (user) {
        user.theme_preference = preference;
        localStorage.setItem('cc_user', JSON.stringify(user));
      }
    }).catch(err => {
      console.warn('Could not sync theme preference to backend:', err.message);
    });
  }
}

function toggleTheme() {
  const currentEffective = document.documentElement.getAttribute('data-theme') || getEffectiveTheme();
  const next = currentEffective === 'dark' ? 'light' : 'dark';
  applyTheme(next, true);
  if (typeof toast === 'function') {
    toast(`Switched to ${next === 'dark' ? 'Dark 🌙' : 'Light ☀️'} mode`, 'info');
  }
}

function initTheme() {
  const user = typeof getUser === 'function' ? getUser() : null;
  const pref = (user && user.theme_preference) ? user.theme_preference : getStoredTheme();
  applyTheme(pref, false);

  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (getStoredTheme() === 'system') {
        applyTheme('system', false);
      }
    });
  }
}

// Auto-run initTheme when DOM loads or immediately
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTheme);
} else {
  initTheme();
}

// ══════════════════════════════════════════
//  KEYBOARD ACCESSIBILITY & GLOBAL SHORTCUTS
// ══════════════════════════════════════════
window.addEventListener('keydown', (e) => {
  // ESC: Close open modals, notification dropdown, and mobile sidebar
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));
    const notifDropdown = document.getElementById('notif-dropdown');
    if (notifDropdown && !notifDropdown.classList.contains('hidden')) {
      notifDropdown.classList.add('hidden');
    }
    if (typeof toggleMobileSidebar === 'function') {
      toggleMobileSidebar(false);
    }
  }

  // Ctrl+K / Cmd+K: Open Global Search
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (typeof openGlobalSearch === 'function') {
      openGlobalSearch();
    }
  }
});


