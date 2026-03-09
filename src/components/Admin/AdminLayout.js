import React, { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import apiService from '../../services/api';

const NAV_ITEMS = [
  { path: '/admin/dashboard',  label: 'Dashboard',    icon: '📊' },
  { path: '/admin/users',      label: 'Users',         icon: '👥' },
  { path: '/admin/accounts',   label: 'Accounts',      icon: '🏦' },
  { path: '/admin/transactions', label: 'Transactions', icon: '💳' },
  { path: '/admin/loans',      label: 'Loans',         icon: '🏠' },
  { path: '/admin/audit',      label: 'Audit Logs',    icon: '📋' },
  { path: '/admin/sessions',   label: 'Sessions',      icon: '🔐' },
  { path: '/admin/database',   label: 'DB Explorer',   icon: '🗄️' },
];

export default function AdminLayout({ user, children }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const handleLogout = () => {
    apiService.logout();
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f3f4f6', fontFamily: 'Inter, sans-serif' }}>
      {/* Sidebar */}
      <aside style={{
        width: sidebarOpen ? 260 : 64,
        background: '#0b3d2e',
        display: 'flex',
        flexDirection: 'column',
        transition: 'width 0.25s ease',
        flexShrink: 0,
        position: 'sticky',
        top: 0,
        height: '100vh',
        overflowY: 'auto',
        overflowX: 'hidden',
      }}>
        {/* Logo */}
        <div style={{ padding: '20px 16px', borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 36, height: 36, background: '#c9a84c', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#0b3d2e', fontSize: 16, flexShrink: 0 }}>S</div>
          {sidebarOpen && <div><div style={{ color: '#c9a84c', fontWeight: 700, fontSize: 15 }}>Santuary</div><div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11 }}>Admin Panel</div></div>}
        </div>

        {/* Toggle */}
        <button onClick={() => setSidebarOpen(o => !o)} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', padding: '10px 18px', cursor: 'pointer', textAlign: 'left', fontSize: 18 }}>
          {sidebarOpen ? '◀' : '▶'}
        </button>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '8px 0' }}>
          {NAV_ITEMS.map(item => {
            const active = pathname === item.path;
            return (
              <button key={item.path} onClick={() => navigate(item.path)} style={{
                display: 'flex', alignItems: 'center', gap: 12,
                width: '100%', padding: '12px 18px', border: 'none',
                background: active ? 'rgba(201,168,76,0.15)' : 'transparent',
                borderLeft: active ? '3px solid #c9a84c' : '3px solid transparent',
                color: active ? '#c9a84c' : 'rgba(255,255,255,0.7)',
                cursor: 'pointer', fontSize: 14, fontWeight: active ? 600 : 400,
                textAlign: 'left', transition: 'all 0.15s', whiteSpace: 'nowrap',
              }}>
                <span style={{ fontSize: 18, flexShrink: 0 }}>{item.icon}</span>
                {sidebarOpen && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* User footer */}
        <div style={{ padding: '16px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <div style={{ width: 36, height: 36, background: '#c9a84c', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#0b3d2e', fontSize: 13, flexShrink: 0 }}>
              {user?.firstName?.[0]}{user?.lastName?.[0]}
            </div>
            {sidebarOpen && (
              <div style={{ overflow: 'hidden' }}>
                <div style={{ color: '#fff', fontSize: 13, fontWeight: 600, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{user?.firstName} {user?.lastName}</div>
                <div style={{ color: '#c9a84c', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1 }}>{user?.role}</div>
              </div>
            )}
          </div>
          <button onClick={handleLogout} style={{ width: '100%', background: 'rgba(255,255,255,0.08)', border: 'none', color: 'rgba(255,255,255,0.7)', padding: '8px 12px', borderRadius: 6, cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, justifyContent: sidebarOpen ? 'flex-start' : 'center' }}>
            <span>🚪</span>{sidebarOpen && 'Logout'}
          </button>
        </div>
      </aside>

      {/* Main */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Top bar */}
        <header style={{ background: '#fff', borderBottom: '1px solid #e5e7eb', padding: '14px 28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 50 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: '#6b7280', fontSize: 13 }}>Admin</span>
            <span style={{ color: '#9ca3af' }}>›</span>
            <span style={{ color: '#1f2937', fontSize: 13, fontWeight: 600 }}>
              {NAV_ITEMS.find(i => i.path === pathname)?.label || 'Dashboard'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ background: '#fef3c7', color: '#b45309', padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600 }}>
              {user?.role?.toUpperCase()}
            </span>
            <span style={{ color: '#9ca3af', fontSize: 12 }}>{new Date().toLocaleDateString()}</span>
          </div>
        </header>

        {/* Content */}
        <main style={{ flex: 1, padding: '28px', overflowY: 'auto' }}>
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
