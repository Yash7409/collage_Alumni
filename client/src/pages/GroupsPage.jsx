import React, { useState, useEffect } from 'react';
import { request } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Building2, Users, MessageSquare, Send, ArrowLeft, Check, Sparkles } from 'lucide-react';

export default function GroupsPage() {
  const { user, addToast } = useAuth();
  const [groups, setGroups] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [discussions, setDiscussions] = useState([]);
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);

  // New discussion post
  const [threadTitle, setThreadTitle] = useState('');
  const [threadContent, setThreadContent] = useState('');
  const [posting, setPosting] = useState(false);

  const loadGroups = async () => {
    setLoading(true);
    try {
      const data = await request(`/groups?category=${category}`);
      setGroups(Array.isArray(data) ? data : []);
    } catch (e) {
      addToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGroups();
  }, [category]);

  const openGroup = async (group) => {
    setSelectedGroup(group);
    try {
      const threads = await request(`/groups/${group.id}/discussions`);
      setDiscussions(Array.isArray(threads) ? threads : []);
    } catch (e) {
      console.warn('Could not load group threads:', e);
    }
  };

  const handlePostDiscussion = async (e) => {
    e.preventDefault();
    if (!threadTitle.trim() || !threadContent.trim()) return;
    setPosting(true);
    try {
      const newPost = await request(`/groups/${selectedGroup.id}/discussions`, {
        method: 'POST',
        body: JSON.stringify({ title: threadTitle, content: threadContent, type: 'general' })
      });
      setDiscussions(prev => [newPost, ...prev]);
      setThreadTitle('');
      setThreadContent('');
      addToast('Discussion thread created!', 'success');
    } catch (e) {
      addToast(e.message, 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleJoin = async (group, e) => {
    e?.stopPropagation();
    try {
      const res = await request(`/groups/${group.id}/join`, { method: 'POST' });
      const isMember = res.joined;
      setGroups(prev => prev.map(g => g.id === group.id ? { ...g, is_member: isMember, members_count: isMember ? g.members_count + 1 : Math.max(0, g.members_count - 1) } : g));
      if (selectedGroup && selectedGroup.id === group.id) {
        setSelectedGroup(prev => ({ ...prev, is_member: isMember }));
      }
      addToast(isMember ? `Joined ${group.name}!` : `Left ${group.name}.`, 'info');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  if (selectedGroup) {
    return (
      <div style={{ maxWidth: '840px', margin: '0 auto' }}>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => setSelectedGroup(null)}
          style={{ marginBottom: '14px', gap: '6px' }}
        >
          <ArrowLeft size={15} /> Back to All Communities
        </button>

        {/* Group Hero Banner */}
        <div className="card" style={{ padding: '24px', marginBottom: '20px', background: selectedGroup.cover_gradient || 'var(--card)', color: '#fff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <span style={{ fontSize: '2.4rem' }}>{selectedGroup.icon || '🏛️'}</span>
              <div>
                <h1 style={{ fontSize: '1.4rem', fontWeight: '800', color: '#fff' }}>{selectedGroup.name}</h1>
                <p style={{ opacity: 0.9, fontSize: '0.88rem', marginTop: '4px', maxWidth: '580px' }}>
                  {selectedGroup.description}
                </p>
                <div style={{ display: 'flex', gap: '10px', marginTop: '10px', fontSize: '0.78rem', opacity: 0.85 }}>
                  <span>👥 {selectedGroup.members_count} members</span>
                  <span>·</span>
                  <span style={{ textTransform: 'capitalize' }}>Category: {selectedGroup.category}</span>
                </div>
              </div>
            </div>

            <button
              className="btn btn-secondary btn-sm"
              onClick={(e) => handleJoin(selectedGroup, e)}
              style={{ background: '#fff', color: '#0f172a' }}
            >
              {selectedGroup.is_member ? 'Joined ✓' : 'Join Community'}
            </button>
          </div>
        </div>

        {/* Post in group */}
        <div className="card" style={{ padding: '16px 20px', marginBottom: '20px' }}>
          <h3 style={{ fontSize: '0.9rem', fontWeight: '700', marginBottom: '10px' }}>Start a Discussion in this Community</h3>
          <form onSubmit={handlePostDiscussion} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <input
              className="input"
              placeholder="Topic / Question Title..."
              value={threadTitle}
              onChange={e => setThreadTitle(e.target.value)}
              required
            />
            <textarea
              className="textarea"
              rows="2"
              placeholder="Share updates, doubts, or announcements..."
              value={threadContent}
              onChange={e => setThreadContent(e.target.value)}
              required
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary btn-sm" disabled={posting} style={{ gap: '6px' }}>
                <Send size={13} /> {posting ? 'Posting...' : 'Post Thread'}
              </button>
            </div>
          </form>
        </div>

        {/* Discussions List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {discussions.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
              No discussions in this group yet. Be the first to start a thread!
            </div>
          ) : (
            discussions.map(t => (
              <div key={t.id} className="card" style={{ padding: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <h4 style={{ fontWeight: '700', fontSize: '0.95rem' }}>{t.title}</h4>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {t.created_at ? new Date(t.created_at).toLocaleDateString() : 'Recent'}
                  </span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text)', whiteSpace: 'pre-line', lineHeight: '1.5' }}>
                  {t.content}
                </p>
                <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid var(--border)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  By {t.author_name} ({t.author_role})
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
      <div style={{ marginBottom: '20px' }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: '800', letterSpacing: '-0.02em' }}>Branch & Batch Communities</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '4px' }}>
          Department circles, graduating batches, and technical interest groups.
        </p>
      </div>

      {/* Category Pills */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
        {[
          { id: 'all', label: 'All Communities' },
          { id: 'branch', label: '🏛️ Departments' },
          { id: 'batch', label: '🎓 Batches' },
          { id: 'placement', label: '💼 Placement & OA' },
          { id: 'interest', label: '⚡ Dev & Open Source' }
        ].map(cat => (
          <button
            key={cat.id}
            className={`chip ${category === cat.id ? 'active' : ''}`}
            onClick={() => setCategory(cat.id)}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Groups Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '50px 0', color: 'var(--text-muted)' }}>
          Loading communities...
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
          {groups.map(group => (
            <div
              key={group.id}
              className="card card-hover"
              onClick={() => openGroup(group)}
              style={{
                padding: '20px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                  <span style={{ fontSize: '1.8rem' }}>{group.icon || '🏛️'}</span>
                  <span className="badge" style={{ background: 'var(--bg-subtle)' }}>
                    {group.category}
                  </span>
                </div>

                <h3 style={{ fontSize: '1.05rem', fontWeight: '700', marginBottom: '6px' }}>{group.name}</h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: '1.5', marginBottom: '14px' }}>
                  {group.description}
                </p>
              </div>

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  👥 {group.members_count} members
                </span>

                <button
                  className="btn btn-secondary btn-sm"
                  onClick={(e) => handleJoin(group, e)}
                  style={{ fontSize: '0.75rem', padding: '3px 8px' }}
                >
                  {group.is_member ? 'Joined ✓' : 'Join Group'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
