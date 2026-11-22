import React, { useState, useEffect, useRef } from 'react';
import { request } from '../services/api';
import { Search, X, Users, Briefcase, FileText, Share2, BookOpen, Building2 } from 'lucide-react';

export default function OmniboxModal({ isOpen, onClose, onNavigate }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setResults(null);
    }
  }, [isOpen]);

  // Global Ctrl+K / Escape listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
        else onClose(true); // Toggle
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Search debounce
  useEffect(() => {
    if (!query.trim() || query.trim().length < 2) {
      setResults(null);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await request(`/search?q=${encodeURIComponent(query)}&category=${category}`);
        setResults(data.results);
      } catch (e) {
        console.warn('Search error:', e);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query, category]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '640px' }}>
        {/* Search Input Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
          <Search size={18} color="var(--text-muted)" />
          <input
            ref={inputRef}
            type="text"
            className="input"
            placeholder="Search people, jobs, courses, posts, referrals, groups..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            style={{ border: 'none', boxShadow: 'none', padding: '0', fontSize: '0.95rem' }}
          />
          <button className="btn btn-ghost btn-sm" onClick={onClose} style={{ padding: '4px' }}>
            <X size={16} />
          </button>
        </div>

        {/* Category Pills */}
        <div style={{ display: 'flex', gap: '6px', padding: '10px 18px', borderBottom: '1px solid var(--border)', background: 'var(--bg-subtle)', overflowX: 'auto' }}>
          {[
            { id: 'all', label: 'All' },
            { id: 'users', label: 'People' },
            { id: 'opportunities', label: 'Jobs & Courses' },
            { id: 'posts', label: 'Posts' },
            { id: 'referrals', label: 'Referrals' },
            { id: 'groups', label: 'Groups' }
          ].map(cat => (
            <button
              key={cat.id}
              className={`chip ${category === cat.id ? 'active' : ''}`}
              onClick={() => setCategory(cat.id)}
              style={{ fontSize: '0.75rem', padding: '2px 10px' }}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Results Container */}
        <div style={{ padding: '14px 18px', overflowY: 'auto', maxHeight: '55vh' }}>
          {loading && (
            <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)' }}>
              Searching...
            </div>
          )}

          {!loading && !results && (
            <div style={{ textAlign: 'center', padding: '36px 0', color: 'var(--text-muted)' }}>
              <Search size={28} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
              <p style={{ fontSize: '0.85rem' }}>Type at least 2 characters to search across CampusConnect</p>
            </div>
          )}

          {!loading && results && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Opportunities */}
              {results.opportunities?.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px', letterSpacing: '0.04em' }}>
                    Career Hub ({results.opportunities.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {results.opportunities.map(opp => (
                      <div
                        key={opp.id}
                        className="card card-hover"
                        onClick={() => { onNavigate('career', opp.id); onClose(); }}
                        style={{ padding: '10px 14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{ width: '32px', height: '32px', borderRadius: '6px', background: 'var(--primary-subtle)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Briefcase size={16} />
                          </div>
                          <div>
                            <div style={{ fontWeight: '600', fontSize: '0.85rem' }}>{opp.title}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{opp.company} · {opp.source_name} · {opp.salary_or_stipend}</div>
                          </div>
                        </div>
                        <span className="badge" style={{ background: 'var(--bg-subtle)' }}>{opp.type}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* People */}
              {results.users?.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px', letterSpacing: '0.04em' }}>
                    People ({results.users.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {results.users.map(u => (
                      <div
                        key={u.id}
                        className="card card-hover"
                        onClick={() => { onNavigate('directory', u.id); onClose(); }}
                        style={{ padding: '10px 14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#4f46e5', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '0.75rem' }}>
                            {u.name?.charAt(0)}
                          </div>
                          <div>
                            <div style={{ fontWeight: '600', fontSize: '0.85rem' }}>{u.name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{u.current_role ? `${u.current_role} at ${u.current_company}` : u.branch}</div>
                          </div>
                        </div>
                        <span className="badge" style={{ background: 'var(--primary-subtle)', color: 'var(--primary)' }}>{u.role}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Posts */}
              {results.posts?.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px', letterSpacing: '0.04em' }}>
                    Posts ({results.posts.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {results.posts.map(p => (
                      <div
                        key={p.id}
                        className="card card-hover"
                        onClick={() => { onNavigate('feed', p.id); onClose(); }}
                        style={{ padding: '10px 14px', cursor: 'pointer' }}
                      >
                        <div style={{ fontWeight: '600', fontSize: '0.85rem' }}>{p.title}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>By {p.author_name} · {p.type}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Groups */}
              {results.groups?.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px', letterSpacing: '0.04em' }}>
                    Groups & Communities ({results.groups.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {results.groups.map(g => (
                      <div
                        key={g.id}
                        className="card card-hover"
                        onClick={() => { onNavigate('groups', g.id); onClose(); }}
                        style={{ padding: '10px 14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontSize: '1.2rem' }}>{g.icon || '🏛️'}</span>
                          <div>
                            <div style={{ fontWeight: '600', fontSize: '0.85rem' }}>{g.name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{g.members_count} members · {g.category}</div>
                          </div>
                        </div>
                        <span style={{ fontSize: '0.78rem', color: 'var(--primary)', fontWeight: '600' }}>Join →</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer info */}
        <div style={{ padding: '8px 18px', background: 'var(--bg-subtle)', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          <span>Tip: Press <kbd style={{ padding: '1px 5px', border: '1px solid var(--border)', borderRadius: '3px', background: 'var(--card)' }}>ESC</kbd> to exit</span>
          <span>Press <kbd style={{ padding: '1px 5px', border: '1px solid var(--border)', borderRadius: '3px', background: 'var(--card)' }}>Ctrl + K</kbd> to search anytime</span>
        </div>
      </div>
    </div>
  );
}
