import React, { useState, useEffect } from 'react';
import { request } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { BookOpen, ThumbsUp, ExternalLink, Plus, X } from 'lucide-react';

export default function ResourcesPage() {
  const { user, addToast } = useAuth();
  const [resources, setResources] = useState([]);
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCat, setNewCat] = useState('interview');
  const [newUrl, setNewUrl] = useState('');

  const loadResources = async () => {
    setLoading(true);
    try {
      const data = await request(`/resources?category=${category}`);
      setResources(Array.isArray(data) ? data : []);
    } catch (e) {
      addToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResources();
  }, [category]);

  const handleUpvote = async (id) => {
    try {
      const res = await request(`/resources/${id}/upvote`, { method: 'POST' });
      setResources(prev => prev.map(r => r.id === id ? { ...r, upvotes: res.upvotes || r.upvotes + 1 } : r));
      addToast('Upvoted resource!', 'success');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrl.trim()) return;
    try {
      const created = await request('/resources', {
        method: 'POST',
        body: JSON.stringify({ title: newTitle, description: newDesc, category: newCat, url: newUrl })
      });
      setResources(prev => [created, ...prev]);
      setShowAddModal(false);
      setNewTitle('');
      setNewDesc('');
      setNewUrl('');
      addToast('Resource shared with campus!', 'success');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: '800', letterSpacing: '-0.02em' }}>Community Resources</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '4px' }}>
            Curated placement sheets, DSA notes, resume templates, and tech roadmaps.
          </p>
        </div>

        <button className="btn btn-primary btn-sm" onClick={() => setShowAddModal(true)} style={{ gap: '6px' }}>
          <Plus size={15} /> Share Resource
        </button>
      </div>

      {/* Categories */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
        {[
          { id: 'all', label: 'All Resources' },
          { id: 'interview', label: '🎤 Interview Prep' },
          { id: 'roadmap', label: '🗺️ Roadmaps' },
          { id: 'resume', label: '📄 Resume Tips' },
          { id: 'other', label: '📚 Guides' }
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

      {/* Resources Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>Loading resources...</div>
      ) : resources.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
          No resources shared under this category yet.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
          {resources.map(res => (
            <div key={res.id} className="card card-hover" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span className="badge" style={{ background: 'var(--bg-subtle)' }}>{res.category}</span>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleUpvote(res.id)}
                    style={{ gap: '4px', padding: '2px 6px' }}
                  >
                    <ThumbsUp size={13} /> {res.upvotes || 0}
                  </button>
                </div>

                <h3 style={{ fontSize: '1.02rem', fontWeight: '700', marginBottom: '6px' }}>{res.title}</h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: '1.45', marginBottom: '14px' }}>
                  {res.description}
                </p>
              </div>

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Shared by {res.author_name}</span>
                <a href={res.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm" style={{ padding: '4px 10px', fontSize: '0.78rem' }}>
                  Open Link ↗
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: '800' }}>Share a Learning Resource</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowAddModal(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreate} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Title *</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. Striver SDE Sheet Cheat Code Solutions"
                  value={newTitle}
                  onChange={e => setNewTitle(e.target.value)}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Category</label>
                <select
                  className="select"
                  value={newCat}
                  onChange={e => setNewCat(e.target.value)}
                >
                  <option value="interview">Interview Prep</option>
                  <option value="roadmap">Roadmaps</option>
                  <option value="resume">Resume Guide</option>
                  <option value="other">General</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>URL Link *</label>
                <input
                  type="url"
                  className="input"
                  placeholder="https://..."
                  value={newUrl}
                  onChange={e => setNewUrl(e.target.value)}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Description</label>
                <textarea
                  className="textarea"
                  rows="2"
                  placeholder="Why is this resource useful?"
                  value={newDesc}
                  onChange={e => setNewDesc(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Publish Resource
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
