import React, { useState, useEffect } from 'react';
import { request } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Shield, Check, X, Users, AlertCircle } from 'lucide-react';

export default function AdminPage() {
  const { user, addToast } = useAuth();
  const [pendingAlumni, setPendingAlumni] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadPending = async () => {
    setLoading(true);
    try {
      const data = await request('/users/admin/pending');
      setPendingAlumni(Array.isArray(data) ? data : []);
    } catch (e) {
      addToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPending();
  }, []);

  const handleApprove = async (id, name) => {
    try {
      await request(`/users/${id}/verify`, { method: 'PATCH' });
      setPendingAlumni(prev => prev.filter(u => u.id !== id));
      addToast(`Approved ${name} as verified alumni!`, 'success');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  const handleReject = async (id, name) => {
    if (!window.confirm(`Reject registration for ${name}?`)) return;
    try {
      await request(`/users/${id}`, { method: 'DELETE' });
      setPendingAlumni(prev => prev.filter(u => u.id !== id));
      addToast(`Rejected and removed ${name}.`, 'info');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  if (user?.role !== 'admin') {
    return (
      <div className="card" style={{ maxWidth: '600px', margin: '40px auto', textAlign: 'center', padding: '40px' }}>
        <AlertCircle size={36} color="var(--danger)" style={{ margin: '0 auto 12px' }} />
        <h2 style={{ fontSize: '1.2rem', fontWeight: '800' }}>Admin Authorization Required</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '6px' }}>
          This page is restricted to platform administrators. Log in with an admin account (e.g. admin@college.edu) to access this dashboard.
        </p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Shield size={24} color="#f59e0b" />
          <h1 style={{ fontSize: '1.6rem', fontWeight: '800', letterSpacing: '-0.02em' }}>Platform Administration</h1>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '4px' }}>
          Approve or reject pending alumni registrations and manage verified network status.
        </p>
      </div>

      <div className="card" style={{ padding: '20px' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '14px', display: 'flex', justifyContent: 'space-between' }}>
          <span>Pending Alumni Verification Queue</span>
          <span className="badge" style={{ background: 'var(--warning-subtle)', color: 'var(--warning)' }}>
            {pendingAlumni.length} Pending
          </span>
        </h3>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>Loading verification queue...</div>
        ) : pendingAlumni.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            🎉 All pending alumni registrations have been reviewed!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {pendingAlumni.map(alumnus => (
              <div
                key={alumnus.id}
                style={{
                  padding: '12px 16px',
                  background: 'var(--bg-subtle)',
                  borderRadius: 'var(--radius)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ fontWeight: '700', fontSize: '0.9rem' }}>{alumnus.name}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {alumnus.email} · Class of {alumnus.batch_year} · {alumnus.branch}
                  </div>
                  {alumnus.current_company && (
                    <div style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: '600', marginTop: '2px' }}>
                      Claimed: {alumnus.current_role} at {alumnus.current_company}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => handleApprove(alumnus.id, alumnus.name)}
                    style={{ background: '#10b981', gap: '4px' }}
                  >
                    <Check size={14} /> Approve
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleReject(alumnus.id, alumnus.name)}
                    style={{ color: '#ef4444', gap: '4px' }}
                  >
                    <X size={14} /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
