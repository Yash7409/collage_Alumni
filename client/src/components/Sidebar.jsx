import React from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Home,
  Users,
  Briefcase,
  Target,
  Megaphone,
  Handshake,
  Building2,
  FileText,
  MessageSquare,
  BookOpen,
  Shield,
  Sparkles
} from 'lucide-react';

export default function Sidebar({ currentPage, onNavigate }) {
  const { user } = useAuth();

  const navItems = [
    { id: 'feed', label: 'Feed', icon: Home },
    { id: 'directory', label: 'Directory', icon: Users },
    { id: 'career', label: 'Career Hub', icon: Briefcase, badge: 'Live', badgeColor: '#10b981' },
    { id: 'tracker', label: 'Application Tracker', icon: Target },
    { id: 'referrals', label: 'Referrals', icon: Megaphone },
    { id: 'mentorship', label: 'Mentorship', icon: Handshake },
    { id: 'groups', label: 'Groups', icon: Building2 },
    { id: 'resumes', label: 'Resume Builder', icon: FileText },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'resources', label: 'Resources', icon: BookOpen }
  ];

  if (user?.role === 'admin') {
    navItems.push({ id: 'admin', label: 'Admin Panel', icon: Shield, badge: 'Admin', badgeColor: '#f59e0b' });
  }

  return (
    <aside className="sidebar">
      {/* Navigation Links */}
      <nav style={{ padding: '16px 12px', flex: 1, display: 'flex', flexDirection: 'column', gap: '3px', overflowY: 'auto' }}>
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive = currentPage === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                background: isActive ? 'var(--primary-subtle)' : 'transparent',
                color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                fontWeight: isActive ? '700' : '500',
                fontSize: '0.86rem',
                textAlign: 'left',
                width: '100%',
                transition: 'var(--transition)',
                cursor: 'pointer'
              }}
            >
              <Icon size={18} strokeWidth={isActive ? 2.3 : 1.8} />
              <span style={{ flex: 1 }}>{item.label}</span>
              {item.badge && (
                <span
                  className="badge"
                  style={{
                    background: `${item.badgeColor}20`,
                    color: item.badgeColor,
                    fontSize: '0.68rem',
                    padding: '2px 6px',
                    fontWeight: '700'
                  }}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User profile card at bottom */}
      {user && (
        <div
          onClick={() => onNavigate('profile')}
          style={{
            padding: '14px 16px',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            cursor: 'pointer',
            transition: 'var(--transition)'
          }}
        >
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: 'var(--primary)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: '700',
              fontSize: '0.85rem',
              flexShrink: 0
            }}
          >
            {user.avatar_url ? (
              <img src={user.avatar_url} alt={user.name} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
            ) : (
              user.name?.charAt(0) || 'U'
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: '700', fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user.name}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
              {user.current_role ? `${user.current_role}` : user.role?.replace('_', ' ')}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
