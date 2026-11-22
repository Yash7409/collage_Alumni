import React, { useState, useEffect } from 'react';
import { request } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Target,
  Plus,
  LayoutGrid,
  List,
  ExternalLink,
  Trash2,
  Edit2,
  X,
  CheckCircle2,
  Clock,
  Building
} from 'lucide-react';

const STAGES = [
  { id: 'applied', label: 'Applied', color: '#6366f1', icon: '📝' },
  { id: 'assessment', label: 'Assessment / OA', color: '#f59e0b', icon: '💻' },
  { id: 'interview', label: 'Interview', color: '#8b5cf6', icon: '🎤' },
  { id: 'offer', label: 'Offer Received', color: '#10b981', icon: '🎉' },
  { id: 'rejected', label: 'Archived / Rejected', color: '#ef4444', icon: '❌' }
];

export default function TrackerPage() {
  const { addToast } = useAuth();
  const [view, setView] = useState('kanban'); // 'kanban' | 'table'
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    company: '',
    role: '',
    type: 'internship',
    status: 'applied',
    location: '',
    salary_or_stipend: '',
    job_url: '',
    notes: ''
  });

  const loadApplications = async () => {
    setLoading(true);
    try {
      const data = await request('/tracker');
      setApplications(Array.isArray(data) ? data : []);
    } catch (e) {
      addToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApplications();
  }, []);

  const handleStageChange = async (appId, newStage) => {
    try {
      await request(`/tracker/${appId}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStage })
      });
      setApplications(prev => prev.map(a => a.id === appId ? { ...a, status: newStage } : a));
      addToast(`Moved application to ${newStage}!`, 'success');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  const handleDelete = async (appId) => {
    if (!window.confirm('Are you sure you want to delete this application?')) return;
    try {
      await request(`/tracker/${appId}`, { method: 'DELETE' });
      setApplications(prev => prev.filter(a => a.id !== appId));
      addToast('Application deleted.', 'info');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!formData.company.trim() || !formData.role.trim()) {
      addToast('Company and Role are required.', 'error');
      return;
    }
    try {
      const created = await request('/tracker', {
        method: 'POST',
        body: JSON.stringify(formData)
      });
      setApplications(prev => [created, ...prev]);
      setShowAddModal(false);
      setFormData({
        company: '',
        role: '',
        type: 'internship',
        status: 'applied',
        location: '',
        salary_or_stipend: '',
        job_url: '',
        notes: ''
      });
      addToast('Application added to pipeline!', 'success');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: '800', letterSpacing: '-0.02em' }}>Application Tracker</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '4px' }}>
            Manage your recruitment pipeline across stages with drag and drop flexibility.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ display: 'flex', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
            <button
              className={`btn btn-sm ${view === 'kanban' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setView('kanban')}
              style={{ gap: '4px' }}
            >
              <LayoutGrid size={14} /> Board
            </button>
            <button
              className={`btn btn-sm ${view === 'table' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setView('table')}
              style={{ gap: '4px' }}
            >
              <List size={14} /> Table
            </button>
          </div>

          <button className="btn btn-primary btn-sm" onClick={() => setShowAddModal(true)} style={{ gap: '6px' }}>
            <Plus size={15} /> Add Application
          </button>
        </div>
      </div>

      {/* Stage Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginBottom: '20px' }}>
        {STAGES.map(st => {
          const count = applications.filter(a => a.status === st.id).length;
          return (
            <div key={st.id} className="card" style={{ borderLeft: `3px solid ${st.color}`, padding: '12px 14px' }}>
              <div style={{ fontSize: '1.25rem', fontWeight: '800', color: st.color }}>{count}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '600', marginTop: '2px' }}>
                {st.icon} {st.label}
              </div>
            </div>
          );
        })}
      </div>

      {/* Kanban Board View */}
      {view === 'kanban' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', alignItems: 'flex-start' }}>
          {STAGES.map(stage => {
            const stageApps = applications.filter(a => a.status === stage.id);

            return (
              <div
                key={stage.id}
                style={{
                  background: 'var(--bg-subtle)',
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  flexDirection: 'column',
                  maxHeight: 'calc(100vh - 280px)',
                  overflow: 'hidden'
                }}
              >
                {/* Column Header */}
                <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700', fontSize: '0.84rem' }}>
                    <span>{stage.icon}</span>
                    <span>{stage.label}</span>
                  </div>
                  <span className="badge" style={{ background: 'var(--card)', color: stage.color, fontWeight: '700' }}>
                    {stageApps.length}
                  </span>
                </div>

                {/* Column Body */}
                <div style={{ padding: '10px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {stageApps.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '24px 10px', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                      No applications
                    </div>
                  ) : (
                    stageApps.map(app => (
                      <div
                        key={app.id}
                        className="card"
                        style={{
                          padding: '12px 14px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                          boxShadow: 'var(--shadow-xs)'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <div style={{ fontWeight: '700', fontSize: '0.88rem', color: 'var(--text)' }}>{app.role}</div>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => handleDelete(app.id)}
                            style={{ padding: '2px', color: 'var(--text-muted)' }}
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>

                        <div style={{ fontSize: '0.78rem', color: 'var(--primary)', fontWeight: '600' }}>
                          {app.company}
                        </div>

                        {app.location && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>📍 {app.location}</div>
                        )}

                        {app.salary_or_stipend && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>💰 {app.salary_or_stipend}</div>
                        )}

                        {/* Move Stage Selector */}
                        <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <select
                            className="select"
                            value={app.status}
                            onChange={(e) => handleStageChange(app.id, e.target.value)}
                            style={{ fontSize: '0.72rem', padding: '2px 6px', height: '24px' }}
                          >
                            {STAGES.map(s => (
                              <option key={s.id} value={s.id}>{s.label}</option>
                            ))}
                          </select>

                          {app.job_url && (
                            <a href={app.job_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)', fontSize: '0.75rem' }} title="Visit Job Posting">
                              <ExternalLink size={13} />
                            </a>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Table View */}
      {view === 'table' && (
        <div className="card" style={{ padding: '0', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ background: 'var(--bg-subtle)', borderBottom: '1px solid var(--border)' }}>
                <th style={{ padding: '12px 16px' }}>Company</th>
                <th style={{ padding: '12px 16px' }}>Role</th>
                <th style={{ padding: '12px 16px' }}>Type</th>
                <th style={{ padding: '12px 16px' }}>Status</th>
                <th style={{ padding: '12px 16px' }}>Location</th>
                <th style={{ padding: '12px 16px' }}>Applied Date</th>
                <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {applications.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    No applications tracked yet.
                  </td>
                </tr>
              ) : (
                applications.map(app => (
                  <tr key={app.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '12px 16px', fontWeight: '700' }}>{app.company}</td>
                    <td style={{ padding: '12px 16px' }}>{app.role}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span className="badge" style={{ background: 'var(--bg-subtle)' }}>{app.type}</span>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <select
                        className="select"
                        value={app.status}
                        onChange={(e) => handleStageChange(app.id, e.target.value)}
                        style={{ fontSize: '0.75rem', padding: '3px 8px', width: 'auto' }}
                      >
                        {STAGES.map(s => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                    </td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-muted)' }}>{app.location || '—'}</td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-muted)' }}>
                      {app.applied_date ? new Date(app.applied_date).toLocaleDateString() : '—'}
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleDelete(app.id)}
                        style={{ color: 'var(--danger)', padding: '4px' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Application Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: '800' }}>Add Application to Pipeline</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowAddModal(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreate} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Company *</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="e.g. Google, Microsoft, Postman"
                    value={formData.company}
                    onChange={e => setFormData({ ...formData, company: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Role *</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="e.g. SDE Intern, Frontend Dev"
                    value={formData.role}
                    onChange={e => setFormData({ ...formData, role: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Type</label>
                  <select
                    className="select"
                    value={formData.type}
                    onChange={e => setFormData({ ...formData, type: e.target.value })}
                  >
                    <option value="internship">Internship</option>
                    <option value="full_time">Full-Time</option>
                    <option value="contract">Contract</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Current Stage</label>
                  <select
                    className="select"
                    value={formData.status}
                    onChange={e => setFormData({ ...formData, status: e.target.value })}
                  >
                    {STAGES.map(s => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Job Posting URL</label>
                <input
                  type="url"
                  className="input"
                  placeholder="https://..."
                  value={formData.job_url}
                  onChange={e => setFormData({ ...formData, job_url: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Personal Notes</label>
                <textarea
                  className="textarea"
                  rows="2"
                  placeholder="Referral contact, round format, OA deadline..."
                  value={formData.notes}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
