// ══════════════════════════════════════════
//  College Connect — Main App Logic
// ══════════════════════════════════════════

// ── On load: auth check ──
document.addEventListener('DOMContentLoaded', () => {
  if (!getToken()) {
    window.location.href = '/pages/login.html';
    return;
  }
  // Populate sidebar
  const user = getUser();
  if (user) {
    populateSidebar(user);
    if (user.theme_preference) applyTheme(user.theme_preference, false);
  }
  // Sync latest user profile and theme from server
  apiFetch('/users/me').then(me => {
    if (me) {
      localStorage.setItem('cc_user', JSON.stringify(me));
      if (me.theme_preference && me.theme_preference !== getStoredTheme()) {
        applyTheme(me.theme_preference, false);
      }
    }
  }).catch(() => {});

  // Show app
  document.getElementById('auth-check').style.display = 'none';
  document.getElementById('app-shell').style.display = 'flex';

  // Show alumni-only controls
  if (['recent_grad', 'alumni'].includes(user?.role)) {
    const btnRef = document.getElementById('btn-post-referral');
    if (btnRef) btnRef.style.display = 'inline-flex';
    const tabIn = document.getElementById('tab-incoming');
    if (tabIn) tabIn.style.display = 'inline-flex';
  }

  // Show admin navigation link if admin
  if (user?.role === 'admin') {
    const navAdmin = document.getElementById('nav-admin');
    if (navAdmin) navAdmin.style.display = 'flex';
  }

  // Setup notification polling and activity ping
  pollNotifications();
  setInterval(pollNotifications, 15000);

  // Ping presence every 40s
  apiFetch('/users/me/ping', { method: 'PUT' }).catch(() => {});
  setInterval(() => {
    apiFetch('/users/me/ping', { method: 'PUT' }).catch(() => {});
  }, 40000);

  // Close notifications dropdown on outside click
  document.addEventListener('click', (e) => {
    const dropdown = document.getElementById('notif-dropdown');
    const bellBtn = document.getElementById('btn-notifications');
    if (dropdown && !dropdown.classList.contains('hidden') && !dropdown.contains(e.target) && !bellBtn.contains(e.target)) {
      dropdown.classList.add('hidden');
    }
  });

  // Load default page
  loadFeed();
});

function populateSidebar(user) {
  const el = document.getElementById('sidebar-avatar');
  if (el) {
    const av = avatarEl(user, 'sm');
    el.replaceWith(av);
    av.id = 'sidebar-avatar';
  }
  const roleLabels = { pre_final:'Pre-Final', final:'Final Year', recent_grad:'Recent Grad', alumni:'Alumni', admin:'Admin' };
  document.getElementById('sidebar-name').textContent = user.name;
  document.getElementById('sidebar-role').textContent = roleLabels[user.role] || user.role;
}

// ══════════════════════════════════════════
//  NOTIFICATIONS
// ══════════════════════════════════════════
async function pollNotifications() {
  try {
    const data = await apiFetch('/notifications/count');
    const badge = document.getElementById('notif-badge');
    if (badge) {
      if (data.count > 0) {
        badge.textContent = data.count > 99 ? '99+' : data.count;
        badge.style.display = 'inline-block';
      } else {
        badge.style.display = 'none';
      }
    }
  } catch (e) {
    // silent
  }
}

function toggleNotifications(event) {
  if (event) event.stopPropagation();
  const dropdown = document.getElementById('notif-dropdown');
  if (!dropdown) return;
  const isHidden = dropdown.classList.contains('hidden');
  if (isHidden) {
    dropdown.classList.remove('hidden');
    loadNotifications();
  } else {
    dropdown.classList.add('hidden');
  }
}

async function loadNotifications() {
  const list = document.getElementById('notif-list');
  if (!list) return;
  list.innerHTML = '<div class="loading-overlay" style="min-height:100px;"><div class="spinner"></div></div>';
  try {
    const notifs = await apiFetch('/notifications');
    if (!notifs.length) {
      list.innerHTML = `
        <div style="padding:28px 16px;text-align:center;color:var(--text-muted);font-size:0.85rem;">
          <div style="font-size:1.8rem;margin-bottom:6px;">🔔</div>
          No notifications yet
        </div>`;
      return;
    }

    const typeIcons = {
      comment: '💬',
      mentorship_request: '🤝',
      mentorship_update: '🎯',
      referral_application: '📣',
      referral_update: '💼',
      message: '✉️',
      system: '🛡️',
      connect_request: '👥',
      connect_accepted: '🎉'
    };

    list.innerHTML = notifs.map(n => `
      <div class="notif-item ${!n.is_read ? 'unread' : ''}" onclick="handleNotifClick('${n.id}', '${n.link_type}', '${n.link_id}')">
        <div class="notif-icon">${typeIcons[n.type] || '🔔'}</div>
        <div style="flex:1;min-width:0;">
          <div class="notif-title">${escHtml(n.title)}</div>
          <div class="notif-body">${escHtml(n.body)}</div>
          <div class="notif-time">${timeAgo(n.created_at)}</div>
        </div>
      </div>
    `).join('');
  } catch (e) {
    list.innerHTML = `<div style="padding:16px;color:var(--danger);font-size:0.85rem;">${e.message}</div>`;
  }
}

async function handleNotifClick(notifId, linkType, linkId) {
  try {
    await apiFetch(`/notifications/${notifId}/read`, { method: 'POST' });
    pollNotifications();
  } catch (e) {}

  const dropdown = document.getElementById('notif-dropdown');
  if (dropdown) dropdown.classList.add('hidden');

  if (linkType === 'post') {
    showPage('page-feed');
  } else if (linkType === 'mentorship') {
    showPage('page-mentorship');
  } else if (linkType === 'referral') {
    showPage('page-referrals');
  } else if (linkType === 'message') {
    showPage('page-messages');
    if (linkId) openChat(linkId, 'User');
  } else if (linkType === 'profile') {
    if (linkId) {
      viewUser(linkId);
    } else {
      showPage('page-profile');
    }
  }
}

async function markAllNotificationsRead() {
  try {
    await apiFetch('/notifications/read-all', { method: 'POST' });
    pollNotifications();
    loadNotifications();
    toast('All marked as read', 'success');
  } catch (e) {
    toast(e.message, 'error');
  }
}


// ══════════════════════════════════════════
//  FEED & POSTS (Cursor-based Pagination)
// ══════════════════════════════════════════
let currentFeedType = null;
let currentFeedCursor = null;
let feedHasMore = false;

async function loadFeed(type = null, append = false) {
  const list = document.getElementById('feed-list');
  if (!append) {
    currentFeedType = type;
    currentFeedCursor = null;
    list.innerHTML = '<div class="loading-overlay"><div class="spinner"></div></div>';
  }

  try {
    let url = `/posts?limit=10`;
    if (currentFeedType) url += `&type=${currentFeedType}`;
    if (append && currentFeedCursor) url += `&cursor=${encodeURIComponent(currentFeedCursor)}`;

    const res = await apiFetch(url);
    const posts = Array.isArray(res) ? res : (res.posts || []);
    feedHasMore = Array.isArray(res) ? false : Boolean(res.has_more);
    currentFeedCursor = Array.isArray(res) ? null : res.next_cursor;

    if (!append) {
      if (!posts.length) {
        list.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div><h3>No posts yet</h3><p>Be the first to share something!</p></div>`;
        return;
      }
      list.innerHTML = `
        <div id="feed-items-container">
          ${posts.map(renderPostCard).join('')}
        </div>
        <div id="feed-load-more-wrap" style="text-align:center;margin-top:24px;${feedHasMore ? '' : 'display:none;'}">
          <button class="btn btn-secondary btn-sm" id="btn-load-more-feed" onclick="loadMoreFeed()" style="min-width:180px;padding:9px 24px;">
            Load More Posts ↓
          </button>
        </div>
      `;
    } else {
      const container = document.getElementById('feed-items-container');
      if (container) {
        container.insertAdjacentHTML('beforeend', posts.map(renderPostCard).join(''));
      }
      const wrap = document.getElementById('feed-load-more-wrap');
      if (wrap) {
        wrap.style.display = feedHasMore ? 'block' : 'none';
      }
    }
  } catch (e) {
    if (!append) {
      list.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><h3>Failed to load feed</h3><p>${e.message}</p></div>`;
    } else {
      toast('Failed to load older posts: ' + e.message, 'error');
    }
  }
}

async function loadMoreFeed() {
  const btn = document.getElementById('btn-load-more-feed');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner" style="width:14px;height:14px;border-width:2px;display:inline-block;margin-right:6px;vertical-align:middle;"></div> Loading...';
  }
  await loadFeed(currentFeedType, true);
  if (btn) {
    btn.disabled = false;
    btn.innerHTML = 'Load More Posts ↓';
  }
}

function renderPostCard(post) {
  const user = getUser();
  const typeIcons = { job:'💼', internship:'🏢', experience:'🌟', resource:'📎', event:'📅', ask:'❓', general:'💬' };
  return `
  <div class="post-card" id="post-${post.id}">
    <div class="post-card-header">
      <div class="avatar avatar-md" style="background:${stringToColor(post.author_name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;flex-shrink:0;">
        ${(post.author_name||'U').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase()}
      </div>
      <div style="flex:1;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="cursor:pointer;" onclick="viewUser('${post.author_id}')">${post.author_name}</strong>
          ${roleBadge(post.author_role)}
          <span style="color:var(--text-muted);font-size:0.82rem;">${post.batch_year ? '· Batch ' + post.batch_year : ''}</span>
        </div>
        <div style="font-size:0.8rem;color:var(--text-muted);">${timeAgo(post.created_at)}</div>
      </div>
      <span class="post-type-badge post-type-${post.type}">${typeIcons[post.type]||'📝'} ${post.type}</span>
    </div>
    <div class="post-card-body">
      <h3 style="margin-bottom:8px;">${escHtml(post.title)}</h3>
      <p style="color:var(--text-secondary);white-space:pre-wrap;">${escHtml(post.content)}</p>
      ${post.company ? `<div style="margin-top:8px;font-size:0.88rem;"><strong>🏢 Company:</strong> ${escHtml(post.company)}</div>` : ''}
      ${post.external_url ? `<a href="${post.external_url}" target="_blank" class="btn btn-sm btn-secondary" style="margin-top:10px;">🔗 View Link</a>` : ''}
    </div>
    <div class="post-card-footer">
      <button class="btn btn-ghost btn-sm" onclick="toggleLike('${post.id}', this)" ${post.liked_by_me ? 'style="color:var(--primary);"' : ''}>
        ${post.liked_by_me ? '❤️' : '🤍'} <span class="like-count">${post.likes_count}</span>
      </button>
      <button class="btn btn-ghost btn-sm" onclick="toggleComments('${post.id}')">💬 Comment</button>
      <button class="btn btn-ghost btn-sm" onclick="startChat('${post.author_id}', '${escHtml(post.author_name)}')">✉️ Message</button>
      ${post.author_id === user?.id ? `<button class="btn btn-ghost btn-sm" style="margin-left:auto;color:var(--danger);" onclick="deletePost('${post.id}')">🗑️</button>` : ''}
    </div>
    <div id="comments-${post.id}" style="display:none;border-top:1px solid var(--border);padding:12px 20px;"></div>
  </div>`;
}

async function toggleLike(postId, btn) {
  try {
    const res = await apiFetch(`/posts/${postId}/like`, { method: 'POST' });
    const countEl = btn.querySelector('.like-count');
    const count = parseInt(countEl.textContent);
    if (res.liked) { btn.innerHTML = `❤️ <span class="like-count">${count + 1}</span>`; btn.style.color = 'var(--primary)'; }
    else { btn.innerHTML = `🤍 <span class="like-count">${count - 1}</span>`; btn.style.color = ''; }
  } catch (e) { toast(e.message, 'error'); }
}

async function toggleComments(postId) {
  const box = document.getElementById(`comments-${postId}`);
  if (box.style.display === 'none') {
    box.style.display = 'block';
    box.innerHTML = '<div class="spinner"></div>';
    try {
      const comments = await apiFetch(`/posts/${postId}/comments`);
      box.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;">
          ${comments.length ? comments.map(c => `
            <div style="display:flex;gap:8px;align-items:flex-start;">
              <div class="avatar avatar-sm" style="background:${stringToColor(c.author_name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;flex-shrink:0;">${(c.author_name||'U')[0].toUpperCase()}</div>
              <div style="background:var(--bg);border-radius:12px;padding:8px 12px;flex:1;">
                <strong style="font-size:0.85rem;">${escHtml(c.author_name)}</strong>
                <p style="font-size:0.88rem;margin-top:2px;">${escHtml(c.content)}</p>
              </div>
            </div>`).join('') : '<p style="color:var(--text-muted);font-size:0.88rem;">No comments yet.</p>'}
        </div>
        <div style="display:flex;gap:8px;">
          <input class="form-input" id="comment-input-${postId}" placeholder="Write a comment..." style="flex:1;" />
          <button class="btn btn-primary btn-sm" onclick="submitComment('${postId}')">Post</button>
        </div>`;
    } catch (e) { box.innerHTML = `<p style="color:var(--danger);">${e.message}</p>`; }
  } else {
    box.style.display = 'none';
  }
}

async function submitComment(postId) {
  const input = document.getElementById(`comment-input-${postId}`);
  const content = input.value.trim();
  if (!content) return;
  try {
    await apiFetch(`/posts/${postId}/comments`, { method: 'POST', body: JSON.stringify({ content }) });
    input.value = '';
    toggleComments(postId); toggleComments(postId); // refresh
    toast('Comment posted', 'success');
  } catch (e) { toast(e.message, 'error'); }
}

async function deletePost(postId) {
  if (!confirm('Delete this post?')) return;
  try {
    await apiFetch(`/posts/${postId}`, { method: 'DELETE' });
    document.getElementById(`post-${postId}`)?.remove();
    toast('Post deleted', 'success');
  } catch (e) { toast(e.message, 'error'); }
}

async function submitPost() {
  const payload = {
    type: document.getElementById('post-type').value,
    title: document.getElementById('post-title').value.trim(),
    content: document.getElementById('post-content').value.trim(),
    company: document.getElementById('post-company').value.trim(),
    external_url: document.getElementById('post-url').value.trim()
  };
  if (!payload.title || !payload.content) return toast('Title and content are required', 'error');
  try {
    await apiFetch('/posts', { method: 'POST', body: JSON.stringify(payload) });
    closeModal('modal-create-post');
    document.getElementById('post-title').value = '';
    document.getElementById('post-content').value = '';
    document.getElementById('post-company').value = '';
    document.getElementById('post-url').value = '';
    toast('Post created!', 'success');
    loadFeed();
  } catch (e) { toast(e.message, 'error'); }
}

// ══════════════════════════════════════════
//  DIRECTORY
// ══════════════════════════════════════════
let dirDebounce;
function debounceDir() { clearTimeout(dirDebounce); dirDebounce = setTimeout(loadDirectory, 400); }

async function loadDirectory() {
  const grid = document.getElementById('directory-list');
  grid.innerHTML = '<div class="loading-overlay"><div class="spinner"></div></div>';
  const params = new URLSearchParams();
  const search = document.getElementById('dir-search')?.value?.trim();
  const role = document.getElementById('dir-role')?.value;
  const batch = document.getElementById('dir-batch')?.value;
  const company = document.getElementById('dir-company')?.value?.trim();
  const mentor = document.getElementById('dir-mentor')?.checked;
  if (search) params.set('search', search);
  if (role) params.set('role', role);
  if (batch) params.set('batch_year', batch);
  if (company) params.set('company', company);
  if (mentor) params.set('open_to_mentor', 'true');
  try {
    const users = await apiFetch(`/users?${params.toString()}`);
    if (!users.length) {
      grid.innerHTML = `<div class="empty-state"><div class="empty-icon">👥</div><h3>No members found</h3><p>Try adjusting your filters</p></div>`;
      return;
    }
    grid.innerHTML = users.map(renderUserCard).join('');
  } catch (e) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><h3>Failed to load</h3><p>${e.message}</p></div>`;
  }
}

function renderConnectBtn(userId, status, connectionId) {
  if (status === 'accepted') {
    return `<button class="btn btn-sm btn-secondary" onclick="handleConnectClick('${userId}', 'accepted', '${connectionId}', this)">👥 Connected</button>`;
  }
  if (status === 'pending_sent') {
    return `<button class="btn btn-sm btn-ghost" style="color:var(--text-muted);border:1px dashed var(--border);" onclick="handleConnectClick('${userId}', 'pending_sent', '${connectionId}', this)" title="Click to cancel">⏳ Request Sent</button>`;
  }
  if (status === 'pending_received') {
    return `<button class="btn btn-sm btn-success" onclick="handleConnectClick('${userId}', 'pending_received', '${connectionId}', this)">✓ Accept</button>`;
  }
  return `<button class="btn btn-sm btn-primary" onclick="handleConnectClick('${userId}', 'none', null, this)">➕ Connect</button>`;
}

async function handleConnectClick(userId, status, connectionId, btn) {
  try {
    if (status === 'none') {
      btn.disabled = true;
      btn.textContent = 'Sending...';
      const res = await apiFetch(`/connections/request/${userId}`, { method: 'POST' });
      toast('Connection request sent!', 'success');
      btn.outerHTML = renderConnectBtn(userId, 'pending_sent', res.connectionId);
    } else if (status === 'pending_sent') {
      if (!confirm('Cancel this connection request?')) return;
      btn.disabled = true;
      await apiFetch(`/connections/${userId}`, { method: 'DELETE' });
      toast('Request cancelled', 'info');
      btn.outerHTML = renderConnectBtn(userId, 'none', null);
    } else if (status === 'pending_received') {
      btn.disabled = true;
      btn.textContent = 'Accepting...';
      await apiFetch(`/connections/${connectionId}/accept`, { method: 'PUT' });
      toast('Connected! 🎉', 'success');
      btn.outerHTML = renderConnectBtn(userId, 'accepted', connectionId);
      loadMyProfile();
    } else if (status === 'accepted') {
      if (!confirm('Disconnect from this user?')) return;
      btn.disabled = true;
      await apiFetch(`/connections/${userId}`, { method: 'DELETE' });
      toast('Connection removed', 'info');
      btn.outerHTML = renderConnectBtn(userId, 'none', null);
      loadMyProfile();
    }
  } catch (e) {
    toast(e.message, 'error');
    if (btn) btn.disabled = false;
  }
}

function renderUserCard(u) {
  const me = getUser();
  const initials = (u.name||'U').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();
  const isMe = me?.id === u.id;

  return `
  <div class="user-card" onclick="viewUser('${u.id}')">
    <div style="display:flex;align-items:center;gap:12px;">
      ${u.avatar_url
        ? `<img src="${escHtml(u.avatar_url)}" class="avatar avatar-lg" style="object-fit:cover;" onerror="this.outerHTML='<div class=\\'avatar avatar-lg\\' style=\\'background:${stringToColor(u.name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;\\'>${initials}</div>'"/>`
        : `<div class="avatar avatar-lg" style="background:${stringToColor(u.name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;">${initials}</div>`
      }
      <div style="flex:1;min-width:0;">
        <h4 style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(u.name)}</h4>
        ${roleBadge(u.role)}
        <div style="font-size:0.82rem;color:var(--text-muted);margin-top:4px;">Batch ${u.batch_year} · ${escHtml(u.branch)}</div>
      </div>
    </div>
    ${u.current_company ? `<div style="font-size:0.88rem;color:var(--text-secondary);margin-top:6px;">🏢 ${escHtml(u.current_company)}${u.current_role ? ' · ' + escHtml(u.current_role) : ''}</div>` : ''}
    ${u.bio ? `<p style="font-size:0.85rem;color:var(--text-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:6px;">${escHtml(u.bio)}</p>` : ''}
    ${u.skills?.length ? `<div style="margin-top:6px;">${u.skills.slice(0,3).map(s=>`<span class="tag">${escHtml(s)}</span>`).join('')}${u.skills.length > 3 ? `<span class="tag">+${u.skills.length - 3}</span>` : ''}</div>` : ''}

    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid var(--border-light);">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        ${u.mutual_count > 0 ? `<span class="badge badge-secondary" style="font-size:0.75rem;">👥 ${u.mutual_count} mutual</span>` : ''}
        ${u.open_to_mentor ? '<span class="badge badge-success" style="font-size:0.75rem;">✅ Mentor</span>' : ''}
      </div>
      ${!isMe ? `<div onclick="event.stopPropagation()">${renderConnectBtn(u.id, u.connection_status, u.connection_id)}</div>` : ''}
    </div>
  </div>`;
}

async function viewUser(userId) {
  const box = document.getElementById('view-user-content');
  const actions = document.getElementById('view-user-actions');
  box.innerHTML = '<div class="spinner"></div>';
  actions.innerHTML = '';
  openModal('modal-view-user');

  try {
    const me = getUser();
    const isMe = me?.id === userId;

    // Fetch user profile, mutual connections, and shared interests concurrently
    const [u, mutualData, sharedData] = await Promise.all([
      apiFetch(`/users/${userId}`),
      !isMe ? apiFetch(`/connections/mutual/${userId}`).catch(() => ({ count: 0, users: [] })) : Promise.resolve({ count: 0, users: [] }),
      !isMe ? apiFetch(`/connections/shared-interests/${userId}`).catch(() => ({ totalSharedCount: 0 })) : Promise.resolve({ totalSharedCount: 0 })
    ]);

    const initials = (u.name||'U').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();

    // Render Shared Interests Section
    let sharedInterestsHtml = '';
    if (!isMe && sharedData && sharedData.totalSharedCount > 0) {
      sharedInterestsHtml = `
        <div class="shared-interests-card">
          <div class="shared-interests-header">
            <span>✨ Shared Interests & Common Ground</span>
            <span class="badge badge-primary" style="font-size:0.72rem;background:#4338ca;color:white;">${sharedData.totalSharedCount} match</span>
          </div>
          <div>
            ${sharedData.sameBranch ? `<span class="shared-tag">🎓 Same Branch: ${escHtml(u.branch)}</span>` : ''}
            ${sharedData.sameBatch ? `<span class="shared-tag">📅 Same Batch: ${u.batch_year}</span>` : ''}
            ${(sharedData.sharedSkills || []).map(s => `<span class="shared-tag">💡 ${escHtml(s)}</span>`).join('')}
            ${(sharedData.sharedMentorship || []).map(m => `<span class="shared-tag">🎯 ${escHtml(m)}</span>`).join('')}
            ${(sharedData.sharedLooking || []).map(l => `<span class="shared-tag">🔍 ${escHtml(l)}</span>`).join('')}
          </div>
        </div>`;
    }

    // Render Mutual Connections Section
    let mutualConnectionsHtml = '';
    if (!isMe && mutualData && mutualData.count > 0) {
      mutualConnectionsHtml = `
        <div class="mutual-connections-box">
          <div style="font-size:0.85rem;font-weight:700;color:var(--text-secondary);margin-bottom:6px;">
            👥 ${mutualData.count} Mutual Connection${mutualData.count > 1 ? 's' : ''}
          </div>
          <div class="mutual-chips-row">
            ${mutualData.users.map(m => {
              const mInitials = (m.name||'U').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();
              return `
                <span class="mutual-user-chip" onclick="closeModal('modal-view-user');viewUser('${m.id}')" title="View ${escHtml(m.name)}">
                  <div class="avatar avatar-xs" style="background:${stringToColor(m.name)};color:white;font-size:0.65rem;width:20px;height:20px;display:flex;align-items:center;justify-content:center;border-radius:50%;">${mInitials}</div>
                  <span>${escHtml(m.name)}</span>
                </span>`;
            }).join('')}
          </div>
        </div>`;
    }

    box.innerHTML = `
      <div style="display:flex;align-items:center;gap:16px;margin-bottom:16px;">
        <div class="avatar avatar-xl" style="background:${stringToColor(u.name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;">${initials}</div>
        <div style="flex:1;">
          <h2>${escHtml(u.name)}</h2>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:4px 0;">
            ${roleBadge(u.role)}
            <span style="font-size:0.85rem;color:var(--text-muted);">Batch ${u.batch_year} · ${escHtml(u.branch)}</span>
          </div>
          ${u.current_company ? `<div style="font-size:0.9rem;margin-top:2px;">🏢 ${escHtml(u.current_company)}${u.current_role ? ' — ' + escHtml(u.current_role) : ''}</div>` : ''}
          ${u.last_seen ? `<div style="font-size:0.75rem;color:var(--text-muted);margin-top:3px;"><span class="online-indicator ${isOnline(u.last_seen)?'online':'offline'}"></span> ${formatLastSeen(u.last_seen)}</div>` : ''}
        </div>
      </div>

      ${sharedInterestsHtml}
      ${mutualConnectionsHtml}

      ${u.bio ? `<p style="color:var(--text-secondary);margin-bottom:12px;white-space:pre-wrap;">${escHtml(u.bio)}</p>` : ''}
      ${u.skills?.length ? `<div style="margin-bottom:12px;"><strong style="font-size:0.85rem;">Skills</strong><br/>${u.skills.map(s=>`<span class="tag">${escHtml(s)}</span>`).join('')}</div>` : ''}
      ${u.mentorship_areas?.length ? `<div style="margin-bottom:12px;"><strong style="font-size:0.85rem;">Can help with</strong><br/>${u.mentorship_areas.map(s=>`<span class="tag">${escHtml(s)}</span>`).join('')}</div>` : ''}
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px;">
        ${u.linkedin_url ? `<a href="${u.linkedin_url}" target="_blank" class="btn btn-sm btn-secondary">LinkedIn</a>` : ''}
        ${u.github_url ? `<a href="${u.github_url}" target="_blank" class="btn btn-sm btn-secondary">GitHub</a>` : ''}
      </div>`;

    if (!isMe) {
      actions.innerHTML = `
        <div style="margin-right:auto;">
          ${renderConnectBtn(u.id, u.connection_status, u.connection_id)}
        </div>
        <button class="btn btn-secondary" onclick="closeModal('modal-view-user')">Close</button>
        <button class="btn btn-primary" onclick="closeModal('modal-view-user');startChat('${u.id}','${escHtml(u.name)}')">💬 Message</button>
        ${u.open_to_mentor ? `<button class="btn btn-success" onclick="openMentorRequest('${u.id}')">🤝 Request Mentorship</button>` : ''}`;
    } else {
      actions.innerHTML = `<button class="btn btn-secondary" onclick="closeModal('modal-view-user')">Close</button>`;
    }
  } catch (e) {
    box.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><h3>${e.message}</h3></div>`;
  }
}


// ══════════════════════════════════════════
//  REFERRALS
// ══════════════════════════════════════════
let currentReferralId = null;

async function loadReferrals() {
  const list = document.getElementById('referrals-list');
  list.innerHTML = '<div class="loading-overlay"><div class="spinner"></div></div>';
  try {
    const refs = await apiFetch('/referrals');
    if (!refs.length) {
      list.innerHTML = `<div class="empty-state"><div class="empty-icon">📣</div><h3>No referrals posted yet</h3><p>Alumni can post referral opportunities here</p></div>`;
      return;
    }
    list.innerHTML = refs.map(renderReferralCard).join('');
  } catch (e) {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><h3>${e.message}</h3></div>`;
  }
}

function renderReferralCard(r) {
  const me = getUser();
  const isOwner = r.poster_id === me?.id;
  const initials = (r.poster_name||'U').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();
  return `
  <div class="card" style="margin-bottom:16px;">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
      <div class="avatar avatar-md" style="background:${stringToColor(r.poster_name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;">${initials}</div>
      <div>
        <strong style="cursor:pointer;" onclick="viewUser('${r.poster_id}')">${escHtml(r.poster_name)}</strong>
        ${roleBadge(r.poster_role)}
        <div style="font-size:0.8rem;color:var(--text-muted);">${timeAgo(r.created_at)}</div>
      </div>
    </div>
    <h3 style="margin-bottom:4px;">🏢 ${escHtml(r.company)} — ${escHtml(r.role)}</h3>
    ${r.description ? `<p style="color:var(--text-secondary);font-size:0.92rem;margin:8px 0;">${escHtml(r.description)}</p>` : ''}
    <div style="display:flex;gap:16px;font-size:0.85rem;color:var(--text-muted);flex-wrap:wrap;margin:8px 0;">
      ${r.slots_available ? `<span>🎯 ${r.slots_available} slot${r.slots_available>1?'s':''} available</span>` : ''}
      ${r.deadline ? `<span>📅 Deadline: ${new Date(r.deadline).toLocaleDateString('en-IN')}</span>` : ''}
    </div>
    <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
      ${r.jd_url ? `<a href="${r.jd_url}" target="_blank" class="btn btn-sm btn-secondary">📄 View JD</a>` : ''}
      ${!isOwner && !r.applied ? `<button class="btn btn-primary btn-sm" onclick="openApplyModal('${r.id}')">✅ Apply</button>` : ''}
      ${!isOwner && r.applied ? `<span class="badge badge-success">✅ Applied</span>` : ''}
      ${isOwner ? `<button class="btn btn-secondary btn-sm" onclick="viewApplications('${r.id}')">👥 View Applications</button>` : ''}
      <button class="btn btn-ghost btn-sm" onclick="startChat('${r.poster_id}','${escHtml(r.poster_name)}')">💬 Message</button>
    </div>
  </div>`;
}

function openApplyModal(refId) {
  currentReferralId = refId;
  document.getElementById('apply-note').value = '';
  openModal('modal-apply-referral');
}

async function submitApplication() {
  const note = document.getElementById('apply-note').value.trim();
  try {
    await apiFetch(`/referrals/${currentReferralId}/apply`, { method: 'POST', body: JSON.stringify({ note }) });
    closeModal('modal-apply-referral');
    toast('Application submitted!', 'success');
    loadReferrals();
  } catch (e) { toast(e.message, 'error'); }
}

async function submitReferral() {
  const payload = {
    company: document.getElementById('ref-company').value.trim(),
    role: document.getElementById('ref-role').value.trim(),
    description: document.getElementById('ref-desc').value.trim(),
    slots_available: parseInt(document.getElementById('ref-slots').value) || 1,
    deadline: document.getElementById('ref-deadline').value || null,
    jd_url: document.getElementById('ref-jd').value.trim()
  };
  if (!payload.company || !payload.role) return toast('Company and role are required', 'error');
  try {
    await apiFetch('/referrals', { method: 'POST', body: JSON.stringify(payload) });
    closeModal('modal-create-referral');
    toast('Referral posted!', 'success');
    loadReferrals();
  } catch (e) { toast(e.message, 'error'); }
}

async function viewApplications(refId) {
  try {
    const apps = await apiFetch(`/referrals/${refId}/applications`);
    if (!apps.length) { toast('No applications yet', 'info'); return; }
    const html = apps.map(a => `
      <div style="border:1px solid var(--border);border-radius:8px;padding:12px;margin-bottom:10px;">
        <strong>${escHtml(a.name)}</strong> ${roleBadge(a.applicant_role)} — Batch ${a.batch_year}, ${escHtml(a.branch)}
        ${a.note ? `<p style="margin-top:6px;font-size:0.88rem;color:var(--text-secondary);">${escHtml(a.note)}</p>` : ''}
        <div style="margin-top:8px;display:flex;gap:8px;">
          <button class="btn btn-sm btn-success" onclick="updateApp('${a.id}','accepted')">Accept</button>
          <button class="btn btn-sm btn-danger" onclick="updateApp('${a.id}','rejected')">Reject</button>
          <button class="btn btn-sm btn-secondary" onclick="startChat('${a.applicant_id}','${escHtml(a.name)}')">Message</button>
        </div>
      </div>`).join('');
    const box = document.getElementById('view-user-content');
    box.innerHTML = `<h3 style="margin-bottom:12px;">Applications</h3>${html}`;
    document.getElementById('view-user-actions').innerHTML = `<button class="btn btn-secondary" onclick="closeModal('modal-view-user')">Close</button>`;
    openModal('modal-view-user');
  } catch (e) { toast(e.message, 'error'); }
}

async function updateApp(appId, status) {
  try {
    await apiFetch(`/referrals/applications/${appId}`, { method: 'PUT', body: JSON.stringify({ status }) });
    toast(`Application ${status}`, 'success');
  } catch (e) { toast(e.message, 'error'); }
}

// ══════════════════════════════════════════
//  MENTORSHIP
// ══════════════════════════════════════════
let currentMentorId = null;

async function loadMentorship() { switchMentorTab('browse'); }

async function switchMentorTab(tab) {
  const content = document.getElementById('mentorship-content');
  content.innerHTML = '<div class="loading-overlay"><div class="spinner"></div></div>';
  try {
    if (tab === 'browse') {
      const mentors = await apiFetch('/mentorships/mentors');
      if (!mentors.length) {
        content.innerHTML = `<div class="empty-state"><div class="empty-icon">🤝</div><h3>No mentors available yet</h3><p>Alumni who mark themselves as open to mentor will appear here</p></div>`;
        return;
      }
      content.innerHTML = `<div class="directory-grid">${mentors.map(renderMentorCard).join('')}</div>`;
    } else if (tab === 'mine') {
      const mine = await apiFetch('/mentorships/mine');
      if (!mine.length) {
        content.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><h3>No mentorship requests yet</h3><p>Browse mentors and send a request!</p></div>`;
        return;
      }
      content.innerHTML = mine.map(renderMyMentorship).join('');
    } else if (tab === 'incoming') {
      const incoming = await apiFetch('/mentorships/incoming');
      if (!incoming.length) {
        content.innerHTML = `<div class="empty-state"><div class="empty-icon">📥</div><h3>No incoming requests</h3></div>`;
        return;
      }
      content.innerHTML = incoming.map(renderIncomingMentorship).join('');
    }
  } catch (e) {
    content.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><h3>${e.message}</h3></div>`;
  }
}

function renderMentorCard(u) {
  const initials = (u.name||'U').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();
  return `
  <div class="user-card">
    <div style="display:flex;align-items:center;gap:12px;">
      <div class="avatar avatar-lg" style="background:${stringToColor(u.name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;">${initials}</div>
      <div>
        <h4>${escHtml(u.name)}</h4>
        ${roleBadge(u.role)}
        <div style="font-size:0.82rem;color:var(--text-muted);">Batch ${u.batch_year} · ${escHtml(u.branch)}</div>
      </div>
    </div>
    ${u.current_company ? `<div style="font-size:0.88rem;">🏢 ${escHtml(u.current_company)}</div>` : ''}
    ${u.mentorship_areas?.length ? `<div><strong style="font-size:0.82rem;">Can help with:</strong><br/>${u.mentorship_areas.slice(0,3).map(s=>`<span class="tag">${escHtml(s)}</span>`).join('')}</div>` : ''}
    <div style="display:flex;gap:8px;margin-top:4px;">
      <button class="btn btn-primary btn-sm" onclick="openMentorRequest('${u.id}')">🤝 Request</button>
      <button class="btn btn-secondary btn-sm" onclick="viewUser('${u.id}')">View Profile</button>
    </div>
  </div>`;
}

function renderMyMentorship(m) {
  const statusColors = { pending:'badge-warning', active:'badge-success', completed:'badge-secondary', rejected:'badge-danger' };
  return `
  <div class="card" style="margin-bottom:12px;display:flex;align-items:center;gap:12px;">
    <div class="avatar avatar-md" style="background:${stringToColor(m.mentor_name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;">${(m.mentor_name||'M')[0]}</div>
    <div style="flex:1;">
      <strong>${escHtml(m.mentor_name)}</strong> ${roleBadge(m.mentor_role)}
      <div style="font-size:0.85rem;color:var(--text-secondary);">Goal: ${m.goal ? escHtml(m.goal) : 'Not specified'}</div>
    </div>
    <span class="badge ${statusColors[m.status]||'badge-secondary'}">${m.status}</span>
  </div>`;
}

function renderIncomingMentorship(m) {
  return `
  <div class="card" style="margin-bottom:12px;">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;">
      <div class="avatar avatar-md" style="background:${stringToColor(m.mentee_name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;">${(m.mentee_name||'?')[0]}</div>
      <div>
        <strong>${escHtml(m.mentee_name)}</strong> ${roleBadge(m.mentee_role)}
        <div style="font-size:0.82rem;color:var(--text-muted);">Batch ${m.batch_year} · ${escHtml(m.branch)}</div>
      </div>
      <span class="badge badge-warning" style="margin-left:auto;">${m.status}</span>
    </div>
    ${m.goal ? `<p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:10px;">Goal: ${escHtml(m.goal)}</p>` : ''}
    ${m.status === 'pending' ? `
    <div style="display:flex;gap:8px;">
      <button class="btn btn-success btn-sm" onclick="updateMentorship('${m.id}','active')">✅ Accept</button>
      <button class="btn btn-danger btn-sm" onclick="updateMentorship('${m.id}','rejected')">❌ Decline</button>
      <button class="btn btn-secondary btn-sm" onclick="startChat('${m.mentee_id}','${escHtml(m.mentee_name)}')">💬 Message</button>
    </div>` : ''}
  </div>`;
}

function openMentorRequest(mentorId) {
  currentMentorId = mentorId;
  document.getElementById('mentor-goal').value = '';
  closeModal('modal-view-user');
  openModal('modal-mentor-request');
}

async function submitMentorRequest() {
  const goal = document.getElementById('mentor-goal').value.trim();
  try {
    await apiFetch(`/mentorships/request/${currentMentorId}`, { method: 'POST', body: JSON.stringify({ goal }) });
    closeModal('modal-mentor-request');
    toast('Mentorship request sent!', 'success');
  } catch (e) { toast(e.message, 'error'); }
}

async function updateMentorship(id, status) {
  try {
    await apiFetch(`/mentorships/${id}`, { method: 'PUT', body: JSON.stringify({ status }) });
    toast(`Mentorship ${status}`, 'success');
    switchMentorTab('incoming');
  } catch (e) { toast(e.message, 'error'); }
}

// ══════════════════════════════════════════
//  RESOURCES
// ══════════════════════════════════════════
async function loadResources(category = null) {
  const list = document.getElementById('resources-list');
  list.innerHTML = '<div class="loading-overlay"><div class="spinner"></div></div>';
  const qs = category ? `?category=${category}` : '';
  try {
    const resources = await apiFetch(`/resources${qs}`);
    if (!resources.length) {
      list.innerHTML = `<div class="empty-state"><div class="empty-icon">📚</div><h3>No resources yet</h3><p>Be the first to share a useful resource!</p></div>`;
      return;
    }
    list.innerHTML = resources.map(renderResourceCard).join('');
  } catch (e) {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><h3>${e.message}</h3></div>`;
  }
}

function renderResourceCard(r) {
  const catIcons = { resume:'📄', interview:'🎤', roadmap:'🗺️', event_recording:'🎥', other:'📎' };
  return `
  <div class="card" style="margin-bottom:12px;">
    <div style="display:flex;align-items:flex-start;gap:12px;">
      <div style="font-size:1.8rem;">${catIcons[r.category]||'📎'}</div>
      <div style="flex:1;">
        <h4>${escHtml(r.title)}</h4>
        <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:4px;">by ${escHtml(r.author_name)} ${roleBadge(r.author_role)} · ${timeAgo(r.created_at)}</div>
        ${r.description ? `<p style="font-size:0.88rem;color:var(--text-secondary);">${escHtml(r.description)}</p>` : ''}
        <div style="display:flex;gap:8px;margin-top:10px;align-items:center;">
          ${r.url ? `<a href="${r.url}" target="_blank" class="btn btn-primary btn-sm">🔗 Open Resource</a>` : ''}
          <button class="btn btn-ghost btn-sm" onclick="toggleUpvote('${r.id}',this)" style="${r.upvoted_by_me ? 'color:var(--primary);' : ''}">
            ${r.upvoted_by_me ? '⬆️' : '⬆'} <span>${r.upvotes}</span>
          </button>
        </div>
      </div>
    </div>
  </div>`;
}

async function toggleUpvote(resId, btn) {
  try {
    const res = await apiFetch(`/resources/${resId}/upvote`, { method: 'POST' });
    const count = parseInt(btn.querySelector('span').textContent);
    btn.querySelector('span').textContent = res.upvoted ? count + 1 : count - 1;
    btn.innerHTML = (res.upvoted ? '⬆️ ' : '⬆ ') + `<span>${res.upvoted ? count + 1 : count - 1}</span>`;
    btn.style.color = res.upvoted ? 'var(--primary)' : '';
  } catch (e) { toast(e.message, 'error'); }
}

async function submitResource() {
  const payload = {
    title: document.getElementById('res-title').value.trim(),
    category: document.getElementById('res-category').value,
    description: document.getElementById('res-desc').value.trim(),
    url: document.getElementById('res-url').value.trim()
  };
  if (!payload.title || !payload.url) return toast('Title and URL are required', 'error');
  try {
    await apiFetch('/resources', { method: 'POST', body: JSON.stringify(payload) });
    closeModal('modal-create-resource');
    toast('Resource added!', 'success');
    loadResources();
  } catch (e) { toast(e.message, 'error'); }
}

// ══════════════════════════════════════════
//  JOB & INTERNSHIP TRACKER
// ══════════════════════════════════════════
let currentTrackerView = 'kanban';
let cachedApplications = [];

async function loadTracker() {
  const kanban = document.getElementById('tracker-kanban-view');
  const table = document.getElementById('tracker-table-view');

  try {
    const [apps, stats] = await Promise.all([
      apiFetch('/tracker'),
      apiFetch('/tracker/stats').catch(() => ({ applied: 0, assessment: 0, interview: 0, offer: 0, rejected: 0, total: 0 }))
    ]);

    cachedApplications = apps;

    // Update stats bar
    document.getElementById('tstat-applied').textContent = stats.applied || 0;
    document.getElementById('tstat-assessment').textContent = stats.assessment || 0;
    document.getElementById('tstat-interview').textContent = stats.interview || 0;
    document.getElementById('tstat-offer').textContent = stats.offer || 0;
    document.getElementById('tstat-rejected').textContent = stats.rejected || 0;

    renderTracker();
  } catch (e) {
    if (kanban) kanban.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><h3>Failed to load applications</h3><p>${e.message}</p></div>`;
  }
}

function switchTrackerView(view) {
  currentTrackerView = view;
  const btnK = document.getElementById('btn-view-kanban');
  const btnT = document.getElementById('btn-view-table');
  const kanbanView = document.getElementById('tracker-kanban-view');
  const tableView = document.getElementById('tracker-table-view');

  if (view === 'kanban') {
    btnK.className = 'btn btn-sm btn-primary';
    btnT.className = 'btn btn-sm btn-ghost';
    kanbanView.style.display = 'grid';
    tableView.style.display = 'none';
  } else {
    btnK.className = 'btn btn-sm btn-ghost';
    btnT.className = 'btn btn-sm btn-primary';
    kanbanView.style.display = 'none';
    tableView.style.display = 'block';
  }
  renderTracker();
}

function renderTracker() {
  if (currentTrackerView === 'kanban') {
    renderKanban();
  } else {
    renderTrackerTable();
  }
}

function renderKanban() {
  const container = document.getElementById('tracker-kanban-view');
  if (!container) return;

  const stages = [
    { key: 'applied', label: '📝 Applied', colClass: 'kanban-col-applied' },
    { key: 'assessment', label: '💻 Assessment (OA)', colClass: 'kanban-col-assessment' },
    { key: 'interview', label: '🎤 Interview', colClass: 'kanban-col-interview' },
    { key: 'offer', label: '🎉 Offer Received', colClass: 'kanban-col-offer' },
    { key: 'rejected', label: '❌ Rejected', colClass: 'kanban-col-rejected' }
  ];

  container.innerHTML = stages.map(st => {
    const list = cachedApplications.filter(a => a.status === st.key);
    return `
      <div class="kanban-column ${st.colClass}">
        <div class="kanban-col-header">
          <span>${st.label}</span>
          <span class="kanban-count-pill">${list.length}</span>
        </div>
        <div class="kanban-cards-list">
          ${list.length ? list.map(renderKanbanCard).join('') : '<div class="kanban-empty">No applications</div>'}
        </div>
      </div>
    `;
  }).join('');
}

function renderKanbanCard(app) {
  const typeIcons = { internship: '🏢 Internship', full_time: '💼 Full-time', contract: '📝 Contract' };
  return `
    <div class="kanban-card">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
        <div>
          <div class="kanban-card-title">${escHtml(app.company)}</div>
          <div style="font-size:0.86rem;font-weight:600;color:var(--text-secondary);margin-top:2px;">${escHtml(app.role)}</div>
        </div>
        <span class="badge badge-secondary" style="font-size:0.7rem;white-space:nowrap;">${typeIcons[app.type] || app.type}</span>
      </div>

      <div class="kanban-card-sub">
        ${app.location ? `<span>📍 ${escHtml(app.location)}</span>` : ''}
        ${app.salary_or_stipend ? `<span>💰 ${escHtml(app.salary_or_stipend)}</span>` : ''}
      </div>

      ${app.next_round_date ? `
        <div style="background:#fef3c7;color:#92400e;padding:4px 8px;border-radius:6px;font-size:0.75rem;font-weight:650;display:flex;align-items:center;gap:4px;">
          <span>⏰ Next Round:</span> ${new Date(app.next_round_date).toLocaleDateString('en-IN', { day:'numeric', month:'short' })}
        </div>
      ` : ''}

      ${app.notes ? `
        <div style="font-size:0.78rem;color:var(--text-muted);background:var(--bg);padding:6px 8px;border-radius:6px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
          ${escHtml(app.notes)}
        </div>
      ` : ''}

      <div class="kanban-card-footer">
        <select class="stage-select-sm" onchange="quickMoveStage('${app.id}', this.value)" title="Move to stage">
          <option value="applied" ${app.status==='applied'?'selected':''}>📝 Applied</option>
          <option value="assessment" ${app.status==='assessment'?'selected':''}>💻 Assessment</option>
          <option value="interview" ${app.status==='interview'?'selected':''}>🎤 Interview</option>
          <option value="offer" ${app.status==='offer'?'selected':''}>🎉 Offer</option>
          <option value="rejected" ${app.status==='rejected'?'selected':''}>❌ Rejected</option>
        </select>
        <div style="display:flex;align-items:center;gap:6px;">
          ${app.job_url ? `<a href="${app.job_url}" target="_blank" class="btn btn-ghost btn-sm" style="padding:2px 6px;font-size:0.75rem;" title="View JD">🔗</a>` : ''}
          <button class="btn btn-ghost btn-sm" style="padding:2px 6px;font-size:0.75rem;" onclick="openTrackAppModal('${app.id}')" title="Edit">✏️</button>
          <button class="btn btn-ghost btn-sm" style="padding:2px 6px;font-size:0.75rem;color:var(--danger);" onclick="deleteTrackApp('${app.id}')" title="Delete">🗑️</button>
        </div>
      </div>
    </div>
  `;
}

function renderTrackerTable() {
  const container = document.getElementById('tracker-table-view');
  if (!container) return;

  if (!cachedApplications.length) {
    container.innerHTML = `
      <div class="empty-state" style="padding:40px 20px;">
        <div class="empty-icon">🎯</div>
        <h3>No applications tracked yet</h3>
        <p>Start tracking campus placements, off-campus drives, and internships!</p>
        <button class="btn btn-primary btn-sm" style="margin-top:12px;" onclick="openTrackAppModal()">+ Track First Application</button>
      </div>`;
    return;
  }

  container.innerHTML = `
    <table class="admin-table">
      <thead>
        <tr>
          <th>Company</th>
          <th>Role & Type</th>
          <th>Stage</th>
          <th>Location / Pay</th>
          <th>Dates</th>
          <th style="text-align:right;">Actions</th>
        </tr>
      </thead>
      <tbody>
        ${cachedApplications.map(a => `
          <tr>
            <td>
              <strong>${escHtml(a.company)}</strong>
              ${a.job_url ? `<a href="${a.job_url}" target="_blank" style="margin-left:6px;font-size:0.8rem;">🔗</a>` : ''}
            </td>
            <td>
              <div>${escHtml(a.role)}</div>
              <span style="font-size:0.75rem;color:var(--text-muted);text-transform:capitalize;">${a.type.replace('_',' ')}</span>
            </td>
            <td>
              <select class="stage-select-sm" onchange="quickMoveStage('${a.id}', this.value)">
                <option value="applied" ${a.status==='applied'?'selected':''}>📝 Applied</option>
                <option value="assessment" ${a.status==='assessment'?'selected':''}>💻 Assessment</option>
                <option value="interview" ${a.status==='interview'?'selected':''}>🎤 Interview</option>
                <option value="offer" ${a.status==='offer'?'selected':''}>🎉 Offer</option>
                <option value="rejected" ${a.status==='rejected'?'selected':''}>❌ Rejected</option>
              </select>
            </td>
            <td>
              <div>${escHtml(a.location || '—')}</div>
              <span style="font-size:0.8rem;color:var(--text-secondary);">${escHtml(a.salary_or_stipend || '')}</span>
            </td>
            <td>
              <div style="font-size:0.8rem;color:var(--text-muted);">Applied: ${a.applied_date || '—'}</div>
              ${a.next_round_date ? `<div style="font-size:0.8rem;color:#b45309;font-weight:600;">Next: ${a.next_round_date}</div>` : ''}
            </td>
            <td style="text-align:right;white-space:nowrap;">
              <button class="btn btn-ghost btn-sm" onclick="openTrackAppModal('${a.id}')">✏️ Edit</button>
              <button class="btn btn-ghost btn-sm" style="color:var(--danger);" onclick="deleteTrackApp('${a.id}')">🗑️</button>
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function openTrackAppModal(appId = null) {
  const modal = document.getElementById('modal-track-app');
  const title = document.getElementById('modal-track-title');

  if (appId) {
    const app = cachedApplications.find(a => a.id === appId);
    if (!app) return;
    title.textContent = '✏️ Edit Application';
    document.getElementById('track-id').value = app.id;
    document.getElementById('track-company').value = app.company || '';
    document.getElementById('track-role').value = app.role || '';
    document.getElementById('track-type').value = app.type || 'internship';
    document.getElementById('track-status').value = app.status || 'applied';
    document.getElementById('track-location').value = app.location || '';
    document.getElementById('track-salary').value = app.salary_or_stipend || '';
    document.getElementById('track-applied-date').value = app.applied_date || '';
    document.getElementById('track-next-date').value = app.next_round_date || '';
    document.getElementById('track-url').value = app.job_url || '';
    document.getElementById('track-notes').value = app.notes || '';
  } else {
    title.textContent = '🎯 Track New Application';
    document.getElementById('track-id').value = '';
    document.getElementById('track-company').value = '';
    document.getElementById('track-role').value = '';
    document.getElementById('track-type').value = 'internship';
    document.getElementById('track-status').value = 'applied';
    document.getElementById('track-location').value = '';
    document.getElementById('track-salary').value = '';
    document.getElementById('track-applied-date').value = new Date().toISOString().split('T')[0];
    document.getElementById('track-next-date').value = '';
    document.getElementById('track-url').value = '';
    document.getElementById('track-notes').value = '';
  }

  openModal('modal-track-app');
}

async function saveTrackApp() {
  const id = document.getElementById('track-id').value;
  const payload = {
    company: document.getElementById('track-company').value.trim(),
    role: document.getElementById('track-role').value.trim(),
    type: document.getElementById('track-type').value,
    status: document.getElementById('track-status').value,
    location: document.getElementById('track-location').value.trim(),
    salary_or_stipend: document.getElementById('track-salary').value.trim(),
    applied_date: document.getElementById('track-applied-date').value,
    next_round_date: document.getElementById('track-next-date').value,
    job_url: document.getElementById('track-url').value.trim(),
    notes: document.getElementById('track-notes').value.trim()
  };

  if (!payload.company || !payload.role) {
    return toast('Company and Role are required', 'error');
  }

  try {
    if (id) {
      await apiFetch(`/tracker/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      toast('Application updated!', 'success');
    } else {
      await apiFetch('/tracker', { method: 'POST', body: JSON.stringify(payload) });
      toast('Application tracked!', 'success');
    }
    closeModal('modal-track-app');
    loadTracker();
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function quickMoveStage(appId, newStage) {
  try {
    await apiFetch(`/tracker/${appId}/stage`, { method: 'PUT', body: JSON.stringify({ status: newStage }) });
    toast(`Moved to ${newStage.toUpperCase()}!`, 'success');
    loadTracker();
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function deleteTrackApp(appId) {
  if (!confirm('Remove this application from tracker?')) return;
  try {
    await apiFetch(`/tracker/${appId}`, { method: 'DELETE' });
    toast('Application removed', 'info');
    loadTracker();
  } catch (e) {
    toast(e.message, 'error');
  }
}

// ══════════════════════════════════════════
//  MESSAGES
// ══════════════════════════════════════════
let activeChatUserId = null;
let chatPollInterval = null;
let activeChatUserInfo = null;

async function loadInbox() {
  const inbox = document.getElementById('inbox-list');
  if (!inbox) return;
  inbox.innerHTML = '<div class="loading-overlay"><div class="spinner"></div></div>';
  try {
    const convs = await apiFetch('/messages');

    // Update global messages badge in sidebar
    const totalUnread = convs.reduce((acc, c) => acc + (c.unread_count || 0), 0);
    const navBadge = document.getElementById('nav-messages-badge');
    if (navBadge) {
      if (totalUnread > 0) {
        navBadge.textContent = totalUnread > 99 ? '99+' : totalUnread;
        navBadge.style.display = 'inline-block';
      } else {
        navBadge.style.display = 'none';
      }
    }

    if (!convs.length) {
      inbox.innerHTML = `<div style="padding:28px 16px;color:var(--text-muted);font-size:0.88rem;text-align:center;">
        <div style="font-size:2rem;margin-bottom:6px;">💬</div>
        No conversations yet.<br/>Message someone from the directory!
      </div>`;
      return;
    }

    inbox.innerHTML = convs.map(c => `
      <div class="conv-item ${c.other_user === activeChatUserId ? 'active' : ''}" onclick="openChat('${c.other_user}', '${escHtml(c.other_name)}', '${c.other_role || ''}', '${c.last_seen || ''}')">
        <div class="avatar avatar-md" style="background:${stringToColor(c.other_name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;flex-shrink:0;">
          ${(c.other_name||'?')[0].toUpperCase()}
        </div>
        <div class="conv-info">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <div class="conv-name" style="display:flex;align-items:center;gap:5px;">
              <span class="online-indicator ${isOnline(c.last_seen) ? 'online' : 'offline'}" title="${isOnline(c.last_seen) ? 'Online' : 'Offline'}"></span>
              ${escHtml(c.other_name)}
            </div>
            <span style="font-size:0.7rem;color:var(--text-muted);">${timeAgo(c.created_at)}</span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:2px;">
            <div class="conv-preview">${escHtml(c.last_message || 'No messages yet')}</div>
            ${c.unread_count > 0 ? `<span class="badge badge-primary" style="font-size:0.7rem;padding:2px 7px;">${c.unread_count}</span>` : ''}
          </div>
        </div>
      </div>`).join('');
  } catch (e) {
    inbox.innerHTML = `<div style="padding:16px;color:var(--danger);">${e.message}</div>`;
  }
}

async function startChat(userId, userName) {
  showPage('page-messages');
  setTimeout(() => openChat(userId, userName), 150);
}

function closeMobileChat() {
  const main = document.getElementById('chat-main');
  if (main) main.classList.remove('mobile-active');
  activeChatUserId = null;
  clearInterval(chatPollInterval);
  loadInbox();
}

async function openChat(userId, userName, otherRole = '', lastSeen = '') {
  activeChatUserId = userId;
  activeChatUserInfo = { id: userId, name: userName, role: otherRole, last_seen: lastSeen };
  clearInterval(chatPollInterval);

  const main = document.getElementById('chat-main');
  if (!main) return;

  // Show pane on mobile
  main.classList.add('mobile-active');

  main.innerHTML = `
    <div style="padding:12px 18px;border-bottom:1px solid var(--border);background:var(--white);display:flex;align-items:center;justify-content:space-between;">
      <div style="display:flex;align-items:center;gap:12px;">
        <button class="chat-back-btn" onclick="closeMobileChat()">←</button>
        <div class="avatar avatar-sm" style="background:${stringToColor(userName)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;">
          ${(userName||'?')[0].toUpperCase()}
        </div>
        <div>
          <div style="font-weight:700;font-size:0.95rem;display:flex;align-items:center;gap:6px;">
            ${escHtml(userName)}
            ${otherRole ? roleBadge(otherRole) : ''}
          </div>
          <div id="chat-status-line" style="font-size:0.75rem;color:var(--text-muted);display:flex;align-items:center;gap:4px;">
            <span class="online-indicator ${isOnline(lastSeen) ? 'online' : 'offline'}"></span>
            <span>${formatLastSeen(lastSeen)}</span>
          </div>
        </div>
      </div>
      <div>
        <button class="btn btn-ghost btn-sm" onclick="viewUser('${userId}')" title="View Profile">👤 Profile</button>
      </div>
    </div>
    <div class="chat-messages" id="chat-messages">
      <div class="loading-overlay"><div class="spinner"></div></div>
    </div>
    <div class="chat-input-area">
      <input class="form-input" id="msg-input" placeholder="Write a message..." autocomplete="off" onkeydown="if(event.key==='Enter')sendMessage()" />
      <button class="btn btn-primary" onclick="sendMessage()">Send</button>
    </div>`;

  await loadMessages();
  chatPollInterval = setInterval(loadMessages, 4000);
  loadInbox();

  // Focus message input
  setTimeout(() => {
    document.getElementById('msg-input')?.focus();
  }, 100);
}

async function loadMessages() {
  if (!activeChatUserId) return;
  const box = document.getElementById('chat-messages');
  if (!box) return;
  const me = getUser();
  try {
    const data = await apiFetch(`/messages/${activeChatUserId}`);
    const msgs = data.messages || [];
    const otherUser = data.user;

    // Update status in header if user info available
    if (otherUser) {
      activeChatUserInfo = otherUser;
      const statusLine = document.getElementById('chat-status-line');
      if (statusLine) {
        statusLine.innerHTML = `
          <span class="online-indicator ${isOnline(otherUser.last_seen) ? 'online' : 'offline'}"></span>
          <span>${formatLastSeen(otherUser.last_seen)}</span>
        `;
      }
    }

    if (!msgs.length) {
      box.innerHTML = `
        <div class="empty-state" style="margin:auto;padding:32px 16px;">
          <div class="empty-icon" style="font-size:2.4rem;">👋</div>
          <h4>Say hello to ${escHtml(activeChatUserInfo?.name || 'them')}!</h4>
          <p style="font-size:0.85rem;">Start the conversation by asking about their projects, career, or college experience.</p>
        </div>`;
      return;
    }

    box.innerHTML = msgs.map(m => `
      <div>
        <div class="message-bubble ${m.sender_id === me?.id ? 'sent' : 'received'}">${escHtml(m.content)}</div>
        <div class="message-time" style="${m.sender_id === me?.id ? 'text-align:right;' : ''}">${timeAgo(m.created_at)}</div>
      </div>`).join('');
    box.scrollTop = box.scrollHeight;
  } catch (e) {
    // silent
  }
}

async function sendMessage() {
  const input = document.getElementById('msg-input');
  if (!input) return;
  const content = input.value.trim();
  if (!content || !activeChatUserId) return;
  input.value = '';
  try {
    await apiFetch(`/messages/${activeChatUserId}`, { method: 'POST', body: JSON.stringify({ content }) });
    loadMessages();
    loadInbox();
  } catch (e) {
    toast(e.message, 'error');
  }
}

// ══════════════════════════════════════════
//  PROFILE
// ══════════════════════════════════════════
let currentProfileTab = 'overview';
let cachedMyProfile = null;

async function loadMyProfile() {
  const content = document.getElementById('profile-content');
  content.innerHTML = '<div class="loading-overlay"><div class="spinner"></div></div>';
  try {
    const u = await apiFetch('/users/me');
    cachedMyProfile = u;
    localStorage.setItem('cc_user', JSON.stringify({
      id: u.id,
      name: u.name,
      role: u.role,
      avatar_url: u.avatar_url,
      theme_preference: u.theme_preference
    }));
    populateSidebar(u);
    const initials = (u.name||'U').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();

    const avatarHtml = u.avatar_url
      ? `<img src="${escHtml(u.avatar_url)}" alt="${escHtml(u.name)}" style="width:84px;height:84px;border-radius:50%;object-fit:cover;border:4px solid var(--card);margin-bottom:12px;box-shadow:var(--shadow-sm);" onerror="this.outerHTML='<div class=\\'avatar avatar-xl\\' style=\\'background:${stringToColor(u.name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;border:4px solid white;margin-bottom:12px;\\'>${initials}</div>'">`
      : `<div class="avatar avatar-xl" style="background:${stringToColor(u.name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;border:4px solid white;margin-bottom:12px;">${initials}</div>`;

    content.innerHTML = `
      <div class="profile-card">
        <div class="profile-cover"></div>
        <div class="profile-info">
          ${avatarHtml}
          <h2>${escHtml(u.name)}</h2>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0;">${roleBadge(u.role)} <span style="color:var(--text-muted);font-size:0.88rem;">Batch ${u.batch_year} · ${escHtml(u.branch)}</span></div>
          ${u.current_company ? `<div style="font-size:0.95rem;margin-top:4px;">🏢 ${escHtml(u.current_company)}${u.current_role ? ' · ' + escHtml(u.current_role) : ''}</div>` : ''}
          ${u.bio ? `<p style="color:var(--text-secondary);margin-top:10px;">${escHtml(u.bio)}</p>` : '<p style="color:var(--text-muted);margin-top:10px;">No bio yet. Click Edit Profile to add one.</p>'}
          <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap;align-items:center;">
            <span class="network-stat-pill" onclick="switchProfileTab('connections')">
              👥 ${u.connections_count || 0} Connections
            </span>
            <span class="network-stat-pill" onclick="switchProfileTab('requests')">
              📬 ${u.pending_requests_count || 0} Requests ${u.pending_requests_count > 0 ? '🔴' : ''}
            </span>
            ${u.linkedin_url ? `<a href="${u.linkedin_url}" target="_blank" class="btn btn-sm btn-secondary">LinkedIn</a>` : ''}
            ${u.github_url ? `<a href="${u.github_url}" target="_blank" class="btn btn-sm btn-secondary">GitHub</a>` : ''}
            ${u.open_to_mentor ? '<span class="badge badge-success">✅ Open to Mentor</span>' : ''}
          </div>
        </div>
      </div>

      <!-- Profile Section Tabs -->
      <div style="display:flex;gap:8px;margin-bottom:16px;border-bottom:1px solid var(--border);padding-bottom:12px;">
        <button class="btn ${currentProfileTab === 'overview' ? 'btn-primary' : 'btn-secondary'} btn-sm" id="btn-tab-overview" onclick="switchProfileTab('overview')">
          👤 Overview
        </button>
        <button class="btn ${currentProfileTab === 'connections' ? 'btn-primary' : 'btn-secondary'} btn-sm" id="btn-tab-connections" onclick="switchProfileTab('connections')">
          👥 My Connections (${u.connections_count || 0})
        </button>
        <button class="btn ${currentProfileTab === 'requests' ? 'btn-primary' : 'btn-secondary'} btn-sm" id="btn-tab-requests" onclick="switchProfileTab('requests')">
          📬 Requests ${u.pending_requests_count > 0 ? `<span class="badge badge-primary" style="font-size:0.7rem;padding:1px 6px;">${u.pending_requests_count}</span>` : ''}
        </button>
      </div>

      <div id="profile-tab-content"></div>`;

    // Render active tab content
    renderProfileTab();

    // Pre-fill edit form
    const prevEl = document.getElementById('edit-avatar-preview');
    if (prevEl) {
      prevEl.innerHTML = '';
      prevEl.appendChild(avatarEl(u, 'lg'));
    }
    const fileInp = document.getElementById('edit-avatar-file');
    if (fileInp) fileInp.value = '';

    document.getElementById('edit-bio').value = u.bio || '';
    document.getElementById('edit-company').value = u.current_company || '';
    document.getElementById('edit-role').value = u.current_role || '';
    document.getElementById('edit-linkedin').value = u.linkedin_url || '';
    document.getElementById('edit-github').value = u.github_url || '';
    document.getElementById('edit-skills').value = (u.skills || []).join(', ');
    document.getElementById('edit-mentor-areas').value = (u.mentorship_areas || []).join(', ');
    document.getElementById('edit-looking').value = (u.looking_for || []).join(', ');
    document.getElementById('edit-open-mentor').checked = u.open_to_mentor;
    document.getElementById('edit-open-msg').checked = u.open_to_messages;
    const themeSel = document.getElementById('edit-theme-preference');
    if (themeSel) themeSel.value = u.theme_preference || 'system';
  } catch (e) {
    content.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><h3>${e.message}</h3></div>`;
  }
}

function switchProfileTab(tabName) {
  currentProfileTab = tabName;
  ['overview', 'connections', 'requests'].forEach(t => {
    const btn = document.getElementById(`btn-tab-${t}`);
    if (btn) {
      if (t === tabName) {
        btn.className = 'btn btn-primary btn-sm';
      } else {
        btn.className = 'btn btn-secondary btn-sm';
      }
    }
  });
  renderProfileTab();
}

function renderProfileTab() {
  const container = document.getElementById('profile-tab-content');
  if (!container || !cachedMyProfile) return;
  const u = cachedMyProfile;

  if (currentProfileTab === 'overview') {
    container.innerHTML = `
      ${u.skills?.length ? `<div class="card" style="margin-bottom:12px;"><h4 style="margin-bottom:10px;">Skills</h4>${u.skills.map(s=>`<span class="tag">${escHtml(s)}</span>`).join('')}</div>` : ''}
      ${u.mentorship_areas?.length ? `<div class="card" style="margin-bottom:12px;"><h4 style="margin-bottom:10px;">I can help with</h4>${u.mentorship_areas.map(s=>`<span class="tag">${escHtml(s)}</span>`).join('')}</div>` : ''}
      ${u.looking_for?.length ? `<div class="card" style="margin-bottom:12px;"><h4 style="margin-bottom:10px;">I'm looking for</h4>${u.looking_for.map(s=>`<span class="tag">${escHtml(s)}</span>`).join('')}</div>` : ''}
      <div class="card">
        <div style="display:flex;gap:10px;">
          <span style="font-size:0.85rem;color:var(--text-muted);">Member since ${new Date(u.created_at).toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</span>
        </div>
      </div>`;
  } else if (currentProfileTab === 'connections') {
    loadMyConnections();
  } else if (currentProfileTab === 'requests') {
    loadIncomingRequests();
  }
}

async function loadMyConnections() {
  const container = document.getElementById('profile-tab-content');
  if (!container) return;
  container.innerHTML = '<div class="loading-overlay"><div class="spinner"></div></div>';
  try {
    const list = await apiFetch('/connections/mine');
    if (!list.length) {
      container.innerHTML = `
        <div class="empty-state" style="padding:40px 20px;">
          <div class="empty-icon">👥</div>
          <h3>No connections yet</h3>
          <p>Browse the directory to connect with alumni, batchmates, and seniors!</p>
          <button class="btn btn-primary btn-sm" style="margin-top:12px;" onclick="showPage('page-directory')">Explore Directory →</button>
        </div>`;
      return;
    }

    container.innerHTML = list.map(c => {
      const initials = (c.name||'U').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();
      return `
        <div class="connection-item-card">
          <div style="display:flex;align-items:center;gap:12px;cursor:pointer;" onclick="viewUser('${c.id}')">
            <div class="avatar avatar-md" style="background:${stringToColor(c.name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;">${initials}</div>
            <div>
              <div style="font-weight:700;display:flex;align-items:center;gap:6px;">
                ${escHtml(c.name)}
                ${roleBadge(c.role)}
              </div>
              <div style="font-size:0.82rem;color:var(--text-muted);">Batch ${c.batch_year} · ${escHtml(c.branch)}</div>
              ${c.current_company ? `<div style="font-size:0.82rem;color:var(--text-secondary);margin-top:2px;">🏢 ${escHtml(c.current_company)}${c.current_role ? ' · ' + escHtml(c.current_role) : ''}</div>` : ''}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button class="btn btn-primary btn-sm" onclick="startChat('${c.id}', '${escHtml(c.name)}')">💬 Chat</button>
            <button class="btn btn-ghost btn-sm" style="color:var(--danger);" onclick="removeConnection('${c.id}', '${escHtml(c.name)}')">✕ Disconnect</button>
          </div>
        </div>`;
    }).join('');
  } catch (e) {
    container.innerHTML = `<div class="empty-state" style="color:var(--danger);">${e.message}</div>`;
  }
}

async function loadIncomingRequests() {
  const container = document.getElementById('profile-tab-content');
  if (!container) return;
  container.innerHTML = '<div class="loading-overlay"><div class="spinner"></div></div>';
  try {
    const list = await apiFetch('/connections/incoming');
    if (!list.length) {
      container.innerHTML = `
        <div class="empty-state" style="padding:40px 20px;">
          <div class="empty-icon">📬</div>
          <h3>No pending requests</h3>
          <p>When students or alumni send you connection requests, they'll appear here.</p>
        </div>`;
      return;
    }

    container.innerHTML = list.map(r => {
      const initials = (r.name||'U').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();
      return `
        <div class="connection-item-card">
          <div style="display:flex;align-items:center;gap:12px;cursor:pointer;" onclick="viewUser('${r.user_id}')">
            <div class="avatar avatar-md" style="background:${stringToColor(r.name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;">${initials}</div>
            <div>
              <div style="font-weight:700;display:flex;align-items:center;gap:6px;">
                ${escHtml(r.name)}
                ${roleBadge(r.role)}
              </div>
              <div style="font-size:0.82rem;color:var(--text-muted);">Batch ${r.batch_year} · ${escHtml(r.branch)} · Sent ${timeAgo(r.created_at)}</div>
              ${r.current_company ? `<div style="font-size:0.82rem;color:var(--text-secondary);margin-top:2px;">🏢 ${escHtml(r.current_company)}${r.current_role ? ' · ' + escHtml(r.current_role) : ''}</div>` : ''}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button class="btn btn-success btn-sm" onclick="acceptIncomingRequest('${r.connection_id}', '${escHtml(r.name)}')">✓ Accept</button>
            <button class="btn btn-secondary btn-sm" onclick="rejectIncomingRequest('${r.connection_id}', '${escHtml(r.name)}')">✕ Decline</button>
          </div>
        </div>`;
    }).join('');
  } catch (e) {
    container.innerHTML = `<div class="empty-state" style="color:var(--danger);">${e.message}</div>`;
  }
}

async function acceptIncomingRequest(connId, name) {
  try {
    await apiFetch(`/connections/${connId}/accept`, { method: 'PUT' });
    toast(`Connected with ${name}! 🎉`, 'success');
    loadMyProfile();
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function rejectIncomingRequest(connId, name) {
  try {
    await apiFetch(`/connections/${connId}/reject`, { method: 'PUT' });
    toast(`Declined request from ${name}`, 'info');
    loadMyProfile();
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function removeConnection(userId, name) {
  if (!confirm(`Are you sure you want to disconnect from ${name}?`)) return;
  try {
    await apiFetch(`/connections/${userId}`, { method: 'DELETE' });
    toast(`Disconnected from ${name}`, 'info');
    loadMyProfile();
  } catch (e) {
    toast(e.message, 'error');
  }
}


function handleAvatarFileSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    toast('Image file too large (max 2MB)', 'error');
    input.value = '';
    return;
  }
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowed.includes(file.type)) {
    toast('Only JPG, PNG, WebP or GIF images are allowed', 'error');
    input.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    const prev = document.getElementById('edit-avatar-preview');
    if (prev) {
      prev.innerHTML = `<img src="${e.target.result}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" />`;
    }
  };
  reader.readAsDataURL(file);
}

async function saveProfile() {
  const toArr = str => str.split(',').map(s => s.trim()).filter(Boolean);
  const avatarFile = document.getElementById('edit-avatar-file')?.files[0];

  try {
    // 1. Upload photo if selected
    if (avatarFile) {
      const formData = new FormData();
      formData.append('avatar', avatarFile);
      const token = getToken();
      const res = await fetch(API + '/users/avatar', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to upload photo');
      // Update local storage user with new avatar
      const user = getUser() || {};
      user.avatar_url = data.avatar_url;
      localStorage.setItem('cc_user', JSON.stringify(user));
      populateSidebar(user);
    }

    // 2. Save text profile
    const payload = {
      bio: document.getElementById('edit-bio').value.trim(),
      current_company: document.getElementById('edit-company').value.trim(),
      current_role: document.getElementById('edit-role').value.trim(),
      linkedin_url: document.getElementById('edit-linkedin').value.trim(),
      github_url: document.getElementById('edit-github').value.trim(),
      skills: toArr(document.getElementById('edit-skills').value),
      mentorship_areas: toArr(document.getElementById('edit-mentor-areas').value),
      looking_for: toArr(document.getElementById('edit-looking').value),
      open_to_mentor: document.getElementById('edit-open-mentor').checked,
      open_to_messages: document.getElementById('edit-open-msg').checked
    };

    await apiFetch('/users/me', { method: 'PUT', body: JSON.stringify(payload) });
    const themePref = document.getElementById('edit-theme-preference')?.value || 'system';
    applyTheme(themePref, true);
    closeModal('modal-edit-profile');
    toast('Profile updated successfully!', 'success');
    loadMyProfile();
  } catch (e) { toast(e.message, 'error'); }
}

// ── Utility: escape HTML to prevent XSS ──
function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ══════════════════════════════════════════
//  GROUPS & COMMUNITIES
// ══════════════════════════════════════════
let activeGroupFilter = null;
let cachedGroups = [];
let activeGroup = null;
let activeGroupTab = 'discussions';
let groupSearchTimeout = null;

async function loadGroups(category = null) {
  const container = document.getElementById('groups-list');
  if (!container) return;
  container.innerHTML = '<div class="loading-overlay" style="min-height:260px;"><div class="spinner"></div></div>';

  try {
    let url = '/groups';
    const params = [];
    if (category && category !== 'my') {
      params.push(`category=${category}`);
    } else if (category === 'my') {
      params.push('my=true');
    }

    const searchInput = document.getElementById('groups-search-input');
    if (searchInput && searchInput.value.trim()) {
      params.push(`search=${encodeURIComponent(searchInput.value.trim())}`);
    }

    if (params.length) url += `?${params.join('&')}`;

    const list = await apiFetch(url);
    cachedGroups = Array.isArray(list) ? list : [];
    renderGroupsGrid();
  } catch (e) {
    if (container) {
      container.innerHTML = `<div class="empty-state" style="color:var(--danger);padding:40px;"><div class="empty-icon">⚠️</div><h3>Failed to load groups</h3><p>${escHtml(e.message)}</p></div>`;
    }
  }
}

function filterGroups(category) {
  activeGroupFilter = category;
  ['all', 'branch', 'batch', 'placement', 'interest', 'my'].forEach(cat => {
    const btn = document.getElementById(`gfilter-${cat}`);
    if (btn) {
      if ((cat === 'all' && !category) || cat === category) {
        btn.className = 'btn btn-sm btn-primary';
      } else {
        btn.className = 'btn btn-sm btn-secondary';
      }
    }
  });
  loadGroups(category);
}

function debounceGroupsSearch() {
  clearTimeout(groupSearchTimeout);
  groupSearchTimeout = setTimeout(() => {
    loadGroups(activeGroupFilter);
  }, 300);
}

function renderGroupsGrid() {
  const container = document.getElementById('groups-list');
  if (!container) return;

  if (!cachedGroups.length) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1; padding: 48px 20px;">
        <div class="empty-icon">🏛️</div>
        <h3>No groups found</h3>
        <p>No community matched your filters. Be the first to start a group or explore other categories!</p>
        <button class="btn btn-primary btn-sm" style="margin-top:14px;" onclick="openModal('modal-create-group')">+ Create New Group</button>
      </div>`;
    return;
  }

  const categoryLabels = {
    branch: '💻 Branch',
    batch: '🎓 Batch',
    placement: '🎯 Placement',
    interest: '🌐 Interest'
  };

  container.innerHTML = cachedGroups.map(g => {
    const catClass = `group-cat-${g.category || 'interest'}`;
    const catLabel = categoryLabels[g.category] || g.category;
    return `
      <div class="group-card">
        <div class="group-card-banner" style="background:${g.cover_gradient || 'linear-gradient(135deg, #4f46e5, #06b6d4)'};">
          <div class="group-card-icon-wrap">${g.icon || '👥'}</div>
        </div>
        <div class="group-card-body">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span class="group-category-pill ${catClass}">${catLabel}</span>
            ${g.is_member ? '<span class="badge badge-success" style="font-size:0.7rem;">✓ Member</span>' : ''}
          </div>
          <div class="group-card-title">${escHtml(g.name)}</div>
          <div class="group-card-desc">${escHtml(g.description)}</div>
          <div class="group-card-footer">
            <div class="group-stats-meta">
              <span>👥 ${g.members_count || 0}</span>
              <span>💬 ${g.posts_count || 0}</span>
            </div>
            <div style="display:flex;gap:6px;">
              ${g.is_member
                ? `<button class="btn btn-primary btn-sm" onclick="viewGroup('${g.id}')">Open Hub →</button>`
                : `<button class="btn btn-secondary btn-sm" onclick="quickJoinGroup('${g.id}', event)">Join</button>
                   <button class="btn btn-ghost btn-sm" onclick="viewGroup('${g.id}')">View</button>`
              }
            </div>
          </div>
        </div>
      </div>`;
  }).join('');
}

async function quickJoinGroup(groupId, event) {
  if (event) event.stopPropagation();
  try {
    await apiFetch(`/groups/${groupId}/join`, { method: 'POST' });
    toast('Joined community! 🎉', 'success');
    loadGroups(activeGroupFilter);
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function viewGroup(groupId) {
  const browseView = document.getElementById('groups-browse-view');
  const detailView = document.getElementById('groups-detail-view');
  const content = document.getElementById('group-detail-content');

  if (browseView) browseView.style.display = 'none';
  if (detailView) detailView.style.display = 'block';
  if (content) content.innerHTML = '<div class="loading-overlay" style="min-height:300px;"><div class="spinner"></div></div>';

  try {
    activeGroup = await apiFetch(`/groups/${groupId}`);
    activeGroupTab = 'discussions';
    renderGroupDetail();
  } catch (e) {
    if (content) {
      content.innerHTML = `<div class="empty-state" style="color:var(--danger);padding:40px;"><div class="empty-icon">⚠️</div><h3>Failed to load group</h3><p>${escHtml(e.message)}</p></div>`;
    }
  }
}

function closeGroupDetail() {
  const browseView = document.getElementById('groups-browse-view');
  const detailView = document.getElementById('groups-detail-view');
  if (detailView) detailView.style.display = 'none';
  if (browseView) browseView.style.display = 'block';
  activeGroup = null;
  loadGroups(activeGroupFilter);
}

function renderGroupDetail() {
  const content = document.getElementById('group-detail-content');
  if (!content || !activeGroup) return;

  const g = activeGroup;
  const categoryLabels = {
    branch: '💻 Branch Community',
    batch: '🎓 Batch Network',
    placement: '🎯 Placement & Career Prep',
    interest: '🌐 Special Interest & Club'
  };

  content.innerHTML = `
    <!-- Hero Banner -->
    <div class="group-detail-hero">
      <div class="group-hero-banner" style="background:${g.cover_gradient || 'linear-gradient(135deg, #4f46e5, #06b6d4)'};"></div>
      <div class="group-hero-content">
        <div class="group-hero-header-row">
          <div class="group-hero-icon">${g.icon || '👥'}</div>
          <div>
            ${g.is_member
              ? `<button class="btn btn-secondary btn-sm" onclick="toggleGroupMembership('${g.id}')">✓ Joined (Leave)</button>`
              : `<button class="btn btn-primary btn-sm" onclick="toggleGroupMembership('${g.id}')">+ Join Community</button>`
            }
          </div>
        </div>
        <div style="margin-bottom:6px;">
          <span class="group-category-pill group-cat-${g.category || 'interest'}">${categoryLabels[g.category] || g.category}</span>
        </div>
        <h1 class="group-hero-title">${escHtml(g.name)}</h1>
        <p class="group-hero-desc">${escHtml(g.description)}</p>
        <div class="group-hero-stats">
          <span class="group-meta-chip">👥 <strong id="hero-members-count">${g.members_count || 0}</strong> Members</span>
          <span class="group-meta-chip">💬 <strong id="hero-posts-count">${g.posts_count || 0}</strong> Discussions</span>
          ${g.my_role ? `<span class="group-meta-chip" style="background:#e0e7ff;color:#4338ca;">Your role: ${g.my_role}</span>` : ''}
        </div>
      </div>

      <!-- Tabs Navigation -->
      <div style="display:flex;gap:4px;border-top:1px solid var(--border);padding:0 24px;">
        <button class="group-tab-btn ${activeGroupTab === 'discussions' ? 'active' : ''}" id="gtab-btn-discussions" onclick="switchGroupTab('discussions')">
          💬 Discussions (${g.posts_count || 0})
        </button>
        <button class="group-tab-btn ${activeGroupTab === 'members' ? 'active' : ''}" id="gtab-btn-members" onclick="switchGroupTab('members')">
          👥 Members (${g.members_count || 0})
        </button>
      </div>
    </div>

    <!-- Active Tab Content Container -->
    <div id="group-tab-body"></div>
  `;

  renderGroupActiveTab();
}

async function toggleGroupMembership(groupId) {
  if (!activeGroup) return;
  const isLeaving = activeGroup.is_member;
  const endpoint = isLeaving ? `/groups/${groupId}/leave` : `/groups/${groupId}/join`;

  try {
    const res = await apiFetch(endpoint, { method: 'POST' });
    activeGroup.is_member = res.joined;
    activeGroup.members_count = res.members_count;
    toast(isLeaving ? 'Left group' : 'Joined community! 🎉', 'info');
    renderGroupDetail();
  } catch (e) {
    toast(e.message, 'error');
  }
}

function switchGroupTab(tab) {
  activeGroupTab = tab;
  ['discussions', 'members'].forEach(t => {
    const btn = document.getElementById(`gtab-btn-${t}`);
    if (btn) {
      if (t === tab) btn.classList.add('active');
      else btn.classList.remove('active');
    }
  });
  renderGroupActiveTab();
}

function renderGroupActiveTab() {
  if (!activeGroup) return;
  if (activeGroupTab === 'discussions') {
    loadGroupDiscussions(activeGroup.id);
  } else {
    loadGroupMembers(activeGroup.id);
  }
}

async function loadGroupDiscussions(groupId) {
  const container = document.getElementById('group-tab-body');
  if (!container) return;

  container.innerHTML = `
    <!-- Inline Post Composer -->
    <div class="group-post-box">
      <div style="font-weight:700;font-size:0.95rem;margin-bottom:12px;display:flex;align-items:center;gap:8px;">
        <span>✍️</span> Start a Discussion in ${escHtml(activeGroup?.name || 'this group')}
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        <input class="form-input" id="gpost-title" placeholder="Discussion title / question / topic..." maxlength="200" />
        <textarea class="form-textarea" id="gpost-content" rows="3" placeholder="Share code snippets, interview question details, campus drive updates, or project doubts..."></textarea>
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
          <select class="form-select" id="gpost-type" style="width:auto;font-size:0.85rem;">
            <option value="general">💬 General Discussion</option>
            <option value="ask">❓ Ask a Question</option>
            <option value="experience">🌟 Interview / Drive Experience</option>
            <option value="resource">📚 Notes & Resource</option>
            <option value="job">💼 Off-Campus Drive / Opening</option>
            <option value="internship">🏢 Internship Opening</option>
          </select>
          <button class="btn btn-primary btn-sm" onclick="submitGroupPost('${groupId}')">Publish Discussion →</button>
        </div>
      </div>
    </div>

    <!-- Feed Container -->
    <div id="group-feed-list"><div class="loading-overlay" style="min-height:160px;"><div class="spinner"></div></div></div>
  `;

  try {
    const posts = await apiFetch(`/groups/${groupId}/posts`);
    const feedList = document.getElementById('group-feed-list');
    if (!feedList) return;

    if (!posts.length) {
      feedList.innerHTML = `
        <div class="empty-state" style="padding:40px 20px;">
          <div class="empty-icon">💬</div>
          <h3>No discussions yet</h3>
          <p>Be the first to ask a question, share an experience, or post resources in this community!</p>
        </div>`;
      return;
    }

    feedList.innerHTML = posts.map(renderPostCard).join('');
  } catch (e) {
    const feedList = document.getElementById('group-feed-list');
    if (feedList) {
      feedList.innerHTML = `<div class="empty-state" style="color:var(--danger);">${escHtml(e.message)}</div>`;
    }
  }
}

async function submitGroupPost(groupId) {
  const title = document.getElementById('gpost-title')?.value.trim();
  const content = document.getElementById('gpost-content')?.value.trim();
  const type = document.getElementById('gpost-type')?.value || 'general';

  if (!title || !content) {
    return toast('Title and content are required', 'error');
  }

  try {
    await apiFetch(`/groups/${groupId}/posts`, {
      method: 'POST',
      body: JSON.stringify({ title, content, type })
    });
    toast('Discussion published! 🚀', 'success');
    if (activeGroup) {
      activeGroup.posts_count = (activeGroup.posts_count || 0) + 1;
      const elCount = document.getElementById('hero-posts-count');
      if (elCount) elCount.textContent = activeGroup.posts_count;
    }
    loadGroupDiscussions(groupId);
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function loadGroupMembers(groupId) {
  const container = document.getElementById('group-tab-body');
  if (!container) return;
  container.innerHTML = '<div class="loading-overlay" style="min-height:200px;"><div class="spinner"></div></div>';

  try {
    const members = await apiFetch(`/groups/${groupId}/members`);
    if (!members.length) {
      container.innerHTML = `
        <div class="empty-state" style="padding:40px 20px;">
          <div class="empty-icon">👥</div>
          <h3>No members found</h3>
        </div>`;
      return;
    }

    container.innerHTML = `
      <div class="group-members-grid">
        ${members.map(m => {
          const initials = (m.name || 'U').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
          const roleLabel = { pre_final:'Pre-Final', final:'Final Year', recent_grad:'Recent Grad', alumni:'Alumni', admin:'Admin' }[m.role] || m.role;

          let connBtn = '';
          if (m.connection_status === 'self') {
            connBtn = '<span style="font-size:0.75rem;color:var(--text-muted);font-weight:600;">(You)</span>';
          } else if (m.connection_status === 'connected') {
            connBtn = `<button class="btn btn-primary btn-xs" onclick="startChat('${m.id}', '${escHtml(m.name)}')">💬 Chat</button>`;
          } else if (m.connection_status === 'pending_sent') {
            connBtn = '<span style="font-size:0.75rem;color:var(--text-muted);">⏳ Requested</span>';
          } else if (m.connection_status === 'pending_received') {
            connBtn = `<button class="btn btn-success btn-xs" onclick="showPage('page-profile'); switchProfileTab('requests');">Accept</button>`;
          } else {
            connBtn = `<button class="btn btn-secondary btn-xs" onclick="sendConnectFromGroup('${m.id}', this)">➕ Connect</button>`;
          }

          return `
            <div class="group-member-card">
              <div style="display:flex;align-items:center;gap:12px;min-width:0;cursor:pointer;" onclick="viewUser('${m.id}')">
                <div class="avatar avatar-md" style="background:${stringToColor(m.name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;flex-shrink:0;">
                  ${initials}
                </div>
                <div style="min-width:0;">
                  <div style="font-weight:700;font-size:0.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:4px;">
                    ${escHtml(m.name)}
                    ${m.member_role === 'admin' ? '<span class="badge" style="background:#fef3c7;color:#92400e;font-size:0.65rem;padding:1px 5px;">Admin</span>' : ''}
                  </div>
                  <div style="font-size:0.78rem;color:var(--text-muted);">${escHtml(m.branch || '')} · Batch ${m.batch_year || ''}</div>
                  ${m.current_company ? `<div style="font-size:0.75rem;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">🏢 ${escHtml(m.current_company)}</div>` : ''}
                </div>
              </div>
              <div style="flex-shrink:0;">
                ${connBtn}
              </div>
            </div>`;
        }).join('')}
      </div>`;
  } catch (e) {
    container.innerHTML = `<div class="empty-state" style="color:var(--danger);">${escHtml(e.message)}</div>`;
  }
}

async function sendConnectFromGroup(userId, btn) {
  try {
    await apiFetch(`/connections/${userId}`, { method: 'POST' });
    btn.outerHTML = '<span style="font-size:0.75rem;color:var(--text-muted);">⏳ Requested</span>';
    toast('Connection request sent!', 'success');
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function submitCreateGroup() {
  const name = document.getElementById('newgrp-name')?.value.trim();
  const category = document.getElementById('newgrp-category')?.value;
  const icon = document.getElementById('newgrp-icon')?.value.trim() || '👥';
  const description = document.getElementById('newgrp-desc')?.value.trim();
  const cover_gradient = document.getElementById('newgrp-gradient')?.value;

  if (!name || !description) {
    return toast('Group name and description are required', 'error');
  }

  try {
    const created = await apiFetch('/groups', {
      method: 'POST',
      body: JSON.stringify({ name, category, icon, description, cover_gradient })
    });
    closeModal('modal-create-group');
    toast(`Community "${created.name}" created! 🎉`, 'success');
    viewGroup(created.id);
  } catch (e) {
    toast(e.message, 'error');
  }
}

// ══════════════════════════════════════════
//  RESUME BUILDER & ALUMNI REVIEW
// ══════════════════════════════════════════
let currentResumeId = null;
let currentResumeData = null;
let currentResumeTemplate = 'modern_ats';
let currentResumeTitle = 'My Tech Resume';
let activeResumeTab = 'builder';
let resumeEducationItems = [];
let resumeExperienceItems = [];
let resumeProjectItems = [];

async function loadResumeBuilder() {
  const user = getUser();

  // Show alumni queue tab if user is alumni or mentor
  const incomingTabBtn = document.getElementById('rtab-btn-incoming');
  if (incomingTabBtn && ['alumni', 'recent_grad', 'admin'].includes(user?.role)) {
    incomingTabBtn.style.display = 'inline-block';
  }

  // Load saved resumes into selector
  await refreshResumeSelector();

  // If no resume currently loaded, load default from profile
  if (!currentResumeData) {
    await loadDefaultResumeData();
  } else {
    renderResumePreview();
  }

  // Load review badge counts
  updateReviewBadges();
}

async function refreshResumeSelector() {
  const sel = document.getElementById('resume-selector');
  if (!sel) return;

  try {
    const list = await apiFetch('/resumes');
    sel.innerHTML = '<option value="new">+ Load Default / Profile Template</option>' +
      (Array.isArray(list) ? list.map(r => `
        <option value="${r.id}" ${r.id === currentResumeId ? 'selected' : ''}>
          ${escHtml(r.title)} (${new Date(r.updated_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })})
        </option>
      `).join('') : '');
  } catch (e) {
    // silent
  }
}

async function loadDefaultResumeData() {
  try {
    const res = await apiFetch('/resumes/default');
    currentResumeId = null;
    currentResumeTitle = res.title || 'My Tech Resume';
    currentResumeTemplate = res.template || 'modern_ats';
    currentResumeData = res.data;

    const titleInput = document.getElementById('resume-title-input');
    if (titleInput) titleInput.value = currentResumeTitle;

    const tplSel = document.getElementById('resume-template-style');
    if (tplSel) tplSel.value = currentResumeTemplate;

    populateFormFromResumeData(currentResumeData);
    renderResumePreview();
  } catch (e) {
    toast('Failed to load profile template: ' + e.message, 'error');
  }
}

async function switchSelectedResume(val) {
  if (val === 'new') {
    await loadDefaultResumeData();
    return;
  }

  try {
    const res = await apiFetch(`/resumes/${val}`);
    currentResumeId = res.id;
    currentResumeTitle = res.title || 'Saved Resume';
    currentResumeTemplate = res.template || 'modern_ats';
    currentResumeData = res.data;

    const titleInput = document.getElementById('resume-title-input');
    if (titleInput) titleInput.value = currentResumeTitle;

    const tplSel = document.getElementById('resume-template-style');
    if (tplSel) tplSel.value = currentResumeTemplate;

    populateFormFromResumeData(currentResumeData);
    renderResumePreview();
    toast('Loaded saved resume', 'info');
  } catch (e) {
    toast(e.message, 'error');
  }
}

function updateResumeTitle(val) {
  currentResumeTitle = val.trim() || 'My Tech Resume';
}

function changeResumeTemplate(tpl) {
  currentResumeTemplate = tpl;
  renderResumePreview();
}

function toggleAcc(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.toggle('active');
}

function populateFormFromResumeData(data) {
  if (!data) return;

  const p = data.personal || {};
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };

  setVal('res-name', p.fullName);
  setVal('res-headline', p.headline);
  setVal('res-email', p.email);
  setVal('res-phone', p.phone);
  setVal('res-location', p.location);
  setVal('res-linkedin', p.linkedin);
  setVal('res-github', p.github);
  setVal('res-portfolio', p.portfolio);

  setVal('res-summary', data.summary);

  resumeEducationItems = Array.isArray(data.education) ? JSON.parse(JSON.stringify(data.education)) : [];
  renderEducationFormList();

  resumeExperienceItems = Array.isArray(data.experience) ? JSON.parse(JSON.stringify(data.experience)) : [];
  renderExperienceFormList();

  resumeProjectItems = Array.isArray(data.projects) ? JSON.parse(JSON.stringify(data.projects)) : [];
  renderProjectFormList();

  const sk = data.skills || {};
  setVal('res-skills-languages', sk.languages);
  setVal('res-skills-frameworks', sk.frameworks);
  setVal('res-skills-tools', sk.developerTools);
  setVal('res-skills-fundamentals', sk.coreFundamentals);

  setVal('res-certifications', Array.isArray(data.certifications) ? data.certifications.join('\n') : (data.certifications || ''));
}

function renderEducationFormList() {
  const container = document.getElementById('education-items-list');
  if (!container) return;

  container.innerHTML = resumeEducationItems.map((edu, idx) => `
    <div class="resume-dynamic-item">
      <button class="btn btn-ghost btn-xs" onclick="removeEducationItem(${idx})" style="position:absolute;top:6px;right:6px;color:var(--danger);" title="Remove">✕</button>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
        <input class="form-input" style="height:34px;font-size:0.8rem;" placeholder="Degree / Program" value="${escHtml(edu.degree || '')}" oninput="resumeEducationItems[${idx}].degree=this.value; onFormChange();" />
        <input class="form-input" style="height:34px;font-size:0.8rem;" placeholder="College / University" value="${escHtml(edu.institution || '')}" oninput="resumeEducationItems[${idx}].institution=this.value; onFormChange();" />
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <input class="form-input" style="height:34px;font-size:0.8rem;" placeholder="Years (e.g. 2022 - 2026)" value="${escHtml(edu.batchYear || '')}" oninput="resumeEducationItems[${idx}].batchYear=this.value; onFormChange();" />
        <input class="form-input" style="height:34px;font-size:0.8rem;" placeholder="CGPA / Score" value="${escHtml(edu.cgpaOrPercentage || '')}" oninput="resumeEducationItems[${idx}].cgpaOrPercentage=this.value; onFormChange();" />
      </div>
    </div>
  `).join('');
}

function addEducationItem() {
  resumeEducationItems.push({ institution: '', degree: '', batchYear: '', cgpaOrPercentage: '' });
  renderEducationFormList();
  onFormChange();
}

function removeEducationItem(idx) {
  resumeEducationItems.splice(idx, 1);
  renderEducationFormList();
  onFormChange();
}

function renderExperienceFormList() {
  const container = document.getElementById('experience-items-list');
  if (!container) return;

  container.innerHTML = resumeExperienceItems.map((exp, idx) => `
    <div class="resume-dynamic-item">
      <button class="btn btn-ghost btn-xs" onclick="removeExperienceItem(${idx})" style="position:absolute;top:6px;right:6px;color:var(--danger);" title="Remove">✕</button>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
        <input class="form-input" style="height:34px;font-size:0.8rem;" placeholder="Company Name" value="${escHtml(exp.company || '')}" oninput="resumeExperienceItems[${idx}].company=this.value; onFormChange();" />
        <input class="form-input" style="height:34px;font-size:0.8rem;" placeholder="Role / Title" value="${escHtml(exp.role || '')}" oninput="resumeExperienceItems[${idx}].role=this.value; onFormChange();" />
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
        <input class="form-input" style="height:34px;font-size:0.8rem;" placeholder="Dates (e.g. June 2025 - Present)" value="${escHtml(exp.duration || '')}" oninput="resumeExperienceItems[${idx}].duration=this.value; onFormChange();" />
        <input class="form-input" style="height:34px;font-size:0.8rem;" placeholder="Location / Mode" value="${escHtml(exp.location || '')}" oninput="resumeExperienceItems[${idx}].location=this.value; onFormChange();" />
      </div>
      <textarea class="form-textarea" style="font-size:0.8rem;height:65px;" placeholder="Bullet points (1 per line with metrics)..." oninput="resumeExperienceItems[${idx}].bulletPoints=this.value.split('\\n').filter(Boolean); onFormChange();">${escHtml((exp.bulletPoints || []).join('\n'))}</textarea>
    </div>
  `).join('');
}

function addExperienceItem() {
  resumeExperienceItems.push({ company: '', role: '', duration: '', location: '', bulletPoints: [] });
  renderExperienceFormList();
  onFormChange();
}

function removeExperienceItem(idx) {
  resumeExperienceItems.splice(idx, 1);
  renderExperienceFormList();
  onFormChange();
}

function renderProjectFormList() {
  const container = document.getElementById('projects-items-list');
  if (!container) return;

  container.innerHTML = resumeProjectItems.map((proj, idx) => `
    <div class="resume-dynamic-item">
      <button class="btn btn-ghost btn-xs" onclick="removeProjectItem(${idx})" style="position:absolute;top:6px;right:6px;color:var(--danger);" title="Remove">✕</button>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
        <input class="form-input" style="height:34px;font-size:0.8rem;" placeholder="Project Title" value="${escHtml(proj.title || '')}" oninput="resumeProjectItems[${idx}].title=this.value; onFormChange();" />
        <input class="form-input" style="height:34px;font-size:0.8rem;" placeholder="Tech Stack Tags" value="${escHtml(proj.techStack || '')}" oninput="resumeProjectItems[${idx}].techStack=this.value; onFormChange();" />
      </div>
      <div style="margin-bottom:8px;">
        <input class="form-input" style="height:34px;font-size:0.8rem;" placeholder="GitHub / Live Demo Link" value="${escHtml(proj.link || '')}" oninput="resumeProjectItems[${idx}].link=this.value; onFormChange();" />
      </div>
      <textarea class="form-textarea" style="font-size:0.8rem;height:65px;" placeholder="Impact bullet points (1 per line)..." oninput="resumeProjectItems[${idx}].bulletPoints=this.value.split('\\n').filter(Boolean); onFormChange();">${escHtml((proj.bulletPoints || []).join('\n'))}</textarea>
    </div>
  `).join('');
}

function addProjectItem() {
  resumeProjectItems.push({ title: '', techStack: '', link: '', bulletPoints: [] });
  renderProjectFormList();
  onFormChange();
}

function removeProjectItem(idx) {
  resumeProjectItems.splice(idx, 1);
  renderProjectFormList();
  onFormChange();
}

function readFormToResumeData() {
  const getVal = id => document.getElementById(id)?.value.trim() || '';

  return {
    personal: {
      fullName: getVal('res-name'),
      headline: getVal('res-headline'),
      email: getVal('res-email'),
      phone: getVal('res-phone'),
      location: getVal('res-location'),
      linkedin: getVal('res-linkedin'),
      github: getVal('res-github'),
      portfolio: getVal('res-portfolio')
    },
    summary: getVal('res-summary'),
    education: resumeEducationItems,
    experience: resumeExperienceItems,
    projects: resumeProjectItems,
    skills: {
      languages: getVal('res-skills-languages'),
      frameworks: getVal('res-skills-frameworks'),
      developerTools: getVal('res-skills-tools'),
      coreFundamentals: getVal('res-skills-fundamentals')
    },
    certifications: getVal('res-certifications').split('\n').map(s => s.trim().replace(/^[•\-\*]\s*/, '')).filter(Boolean)
  };
}

function onFormChange() {
  currentResumeData = readFormToResumeData();
  renderResumePreview();
}

function renderResumePreview() {
  const paper = document.getElementById('resume-paper-doc');
  if (!paper) return;

  const data = currentResumeData || readFormToResumeData();
  const p = data.personal || {};

  paper.className = `resume-paper template-${currentResumeTemplate}`;

  // Contact items bar
  const contacts = [];
  if (p.email) contacts.push(`<span>✉️ ${escHtml(p.email)}</span>`);
  if (p.phone) contacts.push(`<span>📞 ${escHtml(p.phone)}</span>`);
  if (p.location) contacts.push(`<span>📍 ${escHtml(p.location)}</span>`);
  if (p.linkedin) contacts.push(`<a href="${escHtml(p.linkedin)}" target="_blank" style="color:inherit;text-decoration:underline;">LinkedIn</a>`);
  if (p.github) contacts.push(`<a href="${escHtml(p.github)}" target="_blank" style="color:inherit;text-decoration:underline;">GitHub</a>`);
  if (p.portfolio) contacts.push(`<a href="${escHtml(p.portfolio)}" target="_blank" style="color:inherit;text-decoration:underline;">Portfolio</a>`);

  paper.innerHTML = `
    <!-- Header -->
    <div class="rp-name">${escHtml(p.fullName || 'Your Full Name')}</div>
    ${p.headline ? `<div class="rp-headline">${escHtml(p.headline)}</div>` : ''}
    <div class="rp-contact">
      ${contacts.join(' · ')}
    </div>

    <!-- Summary -->
    ${data.summary ? `
      <div class="rp-section-title">Professional Summary</div>
      <p style="margin:4px 0 10px;color:#334155;font-size:0.75rem;line-height:1.45;">${escHtml(data.summary)}</p>
    ` : ''}

    <!-- Education -->
    ${data.education?.length ? `
      <div class="rp-section-title">Education</div>
      ${data.education.map(edu => `
        <div style="margin-bottom:6px;">
          <div class="rp-item-header">
            <span class="rp-item-title">${escHtml(edu.institution || '')}</span>
            <span class="rp-item-date">${escHtml(edu.batchYear || '')}</span>
          </div>
          <div class="rp-item-header">
            <span class="rp-item-sub">${escHtml(edu.degree || '')}</span>
            <span style="font-size:0.74rem;font-weight:600;color:#0f172a;">${escHtml(edu.cgpaOrPercentage || '')}</span>
          </div>
        </div>
      `).join('')}
    ` : ''}

    <!-- Work Experience -->
    ${data.experience?.length ? `
      <div class="rp-section-title">Work Experience</div>
      ${data.experience.map(exp => `
        <div style="margin-bottom:8px;">
          <div class="rp-item-header">
            <span class="rp-item-title">${escHtml(exp.company || '')}</span>
            <span class="rp-item-date">${escHtml(exp.duration || '')}</span>
          </div>
          <div class="rp-item-header">
            <span class="rp-item-sub" style="font-weight:600;">${escHtml(exp.role || '')}</span>
            <span class="rp-item-sub">${escHtml(exp.location || '')}</span>
          </div>
          ${exp.bulletPoints?.length ? `
            <ul class="rp-bullet-list">
              ${exp.bulletPoints.map(b => `<li>${escHtml(b)}</li>`).join('')}
            </ul>
          ` : ''}
        </div>
      `).join('')}
    ` : ''}

    <!-- Projects -->
    ${data.projects?.length ? `
      <div class="rp-section-title">Key Projects</div>
      ${data.projects.map(proj => `
        <div style="margin-bottom:8px;">
          <div class="rp-item-header">
            <span class="rp-item-title">
              ${escHtml(proj.title || '')}
              ${proj.link ? ` · <a href="${escHtml(proj.link)}" target="_blank" style="font-size:0.72rem;text-decoration:underline;color:#2563eb;">[Link]</a>` : ''}
            </span>
            <span style="font-size:0.72rem;color:#64748b;font-style:italic;">${escHtml(proj.techStack || '')}</span>
          </div>
          ${proj.bulletPoints?.length ? `
            <ul class="rp-bullet-list">
              ${proj.bulletPoints.map(b => `<li>${escHtml(b)}</li>`).join('')}
            </ul>
          ` : ''}
        </div>
      `).join('')}
    ` : ''}

    <!-- Technical Skills -->
    ${data.skills && Object.values(data.skills).some(Boolean) ? `
      <div class="rp-section-title">Technical Skills</div>
      <div style="font-size:0.75rem;line-height:1.5;color:#334155;">
        ${data.skills.languages ? `<div><strong>Languages:</strong> ${escHtml(data.skills.languages)}</div>` : ''}
        ${data.skills.frameworks ? `<div><strong>Frameworks & Libraries:</strong> ${escHtml(data.skills.frameworks)}</div>` : ''}
        ${data.skills.developerTools ? `<div><strong>Developer Tools & Cloud:</strong> ${escHtml(data.skills.developerTools)}</div>` : ''}
        ${data.skills.coreFundamentals ? `<div><strong>Core Fundamentals:</strong> ${escHtml(data.skills.coreFundamentals)}</div>` : ''}
      </div>
    ` : ''}

    <!-- Honors & Certifications -->
    ${data.certifications?.length ? `
      <div class="rp-section-title">Certifications & Honors</div>
      <ul class="rp-bullet-list">
        ${data.certifications.map(c => `<li>${escHtml(c)}</li>`).join('')}
      </ul>
    ` : ''}
  `;
}

async function saveResume() {
  currentResumeData = readFormToResumeData();

  if (!currentResumeTitle) {
    currentResumeTitle = 'My Tech Resume';
  }

  const payload = {
    title: currentResumeTitle,
    template: currentResumeTemplate,
    data: currentResumeData
  };

  try {
    if (currentResumeId) {
      await apiFetch(`/resumes/${currentResumeId}`, { method: 'PUT', body: JSON.stringify(payload) });
      toast('Resume saved successfully! 💾', 'success');
    } else {
      const created = await apiFetch('/resumes', { method: 'POST', body: JSON.stringify(payload) });
      currentResumeId = created.id;
      toast('Resume created & saved! 🎉', 'success');
    }
    await refreshResumeSelector();
  } catch (e) {
    toast(e.message, 'error');
  }
}

function exportResumePDF() {
  window.print();
}

function switchResumeTab(tab) {
  activeResumeTab = tab;
  ['builder', 'reviews', 'incoming'].forEach(t => {
    const btn = document.getElementById(`rtab-btn-${t}`);
    const content = document.getElementById(`rtab-content-${t}`);
    if (btn) btn.className = (t === tab) ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
    if (content) content.style.display = (t === tab) ? 'block' : 'none';
  });

  if (tab === 'reviews') loadMyResumeReviews();
  if (tab === 'incoming') loadIncomingResumeReviews();
}

async function updateReviewBadges() {
  try {
    const [mine, incoming] = await Promise.all([
      apiFetch('/resumes/reviews/mine').catch(() => []),
      apiFetch('/resumes/reviews/incoming').catch(() => [])
    ]);

    const badgeMine = document.getElementById('badge-my-reviews');
    if (badgeMine && mine.length) {
      badgeMine.textContent = mine.length;
      badgeMine.style.display = 'inline-block';
    }

    const badgeIn = document.getElementById('badge-incoming-reviews');
    if (badgeIn && incoming.length) {
      badgeIn.textContent = incoming.length;
      badgeIn.style.display = 'inline-block';
    }
  } catch (e) {
    // silent
  }
}

async function openRequestReviewModal() {
  if (!currentResumeId) {
    await saveResume();
    if (!currentResumeId) return;
  }

  const reviewerSel = document.getElementById('rvreq-reviewer');
  if (reviewerSel) {
    reviewerSel.innerHTML = '<option value="">🌐 Open Pool (Any verified Alumni / Mentor)</option>';
    try {
      const mentors = await apiFetch('/mentorships/mentors');
      if (Array.isArray(mentors)) {
        reviewerSel.innerHTML += mentors.map(m => `
          <option value="${m.id}">
            👤 ${escHtml(m.name)} (${escHtml(m.current_company || 'Alumni')}${m.current_role ? ' · ' + escHtml(m.current_role) : ''})
          </option>
        `).join('');
      }
    } catch (e) {
      // silent
    }
  }

  openModal('modal-request-resume-review');
}

async function submitResumeReviewRequest() {
  const target_role = document.getElementById('rvreq-role')?.value.trim();
  const target_company = document.getElementById('rvreq-company')?.value.trim();
  const reviewer_id = document.getElementById('rvreq-reviewer')?.value || null;
  const student_notes = document.getElementById('rvreq-notes')?.value.trim();

  if (!target_role) {
    return toast('Target role is required', 'error');
  }

  try {
    await apiFetch(`/resumes/${currentResumeId}/review-request`, {
      method: 'POST',
      body: JSON.stringify({ target_role, target_company, reviewer_id, student_notes })
    });

    closeModal('modal-request-resume-review');
    toast('Resume review request submitted! 🚀', 'success');
    switchResumeTab('reviews');
    updateReviewBadges();
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function loadMyResumeReviews() {
  const container = document.getElementById('my-reviews-list');
  if (!container) return;
  container.innerHTML = '<div class="loading-overlay" style="min-height:160px;"><div class="spinner"></div></div>';

  try {
    const list = await apiFetch('/resumes/reviews/mine');
    if (!list.length) {
      container.innerHTML = `
        <div class="empty-state" style="padding:48px 20px;">
          <div class="empty-icon">📬</div>
          <h3>No review requests yet</h3>
          <p>Get personalized feedback from alumni working at top companies to boost your interview callbacks.</p>
          <button class="btn btn-primary btn-sm" style="margin-top:12px;" onclick="switchResumeTab('builder'); openRequestReviewModal();">
            🤝 Request Your First Review
          </button>
        </div>`;
      return;
    }

    container.innerHTML = list.map(rv => {
      const statusBadges = {
        pending: '<span class="badge" style="background:#fef3c7;color:#92400e;">⏳ Pending Alumni Assignment</span>',
        in_review: '<span class="badge badge-primary">📝 Review in Progress</span>',
        completed: '<span class="badge badge-success">⭐ Feedback Ready!</span>',
        declined: '<span class="badge badge-danger">Declined</span>'
      };

      const stars = n => '⭐'.repeat(n || 0);

      return `
        <div class="review-item-card">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:8px;">
            <div>
              <div style="font-weight:750;font-size:1.05rem;color:var(--text-primary);">
                Target: ${escHtml(rv.target_role)} ${rv.target_company ? 'at ' + escHtml(rv.target_company) : ''}
              </div>
              <div style="font-size:0.8rem;color:var(--text-muted);margin-top:2px;">
                Resume: <strong>${escHtml(rv.resume_title)}</strong> · Requested ${timeAgo(rv.created_at)}
              </div>
            </div>
            <div>${statusBadges[rv.status] || rv.status}</div>
          </div>

          <div style="font-size:0.84rem;color:var(--text-secondary);margin:8px 0;">
            Reviewer: <strong>${rv.reviewer_name ? `${escHtml(rv.reviewer_name)} (${escHtml(rv.reviewer_company || 'Alumni')})` : 'Open Alumni Pool'}</strong>
          </div>

          ${rv.student_notes ? `
            <div style="background:var(--bg);padding:8px 12px;border-radius:6px;font-size:0.8rem;color:var(--text-secondary);margin-bottom:10px;">
              <strong>Your note:</strong> ${escHtml(rv.student_notes)}
            </div>
          ` : ''}

          ${rv.status === 'completed' ? `
            <div class="score-badge-group">
              <span class="score-pill">ATS: ${stars(rv.score_ats)} (${rv.score_ats}/5)</span>
              <span class="score-pill">Impact: ${stars(rv.score_impact)} (${rv.score_impact}/5)</span>
              <span class="score-pill">Skills: ${stars(rv.score_skills)} (${rv.score_skills}/5)</span>
            </div>
            <div style="margin-top:12px;">
              <button class="btn btn-primary btn-sm" onclick="viewFeedbackScorecard('${rv.id}')">View Detailed Feedback & Action Items →</button>
            </div>
          ` : ''}
        </div>`;
    }).join('');
  } catch (e) {
    container.innerHTML = `<div class="empty-state" style="color:var(--danger);">${escHtml(e.message)}</div>`;
  }
}

async function loadIncomingResumeReviews() {
  const container = document.getElementById('incoming-reviews-list');
  if (!container) return;
  container.innerHTML = '<div class="loading-overlay" style="min-height:160px;"><div class="spinner"></div></div>';

  try {
    const list = await apiFetch('/resumes/reviews/incoming');
    if (!list.length) {
      container.innerHTML = `
        <div class="empty-state" style="padding:48px 20px;">
          <div class="empty-icon">🌟</div>
          <h3>Queue is all caught up!</h3>
          <p>No pending resume review requests right now. Thank you for helping juniors succeed!</p>
        </div>`;
      return;
    }

    container.innerHTML = list.map(rv => `
      <div class="review-item-card">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:8px;">
          <div>
            <div style="font-weight:750;font-size:1.05rem;color:var(--text-primary);">
              ${escHtml(rv.student_name)} (Batch ${rv.student_batch_year} · ${escHtml(rv.student_branch)})
            </div>
            <div style="font-size:0.85rem;color:var(--text-secondary);margin-top:2px;">
              Target: <strong>${escHtml(rv.target_role)}</strong> ${rv.target_company ? 'at ' + escHtml(rv.target_company) : ''}
            </div>
          </div>
          <span class="badge ${rv.status === 'completed' ? 'badge-success' : 'badge-warning'}">
            ${rv.status === 'completed' ? '✓ Completed' : '⏳ Awaiting Review'}
          </span>
        </div>

        ${rv.student_notes ? `
          <div style="background:var(--bg);padding:8px 12px;border-radius:6px;font-size:0.8rem;color:var(--text-secondary);margin:8px 0;">
            <strong>Student focus notes:</strong> "${escHtml(rv.student_notes)}"
          </div>
        ` : ''}

        <div style="display:flex;gap:8px;margin-top:12px;">
          <button class="btn btn-primary btn-sm" onclick="openAlumniReviewModal('${rv.id}')">
            ${rv.status === 'completed' ? '✏️ Edit Feedback' : '📝 Review Resume & Give Scorecard'}
          </button>
        </div>
      </div>
    `).join('');
  } catch (e) {
    container.innerHTML = `<div class="empty-state" style="color:var(--danger);">${escHtml(e.message)}</div>`;
  }
}

async function openAlumniReviewModal(reviewId) {
  try {
    const rv = await apiFetch(`/resumes/reviews/${reviewId}`);
    document.getElementById('fb-review-id').value = rv.id;

    const info = document.getElementById('fb-student-info');
    if (info) {
      info.innerHTML = `
        <div style="font-weight:700;">${escHtml(rv.student_name)} · ${escHtml(rv.student_branch)} (Batch ${rv.student_batch_year})</div>
        <div style="color:var(--text-muted);font-size:0.8rem;margin-top:2px;">Target: <strong>${escHtml(rv.target_role)}</strong> ${rv.target_company ? 'at ' + escHtml(rv.target_company) : ''}</div>
        ${rv.student_notes ? `<div style="margin-top:4px;color:var(--text-secondary);">Focus: "${escHtml(rv.student_notes)}"</div>` : ''}
      `;
    }

    if (rv.score_ats) document.getElementById('fb-score-ats').value = String(rv.score_ats);
    if (rv.score_impact) document.getElementById('fb-score-impact').value = String(rv.score_impact);
    if (rv.score_skills) document.getElementById('fb-score-skills').value = String(rv.score_skills);
    document.getElementById('fb-overall').value = rv.overall_feedback || '';
    document.getElementById('fb-actions').value = rv.action_items || '';

    openModal('modal-alumni-feedback');
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function submitAlumniFeedback() {
  const reviewId = document.getElementById('fb-review-id').value;
  const score_ats = document.getElementById('fb-score-ats').value;
  const score_impact = document.getElementById('fb-score-impact').value;
  const score_skills = document.getElementById('fb-score-skills').value;
  const overall_feedback = document.getElementById('fb-overall').value.trim();
  const action_items = document.getElementById('fb-actions').value.trim();

  if (!overall_feedback) {
    return toast('Overall feedback is required', 'error');
  }

  try {
    await apiFetch(`/resumes/reviews/${reviewId}/feedback`, {
      method: 'PUT',
      body: JSON.stringify({ score_ats, score_impact, score_skills, overall_feedback, action_items })
    });

    closeModal('modal-alumni-feedback');
    toast('Feedback & Scorecard submitted! ⭐ Student notified.', 'success');
    loadIncomingResumeReviews();
    updateReviewBadges();
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function viewFeedbackScorecard(reviewId) {
  const container = document.getElementById('view-feedback-content');
  if (!container) return;
  container.innerHTML = '<div class="loading-overlay" style="min-height:160px;"><div class="spinner"></div></div>';
  openModal('modal-view-feedback');

  try {
    const rv = await apiFetch(`/resumes/reviews/${reviewId}`);
    const stars = n => '⭐'.repeat(n || 0);

    container.innerHTML = `
      <div style="background:var(--bg);padding:12px 14px;border-radius:var(--radius-sm);margin-bottom:14px;">
        <div style="font-weight:700;font-size:0.95rem;">Reviewer: ${escHtml(rv.reviewer_name || 'Verified Alumni')}</div>
        <div style="font-size:0.8rem;color:var(--text-muted);">${escHtml(rv.reviewer_role || '')} at <strong>${escHtml(rv.reviewer_company || 'College Alumni')}</strong></div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:16px;">
        <div style="background:#f8fafc;border:1px solid var(--border);border-radius:6px;padding:8px 10px;text-align:center;">
          <div style="font-size:0.75rem;color:var(--text-muted);">ATS & Layout</div>
          <div style="font-size:1.05rem;font-weight:700;margin-top:2px;">${rv.score_ats}/5</div>
          <div style="font-size:0.75rem;">${stars(rv.score_ats)}</div>
        </div>
        <div style="background:#f8fafc;border:1px solid var(--border);border-radius:6px;padding:8px 10px;text-align:center;">
          <div style="font-size:0.75rem;color:var(--text-muted);">Impact & Metrics</div>
          <div style="font-size:1.05rem;font-weight:700;margin-top:2px;">${rv.score_impact}/5</div>
          <div style="font-size:0.75rem;">${stars(rv.score_impact)}</div>
        </div>
        <div style="background:#f8fafc;border:1px solid var(--border);border-radius:6px;padding:8px 10px;text-align:center;">
          <div style="font-size:0.75rem;color:var(--text-muted);">Skills Relevance</div>
          <div style="font-size:1.05rem;font-weight:700;margin-top:2px;">${rv.score_skills}/5</div>
          <div style="font-size:0.75rem;">${stars(rv.score_skills)}</div>
        </div>
      </div>

      <div style="margin-bottom:12px;">
        <div style="font-weight:700;font-size:0.88rem;color:var(--text-primary);margin-bottom:4px;">🌟 Overall Feedback & Strengths:</div>
        <div style="background:var(--bg);padding:10px 14px;border-radius:6px;font-size:0.84rem;color:var(--text-secondary);white-space:pre-wrap;line-height:1.45;">${escHtml(rv.overall_feedback)}</div>
      </div>

      ${rv.action_items ? `
        <div>
          <div style="font-weight:700;font-size:0.88rem;color:var(--text-primary);margin-bottom:4px;">🛠️ Action Items & Suggested Changes:</div>
          <div style="background:#fffbeb;border:1px solid #fef3c7;padding:10px 14px;border-radius:6px;font-size:0.84rem;color:#92400e;white-space:pre-wrap;line-height:1.45;">${escHtml(rv.action_items)}</div>
        </div>
      ` : ''}
    `;
  } catch (e) {
    container.innerHTML = `<div class="empty-state" style="color:var(--danger);">${escHtml(e.message)}</div>`;
  }
}

// ══════════════════════════════════════════
//  GLOBAL SEARCH CONTROLLER
// ══════════════════════════════════════════
let currentSearchCategory = 'all';
let searchDebounceTimer = null;

function openGlobalSearch() {
  openModal('modal-global-search');
  const input = document.getElementById('global-search-query');
  if (input) {
    setTimeout(() => {
      input.focus();
      input.select();
    }, 50);
  }
}

function closeGlobalSearch() {
  closeModal('modal-global-search');
}

function setSearchCategory(cat) {
  currentSearchCategory = cat;
  document.querySelectorAll('.global-search-tab').forEach(t => {
    t.classList.toggle('active', t.getAttribute('data-cat') === cat);
  });
  executeGlobalSearch();
}

function onGlobalSearchInput() {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(executeGlobalSearch, 250);
}

async function executeGlobalSearch() {
  const query = (document.getElementById('global-search-query')?.value || '').trim();
  const container = document.getElementById('global-search-results');
  const countEl = document.getElementById('global-search-count');
  if (!container) return;

  if (query.length < 2) {
    container.innerHTML = `
      <div class="empty-state" style="padding:30px 10px;">
        <div class="empty-icon" style="font-size:2rem;">🔍</div>
        <h4 style="font-size:0.95rem;margin-top:6px;">Search College Connect</h4>
        <p style="font-size:0.8rem;color:var(--text-muted);">Type at least 2 characters to search across everything</p>
      </div>`;
    if (countEl) countEl.textContent = '';
    return;
  }

  container.innerHTML = '<div class="loading-overlay" style="min-height:160px;"><div class="spinner"></div></div>';

  try {
    const data = await apiFetch(`/search?q=${encodeURIComponent(query)}&category=${currentSearchCategory}`);
    const results = data.results || {};
    const total = data.total || 0;

    if (countEl) {
      countEl.textContent = `${total} result${total === 1 ? '' : 's'} found`;
    }

    if (total === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding:30px 10px;">
          <div class="empty-icon" style="font-size:2rem;">🔎</div>
          <h4 style="font-size:0.95rem;margin-top:6px;">No results found</h4>
          <p style="font-size:0.8rem;color:var(--text-muted);">No matches found for "${escHtml(query)}" in ${currentSearchCategory}</p>
        </div>`;
      return;
    }

    let html = '';

    // 1. Users
    if (results.users && results.users.length) {
      html += `<div class="search-section-header">People (${results.users.length})</div>`;
      html += results.users.map(u => `
        <div class="search-result-item" onclick="closeGlobalSearch(); viewUser('${u.id}')">
          ${u.avatar_url
            ? `<img src="${escHtml(u.avatar_url)}" class="avatar avatar-md" style="object-fit:cover;" onerror="this.outerHTML='<div class=\\'avatar avatar-md\\' style=\\'background:${stringToColor(u.name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;\\'>${(u.name||'U')[0]}</div>'"/>`
            : `<div class="avatar avatar-md" style="background:${stringToColor(u.name)};color:white;display:flex;align-items:center;justify-content:center;font-weight:700;">${(u.name||'U')[0]}</div>`
          }
          <div style="flex:1;min-width:0;">
            <div class="search-result-title">${escHtml(u.name)} <span style="font-size:0.75rem;font-weight:normal;">${roleBadge(u.role)}</span></div>
            <div class="search-result-sub">${escHtml(u.current_company ? `${u.current_company} · ${u.current_role || ''}` : `Batch ${u.batch_year} · ${u.branch}`)}</div>
          </div>
          <span style="font-size:0.8rem;color:var(--text-muted);">View Profile →</span>
        </div>
      `).join('');
    }

    // 2. Posts
    if (results.posts && results.posts.length) {
      html += `<div class="search-section-header">Feed Posts (${results.posts.length})</div>`;
      html += results.posts.map(p => `
        <div class="search-result-item" onclick="closeGlobalSearch(); showPage('page-feed')">
          <div class="search-result-icon">📝</div>
          <div style="flex:1;min-width:0;">
            <div class="search-result-title">${escHtml(p.title || p.content.slice(0, 50))}</div>
            <div class="search-result-sub">By ${escHtml(p.author_name)} · ${timeAgo(p.created_at)} ${p.company ? '· 🏢 ' + escHtml(p.company) : ''}</div>
          </div>
          <span class="badge badge-secondary" style="font-size:0.72rem;text-transform:capitalize;">${p.type}</span>
        </div>
      `).join('');
    }

    // 3. Referrals
    if (results.referrals && results.referrals.length) {
      html += `<div class="search-section-header">Referrals (${results.referrals.length})</div>`;
      html += results.referrals.map(r => `
        <div class="search-result-item" onclick="closeGlobalSearch(); showPage('page-referrals')">
          <div class="search-result-icon">💼</div>
          <div style="flex:1;min-width:0;">
            <div class="search-result-title">${escHtml(r.role)} at <strong>${escHtml(r.company)}</strong></div>
            <div class="search-result-sub">Posted by ${escHtml(r.poster_name)} · ${r.slots_available} slots left</div>
          </div>
          <span style="font-size:0.8rem;color:var(--primary);font-weight:600;">Apply →</span>
        </div>
      `).join('');
    }

    // 4. Resources
    if (results.resources && results.resources.length) {
      html += `<div class="search-section-header">Resources (${results.resources.length})</div>`;
      html += results.resources.map(res => `
        <div class="search-result-item" onclick="closeGlobalSearch(); window.open('${res.url}', '_blank')">
          <div class="search-result-icon">📎</div>
          <div style="flex:1;min-width:0;">
            <div class="search-result-title">${escHtml(res.title)}</div>
            <div class="search-result-sub">Category: ${res.category} · Shared by ${escHtml(res.author_name)} · 👍 ${res.upvotes}</div>
          </div>
          <span style="font-size:0.8rem;color:var(--primary);">Open Link ↗</span>
        </div>
      `).join('');
    }

    // 5. Groups
    if (results.groups && results.groups.length) {
      html += `<div class="search-section-header">Groups & Communities (${results.groups.length})</div>`;
      html += results.groups.map(g => `
        <div class="search-result-item" onclick="closeGlobalSearch(); showPage('page-groups'); openGroupDetails('${g.id}')">
          <div class="search-result-icon" style="background:${g.theme_color || 'var(--primary)'}22;color:${g.theme_color || 'var(--primary)'};">${g.icon || '🏛️'}</div>
          <div style="flex:1;min-width:0;">
            <div class="search-result-title">${escHtml(g.name)}</div>
            <div class="search-result-sub">${escHtml(g.description || '')} · 👥 ${g.members_count} members</div>
          </div>
          <span style="font-size:0.8rem;color:var(--primary);font-weight:600;">Enter →</span>
        </div>
      `).join('');
    }

    // 6. Career Hub Opportunities (Jobs, Internships, Verified Courses)
    if (results.opportunities && results.opportunities.length) {
      html += `<div class="search-section-header">Career Hub Opportunities (${results.opportunities.length})</div>`;
      html += results.opportunities.map(o => `
        <div class="search-result-item" onclick="closeGlobalSearch(); showPage('page-career'); openCareerDetailModal('${o.id}')">
          <div class="search-result-icon" style="background:rgba(16,185,129,0.15);color:#10b981;">${o.type === 'course' ? '🎓' : (o.type === 'internship' ? '🚀' : '💼')}</div>
          <div style="flex:1;min-width:0;">
            <div class="search-result-title">${escHtml(o.title)} <span style="font-size:0.75rem;font-weight:400;color:var(--text-muted);">at ${escHtml(o.company)}</span></div>
            <div class="search-result-sub">${escHtml(o.source_name)} · ${escHtml(o.work_mode)} · ${escHtml(o.salary_or_stipend)}</div>
          </div>
          <span style="font-size:0.8rem;color:var(--primary);font-weight:600;">View ↗</span>
        </div>
      `).join('');
    }

    container.innerHTML = html;
  } catch (e) {
    container.innerHTML = `<div class="empty-state" style="color:var(--danger);padding:20px;">⚠️ ${escHtml(e.message)}</div>`;
  }
}

// ══════════════════════════════════════════════════════════════
//  CAREER HUB: Live Jobs, Internships & Verified University Courses
// ══════════════════════════════════════════════════════════════

let careerState = {
  activeTab: 'all', // 'all' | 'recommended' | 'bookmarks'
  typeFilter: 'all',
  modeFilter: 'all',
  searchQuery: '',
  page: 1,
  limit: 18,
  cachedOpportunities: [],
  currentModalOpp: null
};

let careerSearchTimeout = null;

async function loadCareerHub() {
  // 1. Fetch real-time metrics
  try {
    const stats = await apiFetch('/career/stats');
    if (stats) {
      const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      setEl('cstat-total', stats.total || 0);
      setEl('cstat-jobs', stats.jobs || 0);
      setEl('cstat-internships', stats.internships || 0);
      setEl('cstat-courses', stats.courses || 0);
      setEl('cstat-remote', stats.remote || 0);
    }
  } catch (e) {
    console.warn('Could not load career stats:', e);
  }

  // 2. Fetch opportunities
  await fetchCareerOpportunities();
}

async function fetchCareerOpportunities() {
  const grid = document.getElementById('career-grid');
  const pagination = document.getElementById('career-pagination');
  if (!grid) return;

  grid.innerHTML = '<div class="loading-overlay" style="grid-column:1/-1;"><div class="spinner"></div></div>';

  try {
    let items = [];

    if (careerState.activeTab === 'recommended') {
      const data = await apiFetch('/career/recommendations');
      items = data.recommendations || [];
      if (pagination) pagination.style.display = 'none';
    } else if (careerState.activeTab === 'bookmarks') {
      const data = await apiFetch('/career/bookmarks');
      items = data.bookmarks || [];
      if (pagination) pagination.style.display = 'none';
    } else {
      const params = new URLSearchParams({
        page: careerState.page,
        limit: careerState.limit
      });
      if (careerState.typeFilter !== 'all') params.set('type', careerState.typeFilter);
      if (careerState.modeFilter !== 'all') params.set('work_mode', careerState.modeFilter);
      if (careerState.searchQuery) params.set('q', careerState.searchQuery);

      const data = await apiFetch(`/career/opportunities?${params.toString()}`);
      items = data.opportunities || [];

      if (pagination) {
        pagination.style.display = data.total > careerState.limit ? 'flex' : 'none';
        const pageInfo = document.getElementById('career-page-info');
        if (pageInfo) pageInfo.textContent = `Page ${data.page} of ${Math.ceil(data.total / careerState.limit) || 1} (${data.total} listings)`;
        const btnPrev = document.getElementById('btn-career-prev');
        const btnNext = document.getElementById('btn-career-next');
        if (btnPrev) btnPrev.disabled = data.page <= 1;
        if (btnNext) btnNext.disabled = !data.has_more;
      }
    }

    careerState.cachedOpportunities = items;
    renderCareerGrid(items);
  } catch (err) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1;padding:40px 20px;">
        <div class="empty-icon">⚠️</div>
        <h3>Failed to load opportunities</h3>
        <p style="color:var(--text-muted);font-size:0.85rem;">${escHtml(err.message)}</p>
        <button class="btn btn-secondary btn-sm" onclick="fetchCareerOpportunities()" style="margin-top:12px;">Retry</button>
      </div>
    `;
  }
}

function renderCareerGrid(items) {
  const grid = document.getElementById('career-grid');
  if (!grid) return;

  if (!items || items.length === 0) {
    let emptyMsg = 'No opportunities match your current filters.';
    if (careerState.activeTab === 'bookmarks') emptyMsg = 'You have not saved any opportunities yet. Click the 🔖 icon on any job or course to save it here!';
    if (careerState.activeTab === 'recommended') emptyMsg = 'Add your skills in Edit Profile to get customized role recommendations!';

    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1;padding:40px 20px;">
        <div class="empty-icon">${careerState.activeTab === 'bookmarks' ? '🔖' : '💼'}</div>
        <h3>No opportunities found</h3>
        <p style="color:var(--text-muted);font-size:0.85rem;">${emptyMsg}</p>
        ${careerState.activeTab !== 'all' ? `<button class="btn btn-secondary btn-sm" onclick="switchCareerTab('all')" style="margin-top:12px;">Browse All Opportunities</button>` : ''}
      </div>
    `;
    return;
  }

  grid.innerHTML = items.map(item => {
    const isJob = item.type === 'job';
    const isIntern = item.type === 'internship';
    const isCourse = item.type === 'course';

    const typeBadge = isCourse
      ? '<span class="badge" style="background:#fef3c7;color:#b45309;font-weight:700;">🎓 Course</span>'
      : (isIntern
        ? '<span class="badge" style="background:#ecfdf5;color:#047857;font-weight:700;">🚀 Internship</span>'
        : '<span class="badge" style="background:#eff6ff;color:#1d4ed8;font-weight:700;">💼 Job</span>');

    const modeBadge = item.work_mode === 'remote'
      ? '<span class="badge" style="background:#f5f3ff;color:#6d28d9;font-weight:600;">🌐 Remote</span>'
      : (item.work_mode === 'hybrid'
        ? '<span class="badge" style="background:#f1f5f9;color:#475569;font-weight:600;">🏢 Hybrid</span>'
        : '<span class="badge" style="background:#f1f5f9;color:#475569;font-weight:600;">📍 Onsite</span>');

    const skills = Array.isArray(item.required_skills) ? item.required_skills : [];
    const skillsHtml = skills.slice(0, 4).map(s => `
      <span style="font-size:0.72rem;background:var(--bg);border:1px solid var(--border);padding:2px 7px;border-radius:4px;color:var(--text-muted);">${escHtml(s)}</span>
    `).join('');

    const matchBadge = item.match_score ? `
      <span class="badge" style="background:#ecfdf5;color:#059669;font-weight:700;border:1px solid rgba(16,185,129,0.3);font-size:0.72rem;" title="Personalized match based on your skills">
        ⚡ ${item.match_score}% Match
      </span>
    ` : '';

    const applyLabel = isCourse ? 'Enroll Now ↗' : 'Apply Now ↗';
    const bookmarkActive = item.is_bookmarked;

    return `
      <div class="card career-card" style="display:flex;flex-direction:column;justify-content:space-between;padding:16px 18px;position:relative;border:1px solid var(--border);transition:transform 0.15s ease, box-shadow 0.15s ease;">
        <div>
          <!-- Top Row: Source & Type & Bookmark -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              ${typeBadge}
              ${modeBadge}
              ${matchBadge}
            </div>
            <button class="btn btn-ghost btn-sm" onclick="toggleCareerBookmark('${item.id}', this)" style="padding:3px 6px;font-size:1.1rem;color:${bookmarkActive ? '#eab308' : 'var(--text-muted)'};" title="${bookmarkActive ? 'Remove Bookmark' : 'Save Bookmark'}">
              ${bookmarkActive ? '★' : '☆'}
            </button>
          </div>

          <!-- Title & Company -->
          <h3 style="font-size:1.02rem;font-weight:700;line-height:1.35;margin-bottom:4px;cursor:pointer;" onclick="openCareerDetailModal('${item.id}')">
            ${escHtml(item.title)}
          </h3>
          <div style="font-size:0.84rem;color:var(--text-muted);font-weight:500;margin-bottom:10px;display:flex;align-items:center;gap:6px;">
            <span style="color:var(--primary);font-weight:600;">${escHtml(item.company)}</span>
            <span>·</span>
            <span>📍 ${escHtml(item.location || 'Remote')}</span>
          </div>

          <!-- Compensation & Eligibility -->
          <div style="background:var(--bg);border-radius:var(--radius-sm);padding:8px 10px;margin-bottom:12px;font-size:0.78rem;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
              <span style="color:var(--text-muted);">💰 Compensation:</span>
              <strong style="color:var(--text);">${escHtml(item.salary_or_stipend || 'Competitive')}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;">
              <span style="color:var(--text-muted);">🎓 Eligibility:</span>
              <span style="color:var(--text-muted);text-align:right;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(item.eligibility || 'College Students')}</span>
            </div>
          </div>

          <!-- Skills Chips -->
          ${skills.length > 0 ? `
            <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:12px;">
              ${skillsHtml}
              ${skills.length > 4 ? `<span style="font-size:0.7rem;color:var(--text-muted);align-self:center;">+${skills.length - 4}</span>` : ''}
            </div>
          ` : ''}
        </div>

        <!-- Card Footer -->
        <div style="border-top:1px solid var(--border);padding-top:12px;margin-top:6px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:0.72rem;color:var(--text-muted);">Source:</span>
            <span class="badge" style="background:var(--bg);border:1px solid var(--border);font-size:0.7rem;padding:2px 6px;">${escHtml(item.source_name)}</span>
          </div>

          <div style="display:flex;gap:6px;">
            <button class="btn btn-secondary btn-sm" onclick="trackCareerOpportunity('${item.id}', this)" title="Add directly to your Kanban Job Tracker" style="padding:4px 8px;font-size:0.78rem;">
              🎯 Track
            </button>
            <a href="${escHtml(item.apply_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="padding:4px 10px;font-size:0.78rem;">
              ${applyLabel}
            </a>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function setCareerTypeFilter(type) {
  careerState.typeFilter = type;
  careerState.page = 1;
  document.querySelectorAll('[data-career-type]').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-career-type') === type);
  });
  fetchCareerOpportunities();
}

function setCareerModeFilter(mode) {
  careerState.modeFilter = mode;
  careerState.page = 1;
  document.querySelectorAll('[data-career-mode]').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-career-mode') === mode);
  });
  fetchCareerOpportunities();
}

function switchCareerTab(tab) {
  careerState.activeTab = tab;
  careerState.page = 1;
  ['all', 'recommended', 'bookmarks'].forEach(t => {
    const btn = document.getElementById(`btn-career-tab-${t}`);
    if (btn) {
      btn.className = t === tab ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-ghost';
    }
  });
  fetchCareerOpportunities();
}

function onCareerSearchInput() {
  clearTimeout(careerSearchTimeout);
  careerSearchTimeout = setTimeout(() => {
    const input = document.getElementById('career-search-input');
    careerState.searchQuery = input ? input.value.trim() : '';
    careerState.page = 1;
    fetchCareerOpportunities();
  }, 300);
}

function changeCareerPage(delta) {
  careerState.page = Math.max(1, careerState.page + delta);
  fetchCareerOpportunities();
  const pageContainer = document.getElementById('page-career');
  if (pageContainer) pageContainer.scrollIntoView({ behavior: 'smooth' });
}

async function syncCareerHub() {
  const icon = document.getElementById('career-sync-icon');
  const btn = document.getElementById('btn-career-sync');
  if (icon) icon.textContent = '⏳';
  if (btn) btn.disabled = true;

  try {
    toast('Syncing with RemoteOK, Arbeitnow & open course catalogs...', 'info');
    const res = await apiFetch('/career/sync', { method: 'POST' });
    toast(`✅ Live Sync complete! RemoteOK: +${res.remoteok_count || 0}, Arbeitnow: +${res.arbeitnow_count || 0}`, 'success');
    await loadCareerHub();
  } catch (err) {
    toast(`Sync failed: ${err.message}`, 'error');
  } finally {
    if (icon) icon.textContent = '🔄';
    if (btn) btn.disabled = false;
  }
}

async function toggleCareerBookmark(oppId, btnEl) {
  try {
    const res = await apiFetch(`/career/opportunities/${oppId}/bookmark`, { method: 'POST' });
    const isSaved = res.bookmarked;
    if (btnEl) {
      btnEl.innerHTML = isSaved ? '★' : '☆';
      btnEl.style.color = isSaved ? '#eab308' : 'var(--text-muted)';
      btnEl.title = isSaved ? 'Remove Bookmark' : 'Save Bookmark';
    }
    toast(isSaved ? '🔖 Opportunity saved to bookmarks!' : 'Bookmark removed.', 'info');

    // If on bookmarks tab, refresh list
    if (careerState.activeTab === 'bookmarks') {
      fetchCareerOpportunities();
    }
  } catch (e) {
    toast(`Could not bookmark: ${e.message}`, 'error');
  }
}

async function trackCareerOpportunity(oppId, btnEl) {
  try {
    if (btnEl) btnEl.disabled = true;
    const res = await apiFetch(`/career/opportunities/${oppId}/track`, {
      method: 'POST',
      body: JSON.stringify({ notes: 'Tracked from Career Hub' })
    });
    toast('🎯 Added to your Kanban Application Tracker!', 'success');
  } catch (e) {
    toast(`Could not track: ${e.message}`, 'error');
  } finally {
    if (btnEl) btnEl.disabled = false;
  }
}

function openCareerDetailModal(oppId) {
  const opp = careerState.cachedOpportunities.find(o => o.id === oppId);
  const modal = document.getElementById('modal-career-detail');
  const body = document.getElementById('career-modal-body');
  const title = document.getElementById('career-modal-title');
  const badge = document.getElementById('career-modal-badge');
  const applyBtn = document.getElementById('btn-career-modal-apply');
  const bookmarkBtn = document.getElementById('btn-career-modal-bookmark');
  if (!modal || !body) return;

  careerState.currentModalOpp = opp;

  if (opp) {
    if (title) title.textContent = opp.title;
    if (badge) {
      badge.innerHTML = `<span class="badge" style="background:var(--bg-dark);font-size:0.75rem;">${escHtml(opp.company)}</span>`;
    }
    if (applyBtn) {
      applyBtn.href = opp.apply_url;
      applyBtn.textContent = opp.type === 'course' ? 'Enroll Directly on Official Site ↗' : 'Apply Directly on Official Portal ↗';
    }
    if (bookmarkBtn) {
      bookmarkBtn.textContent = opp.is_bookmarked ? '★ Saved' : '🔖 Bookmark';
      bookmarkBtn.style.color = opp.is_bookmarked ? '#eab308' : 'inherit';
    }

    const skills = Array.isArray(opp.required_skills) ? opp.required_skills : [];

    body.innerHTML = `
      <div style="margin-bottom:14px;padding:12px;background:var(--bg);border-radius:var(--radius-sm);border:1px solid var(--border);">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:0.83rem;">
          <div><strong style="color:var(--text-muted);">Company / Provider:</strong> ${escHtml(opp.company)}</div>
          <div><strong style="color:var(--text-muted);">Source Attribution:</strong> ${escHtml(opp.source_name)}</div>
          <div><strong style="color:var(--text-muted);">Work Mode:</strong> ${escHtml(opp.work_mode)} (${escHtml(opp.location)})</div>
          <div><strong style="color:var(--text-muted);">Compensation:</strong> ${escHtml(opp.salary_or_stipend || 'Competitive')}</div>
          <div><strong style="color:var(--text-muted);">Eligibility:</strong> ${escHtml(opp.eligibility || 'Open to all')}</div>
          <div><strong style="color:var(--text-muted);">Deadline:</strong> ${escHtml(opp.deadline || 'Rolling')}</div>
        </div>
      </div>

      ${skills.length > 0 ? `
        <div style="margin-bottom:14px;">
          <h4 style="font-size:0.85rem;margin-bottom:6px;color:var(--text-muted);text-transform:uppercase;">Required Skills & Concepts:</h4>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${skills.map(s => `<span class="badge" style="background:var(--bg);border:1px solid var(--border);padding:3px 8px;">${escHtml(s)}</span>`).join('')}
          </div>
        </div>
      ` : ''}

      <div>
        <h4 style="font-size:0.85rem;margin-bottom:6px;color:var(--text-muted);text-transform:uppercase;">Opportunity Overview:</h4>
        <div style="font-size:0.88rem;line-height:1.6;color:var(--text);white-space:pre-line;max-height:260px;overflow-y:auto;padding-right:6px;">
          ${escHtml(opp.description || 'No detailed description provided. Click the official apply link to view full specifications.')}
        </div>
      </div>
    `;
  }

  modal.classList.remove('hidden');
}

function toggleModalCareerBookmark() {
  if (!careerState.currentModalOpp) return;
  toggleCareerBookmark(careerState.currentModalOpp.id, null);
  const btn = document.getElementById('btn-career-modal-bookmark');
  careerState.currentModalOpp.is_bookmarked = !careerState.currentModalOpp.is_bookmarked;
  if (btn) {
    btn.textContent = careerState.currentModalOpp.is_bookmarked ? '★ Saved' : '🔖 Bookmark';
    btn.style.color = careerState.currentModalOpp.is_bookmarked ? '#eab308' : 'inherit';
  }
}

function trackModalCareerApp() {
  if (!careerState.currentModalOpp) return;
  const btn = document.getElementById('btn-career-modal-track');
  trackCareerOpportunity(careerState.currentModalOpp.id, btn);
}




