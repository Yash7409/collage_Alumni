import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { request } from '../services/api';
import { Search, Bell, Sun, Moon, Menu, LogOut, Shield, User as UserIcon, Check } from 'lucide-react';

export default function Navbar({ onOpenSearch, onToggleMobileSidebar, onNavigate }) {
  const { user, theme, toggleTheme, unreadNotifs, logout, pollNotifications } = useAuth();
  const [showNotifs, setShowNotifs] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const notifRef = useRef(null);

  // Close notifications dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifs(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleOpenNotifs = async () => {
    setShowNotifs(prev => !prev);
    if (!showNotifs) {
      try {
        const list = await request('/notifications');
        setNotifications(list || []);
      } catch (e) {
        console.warn('Could not load notifications:', e);
      }
    }
  };

  const markAllRead = async () => {
    try {
      await request('/notifications/read-all', { method: 'POST' });
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
      pollNotifications();
    } catch (e) {
      console.warn('Could not mark all read:', e);
    }
  };

  return (
    <header className="topbar">
      {/* Left: Mobile hamburger + Brand */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button
          className="btn btn-ghost btn-sm"
          onClick={onToggleMobileSidebar}
          style={{ display: 'none', padding: '6px' }}
          id="mobile-menu-btn"
        >
          <Menu size={20} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: '800', fontSize: '1rem' }}>
            🎓
          </div>
          <div>
            <div style={{ fontWeight: '800', fontSize: '1.02rem', letterSpacing: '-0.02em', color: 'var(--text)' }}>
              CampusConnect
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: '500', marginTop: '-2px' }}>
              Student & Alumni Network
            </div>
          </div>
        </div>
      </div>

      {/* Middle: Omnibox Trigger */}
      <button
        onClick={onOpenSearch}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          background: 'var(--bg-subtle)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius)',
          padding: '6px 14px',
          color: 'var(--text-muted)',
          fontSize: '0.84rem',
          width: '320px',
          cursor: 'pointer',
          transition: 'var(--transition)'
        }}
      >
        <Search size={15} />
        <span style={{ flex: 1, textAlign: 'left' }}>Search people, jobs, courses...</span>
        <kbd style={{ fontSize: '0.68rem', padding: '1px 5px', border: '1px solid var(--border)', borderRadius: '4px', background: 'var(--card)' }}>
          Ctrl K
        </kbd>
      </button>

      {/* Right: Actions (Theme, Notifications, Profile) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {/* Theme Toggle */}
        <button
          className="btn btn-ghost btn-sm"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          style={{ padding: '8px', borderRadius: 'var(--radius-sm)' }}
        >
          {theme === 'dark' ? <Sun size={17} color="#f59e0b" /> : <Moon size={17} color="var(--text-muted)" />}
        </button>

        {/* Notifications */}
        <div style={{ position: 'relative' }} ref={notifRef}>
          <button
            className="btn btn-ghost btn-sm"
            onClick={handleOpenNotifs}
            style={{ padding: '8px', position: 'relative', borderRadius: 'var(--radius-sm)' }}
            title="Notifications"
          >
            <Bell size={17} color="var(--text-muted)" />
            {unreadNotifs > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: '4px',
                  right: '4px',
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: '#ef4444'
                }}
              />
            )}
          </button>

          {/* Notifications Dropdown */}
          {showNotifs && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                right: '0',
                width: '340px',
                background: 'var(--card)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                boxShadow: 'var(--shadow-xl)',
                zIndex: 50,
                overflow: 'hidden'
              }}
            >
              <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: '700', fontSize: '0.85rem' }}>Notifications</span>
                {notifications.some(n => !n.is_read) && (
                  <button className="btn btn-ghost btn-sm" onClick={markAllRead} style={{ fontSize: '0.72rem', padding: '2px 6px' }}>
                    <Check size={12} /> Mark all read
                  </button>
                )}
              </div>

              <div style={{ maxHeight: '360px', overflowY: 'auto' }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map(n => (
                    <div
                      key={n.id}
                      style={{
                        padding: '10px 14px',
                        borderBottom: '1px solid var(--border)',
                        background: n.is_read ? 'transparent' : 'var(--primary-subtle)',
                        fontSize: '0.8rem'
                      }}
                    >
                      <div style={{ fontWeight: '600', color: 'var(--text)' }}>{n.title}</div>
                      <div style={{ color: 'var(--text-muted)', marginTop: '2px' }}>{n.body}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Chip */}
        {user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '6px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: 'var(--primary)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: '700',
                fontSize: '0.8rem'
              }}
            >
              {user.avatar_url ? (
                <img src={user.avatar_url} alt={user.name} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
              ) : (
                user.name?.charAt(0) || 'U'
              )}
            </div>

            <button
              className="btn btn-ghost btn-sm"
              onClick={logout}
              title="Log out"
              style={{ padding: '6px 8px', color: 'var(--danger)' }}
            >
              <LogOut size={16} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
