import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { request } from '../services/api';
import {
  Briefcase,
  GraduationCap,
  Rocket,
  Globe,
  Search,
  Bookmark,
  ExternalLink,
  Target,
  RefreshCw,
  CheckCircle2,
  Sparkles,
  MapPin,
  Clock,
  DollarSign,
  X
} from 'lucide-react';

export default function CareerHubPage({ onNavigateToTracker }) {
  const { user, addToast } = useAuth();

  const [stats, setStats] = useState({ total: 0, jobs: 0, internships: 0, courses: 0, remote: 0 });
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Filters & State
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'recommended' | 'bookmarks'
  const [typeFilter, setTypeFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSkill, setSelectedSkill] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Detail Modal
  const [selectedOpp, setSelectedOpp] = useState(null);

  // Load stats
  const loadStats = useCallback(async () => {
    try {
      const data = await request('/career/stats');
      setStats(data);
    } catch (e) {
      console.warn('Could not load stats:', e);
    }
  }, []);

  // Fetch opportunities
  const fetchOpportunities = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'recommended') {
        const data = await request('/career/recommendations');
        setOpportunities(data.recommendations || []);
        setTotalCount(data.recommendations?.length || 0);
      } else if (activeTab === 'bookmarks') {
        const data = await request('/career/bookmarks');
        setOpportunities(data.bookmarks || []);
        setTotalCount(data.bookmarks?.length || 0);
      } else {
        const params = new URLSearchParams({
          page: page.toString(),
          limit: '18'
        });
        if (typeFilter !== 'all') params.set('type', typeFilter);
        if (modeFilter !== 'all') params.set('work_mode', modeFilter);
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        if (selectedSkill) params.set('skill', selectedSkill);

        const data = await request(`/career/opportunities?${params.toString()}`);
        setOpportunities(data.opportunities || []);
        setTotalCount(data.total || 0);
      }
    } catch (e) {
      console.warn('Could not fetch opportunities:', e);
      addToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [activeTab, typeFilter, modeFilter, searchQuery, selectedSkill, page, addToast]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    fetchOpportunities();
  }, [fetchOpportunities]);

  // Sync with live APIs
  const handleSync = async () => {
    setSyncing(true);
    try {
      addToast('Syncing with RemoteOK, Arbeitnow & open course catalogs...', 'info');
      const res = await request('/career/sync', { method: 'POST' });
      addToast(`Sync complete! RemoteOK: +${res.remoteok_count || 0}, Arbeitnow: +${res.arbeitnow_count || 0}`, 'success');
      loadStats();
      fetchOpportunities();
    } catch (e) {
      addToast(`Sync failed: ${e.message}`, 'error');
    } finally {
      setSyncing(false);
    }
  };

  // Bookmark toggle
  const handleBookmark = async (oppId, e) => {
    e?.stopPropagation();
    try {
      const res = await request(`/career/opportunities/${oppId}/bookmark`, { method: 'POST' });
      const isSaved = res.bookmarked;

      setOpportunities(prev => prev.map(o => o.id === oppId ? { ...o, is_bookmarked: isSaved } : o));
      if (selectedOpp && selectedOpp.id === oppId) {
        setSelectedOpp(prev => ({ ...prev, is_bookmarked: isSaved }));
      }

      addToast(isSaved ? 'Opportunity saved to bookmarks!' : 'Bookmark removed.', 'info');

      if (activeTab === 'bookmarks') {
        fetchOpportunities();
      }
    } catch (e) {
      addToast(`Bookmark failed: ${e.message}`, 'error');
    }
  };

  // 1-Click Track to Application Tracker
  const handleTrack = async (opp, e) => {
    e?.stopPropagation();
    try {
      await request(`/career/opportunities/${opp.id}/track`, {
        method: 'POST',
        body: JSON.stringify({ notes: `Tracked from Career Hub (${opp.source_name})` })
      });
      addToast(`Added "${opp.title}" to your Application Tracker!`, 'success');
    } catch (e) {
      addToast(`Could not track: ${e.message}`, 'error');
    }
  };

  const quickSkills = ['React', 'Node.js', 'Python', 'DSA', 'TypeScript', 'Cloud', 'Machine Learning', 'SQL'];

  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', marginBottom: '20px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ fontSize: '1.6rem', fontWeight: '800', letterSpacing: '-0.02em' }}>Career Hub</h1>
            <span className="badge" style={{ background: 'var(--success-subtle)', color: 'var(--success)', fontWeight: '700', fontSize: '0.75rem' }}>
              Live & Verified
            </span>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '4px' }}>
            Genuine tech jobs, internships & university courses aggregated directly from official sources and APIs. Zero fabricated postings.
          </p>
        </div>

        <button
          className="btn btn-secondary btn-sm"
          onClick={handleSync}
          disabled={syncing}
          style={{ gap: '8px' }}
        >
          <RefreshCw size={14} className={syncing ? 'spin' : ''} />
          {syncing ? 'Syncing APIs...' : 'Refresh Live API Listings'}
        </button>
      </div>

      {/* Metrics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <div className="card" style={{ borderLeft: '3px solid #6366f1', padding: '14px 16px' }}>
          <div style={{ fontSize: '1.4rem', fontWeight: '800', color: '#6366f1' }}>{stats.total || 0}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: '600' }}>🌐 Total Active Opportunities</div>
        </div>
        <div className="card" style={{ borderLeft: '3px solid #0ea5e9', padding: '14px 16px' }}>
          <div style={{ fontSize: '1.4rem', fontWeight: '800', color: '#0ea5e9' }}>{stats.jobs || 0}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: '600' }}>💼 Tech Jobs</div>
        </div>
        <div className="card" style={{ borderLeft: '3px solid #10b981', padding: '14px 16px' }}>
          <div style={{ fontSize: '1.4rem', fontWeight: '800', color: '#10b981' }}>{stats.internships || 0}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: '600' }}>🚀 Student Internships</div>
        </div>
        <div className="card" style={{ borderLeft: '3px solid #f59e0b', padding: '14px 16px' }}>
          <div style={{ fontSize: '1.4rem', fontWeight: '800', color: '#d97706' }}>{stats.courses || 0}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: '600' }}>🎓 Verified Courses</div>
        </div>
        <div className="card" style={{ borderLeft: '3px solid #8b5cf6', padding: '14px 16px' }}>
          <div style={{ fontSize: '1.4rem', fontWeight: '800', color: '#7c3aed' }}>{stats.remote || 0}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: '600' }}>🏠 Remote Roles</div>
        </div>
      </div>

      {/* Search & Multi-Filters Toolbar */}
      <div className="card" style={{ padding: '16px 20px', marginBottom: '20px' }}>
        {/* Top search & Tab Switcher */}
        <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '14px' }}>
          <div style={{ flex: 1, minWidth: '260px', position: 'relative' }}>
            <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '12px' }} />
            <input
              type="text"
              className="input"
              placeholder="Search by role, company, or skills (e.g. React, Python, Remote, Intern)..."
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setPage(1); }}
              style={{ paddingLeft: '36px' }}
            />
          </div>

          <div style={{ display: 'flex', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
            <button
              className={`btn btn-sm ${activeTab === 'all' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => { setActiveTab('all'); setPage(1); }}
            >
              Explore All
            </button>
            <button
              className={`btn btn-sm ${activeTab === 'recommended' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => { setActiveTab('recommended'); setPage(1); }}
              style={{ gap: '4px' }}
            >
              <Sparkles size={13} /> For You
            </button>
            <button
              className={`btn btn-sm ${activeTab === 'bookmarks' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => { setActiveTab('bookmarks'); setPage(1); }}
              style={{ gap: '4px' }}
            >
              <Bookmark size={13} /> Saved
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Type:</span>
          {['all', 'job', 'internship', 'course'].map(t => (
            <button
              key={t}
              className={`chip ${typeFilter === t ? 'active' : ''}`}
              onClick={() => { setTypeFilter(t); setPage(1); }}
              style={{ textTransform: 'capitalize' }}
            >
              {t === 'all' ? 'All Types' : (t === 'job' ? '💼 Jobs' : (t === 'internship' ? '🚀 Internships' : '🎓 Courses'))}
            </button>
          ))}

          <span style={{ fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-muted)', marginLeft: '12px' }}>Mode:</span>
          {['all', 'remote', 'hybrid'].map(m => (
            <button
              key={m}
              className={`chip ${modeFilter === m ? 'active' : ''}`}
              onClick={() => { setModeFilter(m); setPage(1); }}
              style={{ textTransform: 'capitalize' }}
            >
              {m === 'all' ? 'All Modes' : (m === 'remote' ? '🌐 Remote' : '🏢 Hybrid/Onsite')}
            </button>
          ))}

          {selectedSkill && (
            <button
              className="chip active"
              onClick={() => setSelectedSkill('')}
              style={{ marginLeft: 'auto', background: 'var(--card)', color: 'var(--text)', borderColor: 'var(--primary)' }}
            >
              Filter: {selectedSkill} <X size={12} />
            </button>
          )}
        </div>

        {/* Quick Skill Tags */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', marginTop: '10px' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: '600' }}>Popular Skills:</span>
          {quickSkills.map(s => (
            <span
              key={s}
              onClick={() => { setSelectedSkill(prev => prev === s ? '' : s); setPage(1); }}
              style={{
                fontSize: '0.72rem',
                padding: '2px 8px',
                borderRadius: '4px',
                background: selectedSkill === s ? 'var(--primary-subtle)' : 'var(--bg-subtle)',
                color: selectedSkill === s ? 'var(--primary)' : 'var(--text-muted)',
                border: '1px solid var(--border)',
                cursor: 'pointer',
                fontWeight: selectedSkill === s ? '700' : '500'
              }}
            >
              {s}
            </span>
          ))}
        </div>
      </div>

      {/* Grid of Opportunities */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
          <div className="spinner" style={{ margin: '0 auto 12px' }} />
          Loading opportunities...
        </div>
      ) : opportunities.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '50px 20px', color: 'var(--text-muted)' }}>
          <Briefcase size={36} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
          <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text)', marginBottom: '4px' }}>No opportunities found</h3>
          <p style={{ fontSize: '0.85rem' }}>
            {activeTab === 'bookmarks'
              ? 'You have not saved any bookmarks yet. Click the bookmark icon on any job or course to save it.'
              : 'Try broadening your search keywords or switching filters.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px' }}>
          {opportunities.map(opp => {
            const isCourse = opp.type === 'course';
            const isIntern = opp.type === 'internship';

            return (
              <div
                key={opp.id}
                className="card card-hover"
                onClick={() => setSelectedOpp(opp)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  padding: '18px 20px',
                  cursor: 'pointer',
                  position: 'relative'
                }}
              >
                <div>
                  {/* Top Bar: Badges & Bookmark */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span
                        className="badge"
                        style={{
                          background: isCourse ? 'var(--warning-subtle)' : (isIntern ? 'var(--success-subtle)' : 'var(--primary-subtle)'),
                          color: isCourse ? 'var(--warning)' : (isIntern ? 'var(--success)' : 'var(--primary)'),
                          fontWeight: '700'
                        }}
                      >
                        {isCourse ? '🎓 Course' : (isIntern ? '🚀 Internship' : '💼 Full-Time')}
                      </span>

                      <span className="badge" style={{ background: 'var(--bg-subtle)', color: 'var(--text-muted)' }}>
                        {opp.work_mode === 'remote' ? '🌐 Remote' : (opp.work_mode === 'hybrid' ? '🏢 Hybrid' : '📍 Onsite')}
                      </span>

                      {opp.match_score && (
                        <span className="badge" style={{ background: 'var(--success-subtle)', color: 'var(--success)', fontWeight: '700' }}>
                          ⚡ {opp.match_score}% Match
                        </span>
                      )}
                    </div>

                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={(e) => handleBookmark(opp.id, e)}
                      style={{ padding: '4px', color: opp.is_bookmarked ? '#eab308' : 'var(--text-muted)' }}
                      title={opp.is_bookmarked ? 'Saved to Bookmarks' : 'Save Bookmark'}
                    >
                      <Bookmark size={16} fill={opp.is_bookmarked ? '#eab308' : 'none'} />
                    </button>
                  </div>

                  {/* Title & Company */}
                  <h3 style={{ fontSize: '1.02rem', fontWeight: '700', lineHeight: '1.35', marginBottom: '4px', color: 'var(--text)' }}>
                    {opp.title}
                  </h3>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', fontWeight: '600', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: 'var(--primary)' }}>{opp.company}</span>
                    <span>·</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      <MapPin size={12} /> {opp.location}
                    </span>
                  </div>

                  {/* Compensation & Eligibility Box */}
                  <div style={{ background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)', padding: '8px 12px', marginBottom: '12px', fontSize: '0.78rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Compensation:</span>
                      <strong style={{ color: 'var(--text)' }}>{opp.salary_or_stipend || 'Competitive'}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Eligibility:</span>
                      <span style={{ color: 'var(--text-muted)', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {opp.eligibility || 'College Students'}
                      </span>
                    </div>
                  </div>

                  {/* Required Skills */}
                  {opp.required_skills?.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '14px' }}>
                      {opp.required_skills.slice(0, 4).map(s => (
                        <span key={s} style={{ fontSize: '0.72rem', background: 'var(--card)', border: '1px solid var(--border)', padding: '2px 6px', borderRadius: '4px', color: 'var(--text-muted)' }}>
                          {s}
                        </span>
                      ))}
                      {opp.required_skills.length > 4 && (
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', alignSelf: 'center' }}>
                          +{opp.required_skills.length - 4}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Via <strong style={{ color: 'var(--text)' }}>{opp.source_name}</strong>
                  </div>

                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={(e) => handleTrack(opp, e)}
                      title="Add to Kanban Application Tracker"
                      style={{ padding: '4px 8px', fontSize: '0.78rem' }}
                    >
                      <Target size={13} /> Track
                    </button>

                    <a
                      href={opp.apply_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary btn-sm"
                      onClick={e => e.stopPropagation()}
                      style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                    >
                      {isCourse ? 'Enroll ↗' : 'Apply ↗'}
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {activeTab === 'all' && totalCount > 18 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginTop: '28px' }}>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page <= 1}
          >
            ← Previous
          </button>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Page {page} of {Math.ceil(totalCount / 18)} ({totalCount} opportunities)
          </span>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setPage(p => p + 1)}
            disabled={page >= Math.ceil(totalCount / 18)}
          >
            Next →
          </button>
        </div>
      )}

      {/* Detail Modal */}
      {selectedOpp && (
        <div className="modal-backdrop" onClick={() => setSelectedOpp(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '640px' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h2 style={{ fontSize: '1.15rem', fontWeight: '800' }}>{selectedOpp.title}</h2>
                <div style={{ fontSize: '0.84rem', color: 'var(--primary)', fontWeight: '600', marginTop: '2px' }}>
                  {selectedOpp.company} · {selectedOpp.location}
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelectedOpp(null)}>
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '18px 20px', overflowY: 'auto', maxHeight: '60vh' }}>
              {/* Metadata Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', padding: '12px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius)', marginBottom: '16px', fontSize: '0.82rem' }}>
                <div><span style={{ color: 'var(--text-muted)' }}>Source:</span> <strong>{selectedOpp.source_name}</strong></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Work Mode:</span> <strong>{selectedOpp.work_mode}</strong></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Compensation:</span> <strong>{selectedOpp.salary_or_stipend || 'Competitive'}</strong></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Deadline:</span> <strong>{selectedOpp.deadline || 'Rolling'}</strong></div>
                <div style={{ gridColumn: '1/-1' }}><span style={{ color: 'var(--text-muted)' }}>Eligibility:</span> <strong>{selectedOpp.eligibility}</strong></div>
              </div>

              {/* Skills */}
              {selectedOpp.required_skills?.length > 0 && (
                <div style={{ marginBottom: '16px' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '6px' }}>
                    Required Skills & Concepts:
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {selectedOpp.required_skills.map(s => (
                      <span key={s} className="badge" style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: '3px 8px' }}>
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Description */}
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '6px' }}>
                  Overview & Details:
                </div>
                <div style={{ fontSize: '0.88rem', lineHeight: '1.6', whiteSpace: 'pre-line', color: 'var(--text)' }}>
                  {selectedOpp.description || 'No extended description available. Click the official apply button below to view the original portal listing.'}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div style={{ padding: '14px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={(e) => handleBookmark(selectedOpp.id, e)}
                  style={{ color: selectedOpp.is_bookmarked ? '#eab308' : 'inherit' }}
                >
                  <Bookmark size={14} fill={selectedOpp.is_bookmarked ? '#eab308' : 'none'} />
                  {selectedOpp.is_bookmarked ? 'Saved' : 'Bookmark'}
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={(e) => handleTrack(selectedOpp, e)}
                >
                  <Target size={14} /> Add to Tracker
                </button>
              </div>

              <a
                href={selectedOpp.apply_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-sm"
              >
                Official Apply Link ↗
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
