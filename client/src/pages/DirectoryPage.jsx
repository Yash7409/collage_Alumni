import React, { useState, useEffect } from 'react';
import { request } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Users, Search, UserPlus, Check, Clock, Building, MapPin, X } from 'lucide-react';

export default function DirectoryPage() {
  const { user, addToast } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [selectedUser, setSelectedUser] = useState(null);

  const loadDirectory = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (roleFilter !== 'all') params.set('role', roleFilter);
      if (branchFilter !== 'all') params.set('branch', branchFilter);

      const data = await request(`/users?${params.toString()}`);
      setUsers(Array.isArray(data) ? data : []);
    } catch (e) {
      addToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDirectory();
  }, [roleFilter, branchFilter]);

  const handleConnect = async (targetUserId) => {
    try {
      await request('/connections/request', {
        method: 'POST',
        body: JSON.stringify({ receiver_id: targetUserId })
      });
      setUsers(prev => prev.map(u => u.id === targetUserId ? { ...u, connection_status: 'pending' } : u));
      addToast('Connection request sent!', 'success');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
      <div style={{ marginBottom: '20px' }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: '800', letterSpacing: '-0.02em' }}>People Directory</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '4px' }}>
          Connect with current college students, seniors, and verified alumni working across top global companies.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="card" style={{ padding: '14px 18px', marginBottom: '20px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: '220px', position: 'relative' }}>
          <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '12px' }} />
          <input
            type="text"
            className="input"
            placeholder="Search by name, company, or skills..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && loadDirectory()}
            style={{ paddingLeft: '36px' }}
          />
        </div>

        <select
          className="select"
          value={roleFilter}
          onChange={e => setRoleFilter(e.target.value)}
          style={{ width: 'auto' }}
        >
          <option value="all">All Roles</option>
          <option value="alumni">Alumni Only</option>
          <option value="final">Final Year Students</option>
          <option value="pre_final">Pre-Final Year</option>
        </select>

        <button className="btn btn-primary btn-sm" onClick={loadDirectory}>
          Filter
        </button>
      </div>

      {/* Users Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '50px 0', color: 'var(--text-muted)' }}>
          Loading directory...
        </div>
      ) : users.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
          No members found matching your search.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
          {users.map(u => {
            const isMe = u.id === user?.id;
            const skills = Array.isArray(u.skills) ? u.skills : [];

            return (
              <div
                key={u.id}
                className="card card-hover"
                style={{ padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer' }}
                onClick={() => setSelectedUser(u)}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                    <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '1rem' }}>
                      {u.avatar_url ? (
                        <img src={u.avatar_url} alt={u.name} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                      ) : (
                        u.name?.charAt(0) || 'U'
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: '700', fontSize: '0.92rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {u.name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: '600' }}>
                        {u.current_role ? `${u.current_role} at ${u.current_company}` : u.branch}
                      </div>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.4', marginBottom: '12px', height: '36px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {u.bio || `Graduating Class of ${u.batch_year} · ${u.branch}`}
                  </p>

                  {skills.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '14px' }}>
                      {skills.slice(0, 3).map(s => (
                        <span key={s} style={{ fontSize: '0.7rem', padding: '2px 6px', background: 'var(--bg-subtle)', borderRadius: '4px', color: 'var(--text-muted)' }}>
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="badge" style={{ background: 'var(--bg-subtle)' }}>{u.role}</span>

                  {!isMe && (
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={(e) => { e.stopPropagation(); handleConnect(u.id); }}
                      disabled={u.connection_status === 'pending' || u.connection_status === 'accepted'}
                      style={{ fontSize: '0.75rem', padding: '3px 8px' }}
                    >
                      {u.connection_status === 'accepted' ? 'Connected' : (u.connection_status === 'pending' ? 'Pending' : '+ Connect')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* User Profile Modal */}
      {selectedUser && (
        <div className="modal-backdrop" onClick={() => setSelectedUser(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: '800' }}>Member Profile</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelectedUser(null)}>
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '20px' }}>
              <div style={{ display: 'flex', gap: '14px', alignItems: 'center', marginBottom: '16px' }}>
                <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '1.3rem' }}>
                  {selectedUser.name?.charAt(0)}
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: '800' }}>{selectedUser.name}</h3>
                  <div style={{ fontSize: '0.85rem', color: 'var(--primary)', fontWeight: '600' }}>
                    {selectedUser.current_role ? `${selectedUser.current_role} at ${selectedUser.current_company}` : selectedUser.branch}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Class of {selectedUser.batch_year} · {selectedUser.branch}</div>
                </div>
              </div>

              <div style={{ marginBottom: '16px' }}>
                <strong style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Bio</strong>
                <p style={{ fontSize: '0.88rem', lineHeight: '1.5' }}>{selectedUser.bio || 'No bio shared yet.'}</p>
              </div>

              {selectedUser.skills?.length > 0 && (
                <div>
                  <strong style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>Skills & Expertise</strong>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {(Array.isArray(selectedUser.skills) ? selectedUser.skills : []).map(s => (
                      <span key={s} className="badge" style={{ background: 'var(--bg-subtle)' }}>{s}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
