import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, Navigate } from 'react-router-dom';
import { useBankingData } from './hooks/useBankingData';
import apiService from './services/api';

// Admin Components
import AdminLayout from './components/Admin/AdminLayout';
import AdminDashboard from './pages/Admin/AdminDashboard';
import AdminUsers from './pages/Admin/AdminUsers';
import AdminAccounts from './pages/Admin/AdminAccounts';
import AdminTransactions from './pages/Admin/AdminTransactions';
import AdminLoans from './pages/Admin/AdminLoans';
import AdminAudit from './pages/Admin/AdminAudit';
import AdminSessions from './pages/Admin/AdminSessions';
import AdminDatabase from './pages/Admin/AdminDatabase';

// User Dashboard Components
import UserLayout from './components/User/Layout';
import UserDashboard from './pages/User/Dashboard';
import UserProfile from './pages/User/Profile';
import UserSecurity from './pages/User/Security';
import UserNotifications from './pages/User/Notifications';
import UserActivity from './pages/User/Activity';
import UserSettings from './pages/User/Settings';

// ── Inline SVG Icons ──────────────────────────────────────────────────────────
const Icon = ({ name, size = 20, color = "currentColor" }) => {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "1.8" };
  const icons = {
    logo: <svg width={size} height={size} viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="8" fill={color}/><path d="M8 28V14l12-6 12 6v14" stroke="#fff" strokeWidth="2" fill="none"/><rect x="15" y="20" width="10" height="8" rx="1" fill="#fff"/><circle cx="20" cy="12" r="3" fill={color==="var(--forest)"?"var(--gold)":"#C9A84C"}/></svg>,
    menu: <svg {...p}><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>,
    close: <svg {...p}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
    arrow: <svg {...p}><path d="M5 12h14M12 5l7 7-7 7"/></svg>,
    check: <svg {...p} strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>,
    shield: <svg {...p}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
    card: <svg {...p}><rect x="2" y="5" width="20" height="14" rx="3"/><line x1="2" y1="10" x2="22" y2="10"/></svg>,
    dollar: <svg {...p}><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>,
    chart: <svg {...p}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
    home: <svg {...p}><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
    building: <svg {...p}><rect x="2" y="7" width="20" height="14" rx="1"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>,
    users: <svg {...p}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
    trending: <svg {...p}><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>,
    lock: <svg {...p}><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>,
    phone: <svg {...p}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 1.18h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.8a16 16 0 0 0 7.16 7.16l.94-.94a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>,
    mail: <svg {...p}><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>,
    location: <svg {...p}><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>,
    eye: <svg {...p}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>,
    "eye-off": <svg {...p}><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>,
    star: <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke={color} strokeWidth="1"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
    gift: <svg {...p}><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>,
    globe: <svg {...p}><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>,
    chevDown: <svg {...p} strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>,
    chevUp: <svg {...p} strokeWidth="2"><polyline points="18 15 12 9 6 15"/></svg>,
    chevR: <svg {...p} strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>,
    sparkle: <svg width={size} height={size} viewBox="0 0 24 24" fill={color}><path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z"/></svg>,
    bell: <svg {...p}><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>,
    send: <svg {...p}><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>,
    repeat: <svg {...p}><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>,
    pie: <svg {...p}><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>,
    download: <svg {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>,
    plus: <svg {...p}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
    settings: <svg {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
    logout: <svg {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
    chat: <svg {...p}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>,
    zap: <svg {...p} fill={color}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>,
    atm: <svg {...p}><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 15V9l3 3 3-3v6"/><path d="M17 9v6"/></svg>,
    news: <svg {...p}><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 0-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8z"/></svg>,
    briefcase: <svg {...p}><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><line x1="12" y1="12" x2="12" y2="12"/></svg>,
    wallet: <svg {...p}><path d="M20 12V22H4V12"/><path d="M22 7H2v5h20V7z"/><path d="M12 22V7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>,
    mobile: <svg {...p}><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18" strokeWidth="3" strokeLinecap="round"/></svg>,
    coffee: <svg {...p}><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>,
    file: <svg {...p}><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>,
    external: <svg {...p}><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>,
    percent: <svg {...p}><line x1="12" y1="2" x2="12" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>,
    messageSquare: <svg {...p}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>,
    tag: <svg {...p}><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>,
    refresh: <svg {...p}><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>,
    calendar: <svg {...p}><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
    userCheck: <svg {...p}><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/></svg>,
    fileText: <svg {...p}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>,
  };
  return icons[name] || <svg {...p}/>;
};

// ── HEADER NOTIFICATION COMPONENT ─────────────────────────────────────────────
const HeaderNotification = ({ isAuthenticated, onNavigate, onShowToast }) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef  = useRef(null);
  const fetchingRef  = useRef(false);

  // Fetch notifications — guarded against concurrent calls and unauthenticated state
  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    const token = localStorage.getItem('token');
    if (!token) return;
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    setLoading(true);
    try {
      const res = await apiService.request('/banking/notifications');
      // Response shape: { success, data: { notifications, pagination } }
      const list = res?.data?.notifications || [];
      setNotifications(list);
      setUnreadCount(list.filter(n => !n.isRead).length);
    } catch (error) {
      // 401 is handled by apiService (fires auth:logout). Silently ignore others.
      if (error?.status !== 401) {
        setNotifications([]);
        setUnreadCount(0);
      }
    } finally {
      setLoading(false);
      fetchingRef.current = false;
    }
  }, [isAuthenticated]);

  // Mark notification as read
  const markAsRead = useCallback(async (notificationId) => {
    try {
      await apiService.request(`/banking/notifications/${notificationId}/read`, { method: 'POST' });
      setNotifications(prev =>
        prev.map(n => n.id === notificationId ? { ...n, isRead: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  }, []);

  // Poll every 90 seconds — only when authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 90_000);
    return () => clearInterval(interval);
  }, [isAuthenticated, fetchNotifications]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Handle notification click
  const handleNotificationClick = (notification) => {
    if (!notification.is_read) {
      markAsRead(notification.id);
    }
    
    // Navigate based on notification type
    switch (notification.type) {
      case 'transaction':
        onNavigate('dashboard');
        break;
      case 'security':
        onNavigate('security');
        break;
      case 'account':
        onNavigate('dashboard');
        break;
      default:
        onNavigate('dashboard');
    }
    
    setShowDropdown(false);
    onShowToast(notification.message, 'info');
  };

  if (!isAuthenticated) {
    return null; // Don't show notifications for unauthenticated users
  }

  return (
    <div style={{ position: 'relative' }} ref={dropdownRef}>
      <button
        onClick={() => setShowDropdown(!showDropdown)}
        style={{
          position: 'relative',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          color: 'rgba(255,255,255,.75)',
          padding: '8px',
          transition: 'color .2s',
          borderRadius: 4
        }}
        onMouseEnter={e => e.currentTarget.style.color = '#fff'}
        onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,.75)'}
      >
        <Icon name="bell" size={20} />
        {unreadCount > 0 && (
          <span style={{
            position: 'absolute',
            top: 2,
            right: 2,
            minWidth: 18,
            height: 18,
            borderRadius: '50%',
            background: 'var(--gold)',
            color: 'var(--forest)',
            fontSize: '.65rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 4px',
            animation: unreadCount > 0 ? 'pulse 2s infinite' : 'none'
          }}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
        {loading && (
          <div style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: 20,
            height: 20,
            border: '2px solid rgba(255,255,255,.3)',
            borderTop: '2px solid #fff',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
        )}
      </button>

      {showDropdown && (
        <div style={{
          position: 'absolute',
          top: '100%',
          right: 0,
          marginTop: 8,
          width: 320,
          maxHeight: 400,
          background: '#fff',
          borderRadius: 12,
          boxShadow: '0 8px 32px rgba(0,0,0,.15)',
          border: '1px solid #eee',
          overflow: 'hidden',
          zIndex: 1000
        }}>
          <div style={{
            padding: '16px 20px',
            borderBottom: '1px solid #eee',
            background: 'var(--ivory)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, color: 'var(--forest)' }}>
              Notifications
            </h3>
            {unreadCount > 0 && (
              <span style={{
                fontSize: '.85rem',
                color: 'var(--gold)',
                fontWeight: 600
              }}>
                {unreadCount} new
              </span>
            )}
          </div>

          <div style={{ maxHeight: 300, overflowY: 'auto' }}>
            {notifications.length === 0 ? (
              <div style={{
                padding: '40px 20px',
                textAlign: 'center',
                color: 'var(--muted)'
              }}>
                <Icon name="bell" size={32} color="var(--muted)" style={{ marginBottom: 8 }} />
                <p style={{ margin: 0, fontSize: '.9rem' }}>No notifications</p>
              </div>
            ) : (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  onClick={() => handleNotificationClick(notification)}
                  style={{
                    padding: '16px 20px',
                    borderBottom: '1px solid #f5f5f5',
                    cursor: 'pointer',
                    background: notification.is_read ? '#fff' : 'rgba(30,122,86,.05)',
                    transition: 'background .2s',
                    display: 'flex',
                    gap: 12,
                    alignItems: 'flex-start'
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = notification.is_read 
                      ? 'rgba(0,0,0,.02)' 
                      : 'rgba(30,122,86,.1)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = notification.is_read 
                      ? '#fff' 
                      : 'rgba(30,122,86,.05)';
                  }}
                >
                  <div style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    background: getNotificationColor(notification.type),
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <Icon name={getNotificationIcon(notification.type)} size={16} color="#fff" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{
                      margin: '0 0 4px 0',
                      fontSize: '.9rem',
                      fontWeight: notification.is_read ? 400 : 600,
                      color: 'var(--charcoal)',
                      lineHeight: 1.4
                    }}>
                      {notification.title}
                    </p>
                    <p style={{
                      margin: '0 0 8px 0',
                      fontSize: '.85rem',
                      color: 'var(--muted)',
                      lineHeight: 1.4
                    }}>
                      {notification.message}
                    </p>
                    <p style={{
                      margin: 0,
                      fontSize: '.75rem',
                      color: 'var(--muted)',
                      opacity: 0.7
                    }}>
                      {formatTime(notification.created_at)}
                    </p>
                  </div>
                  {!notification.is_read && (
                    <div style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: 'var(--gold)',
                      flexShrink: 0,
                      marginTop: 4
                    }} />
                  )}
                </div>
              ))
            )}
          </div>

          {notifications.length > 0 && (
            <div style={{
              padding: '12px 20px',
              borderTop: '1px solid #eee',
              background: 'var(--ivory)',
              textAlign: 'center'
            }}>
              <button
                onClick={() => {
                  onNavigate('dashboard');
                  setShowDropdown(false);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--jade)',
                  fontSize: '.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '4px 8px',
                  borderRadius: 4,
                  transition: 'background .2s'
                }}
                onMouseEnter={e => e.target.style.background = 'rgba(30,122,86,.1)'}
                onMouseLeave={e => e.target.style.background = 'none'}
              >
                View All in Dashboard
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Helper functions for notification component
const getNotificationIcon = (type) => {
  const iconMap = {
    transaction: 'dollar',
    security: 'shield',
    account: 'wallet',
    system: 'info',
    alert: 'alert'
  };
  return iconMap[type] || 'info';
};

const getNotificationColor = (type) => {
  const colorMap = {
    transaction: 'var(--jade)',
    security: 'var(--gold)',
    account: 'var(--forest)',
    system: 'var(--muted)',
    alert: '#ef4444'
  };
  return colorMap[type] || 'var(--muted)';
};

const formatTime = (timestamp) => {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
};

// ── Toast Notification ────────────────────────────────────────────────────────
const useToast = () => {
  const [toast, setToast] = useState(null);
  const show = useCallback((msg, icon = "check") => {
    setToast({ msg, icon });
    setTimeout(() => setToast(null), 3500);
  }, []);
  return { toast, show };
};
const Toast = ({ toast }) => toast ? (
  <div className="toast">
    <Icon name={toast.icon} size={18} color="var(--gold)"/>
    {toast.msg}
  </div>
) : null;

// ── Scroll-triggered animation hook ──────────────────────────────────────────
const useInView = (threshold = 0.15) => {
  const ref = useRef();
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); obs.disconnect(); } }, { threshold });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, inView];
};

// ── Animated counter ──────────────────────────────────────────────────────────
const Counter = ({ end, suffix, label, prefix = "" }) => {
  const [n, setN] = useState(0);
  const [ref, inView] = useInView(0.5);
  useEffect(() => {
    if (!inView) return;
    let s = 0; const dur = 2000; const step = end / (dur / 16);
    const t = setInterval(() => { s += step; if (s >= end) { setN(end); clearInterval(t); } else setN(Math.floor(s)); }, 16);
    return () => clearInterval(t);
  }, [inView, end]);
  return (
    <div ref={ref} style={{ textAlign: "center" }}>
      <div style={{ fontFamily: "var(--serif)", fontSize: "clamp(2rem,3.5vw,3rem)", fontWeight: 700, color: "var(--forest)", lineHeight: 1 }}>
        {prefix}{n.toLocaleString()}{suffix}
      </div>
      <div style={{ fontSize: ".85rem", color: "var(--muted)", marginTop: 6, fontWeight: 500 }}>{label}</div>
    </div>
  );
};

// ── Live Rates Ticker ─────────────────────────────────────────────────────────
const RatesTicker = () => {
  const [rates, setRates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const FALLBACK = [
      "🏦 High-Yield Savings: 5.00% APY", "🏠 30-Yr Mortgage: 6.75% APR",
      "🚗 Auto Loan: 3.99% APR", "💳 Cash Back Card: 5% on groceries",
      "📈 Market: Live rates available", "💵 Personal Loan: 8.49% APR"
    ];

    const fetchRates = async () => {
      try {
        // Use the same dynamic base as apiService so LAN access works too
        const apiBase = (typeof window !== 'undefined')
          ? `${window.location.protocol}//${window.location.hostname}:5000/api`
          : 'http://localhost:5000/api';
        const response = await fetch(`${apiBase}/public/rates`);
        if (!response.ok) throw new Error(`Status ${response.status}`);
        const data = await response.json();

        // /api/public/rates returns { data: { account_rates, loan_rates } }
        // /api/rates/interest returns { data: { rates } }
        // Handle both shapes gracefully
        const loanRates = data?.data?.loan_rates || data?.data?.rates || [];
        const rateItems = loanRates
          .filter(r => r.interest_rate || r.rate)
          .map(r => {
            const pct = ((parseFloat(r.interest_rate) || parseFloat(r.rate)) * 100).toFixed(2);
            const name = r.product_type || r.name || 'Rate';
            const label = name.toLowerCase();
            if (label.includes('saving')) return `🏦 High-Yield Savings: ${pct}% APY`;
            if (label.includes('mortgage') || label.includes('home')) return `🏠 30-Yr Mortgage: ${pct}% APR`;
            if (label.includes('auto'))     return `🚗 Auto Loan: ${pct}% APR`;
            if (label.includes('personal')) return `💵 Personal Loan: ${pct}% APR`;
            return `🏦 ${name}: ${pct}%`;
          });

        const extras = ["💳 Cash Back Card: 5% on groceries", "📈 Market: Live rates available"];
        const items = rateItems.length ? rateItems : FALLBACK;
        setRates([...items, ...extras, ...items, ...extras]);
      } catch {
        setRates(FALLBACK);
      } finally {
        setLoading(false);
      }
    };

    fetchRates();
    // Poll every 5 minutes — rates don't change second-to-second
    const interval = setInterval(fetchRates, 300_000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="ticker-wrap">
        <div className="ticker-track">
          <span style={{ fontFamily: "var(--mono)", fontSize: ".72rem", color: "rgba(255,255,255,.7)" }}>
            Loading live rates...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="ticker-wrap">
      <div className="ticker-track">
        {rates.map((item, i) => (
          <span key={i} style={{ fontFamily: "var(--mono)", fontSize: ".72rem", color: "rgba(255,255,255,.7)", letterSpacing: ".04em" }}>
            {item}
          </span>
        ))}
      </div>
    </div>
  );
};

// ── WELCOME MODAL ─────────────────────────────────────────────────────────────
const WelcomeModal = ({ user, onClose, isFirstLogin, navigate }) => {
  const [showConfetti, setShowConfetti] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowConfetti(false), 5000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0, 0, 0, 0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
      animation: 'fadeIn 0.3s ease'
    }}>
      <div style={{
        background: '#fff',
        borderRadius: 20,
        padding: 40,
        maxWidth: 500,
        width: '90%',
        textAlign: 'center',
        position: 'relative',
        animation: 'slideUp 0.4s ease'
      }}>
        {/* Close button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: 20,
            right: 20,
            background: 'none',
            border: 'none',
            fontSize: '24px',
            cursor: 'pointer',
            color: 'var(--muted)',
            padding: 5
          }}
        >
          ×
        </button>

        {/* Welcome content */}
        {showConfetti && (
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            pointerEvents: 'none',
            overflow: 'hidden',
            borderRadius: 20
          }}>
            {[...Array(20)].map((_, i) => (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  top: `${Math.random() * 100}%`,
                  left: `${Math.random() * 100}%`,
                  width: '8px',
                  height: '8px',
                  background: ['#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4'][Math.floor(Math.random() * 5)],
                  borderRadius: '50%',
                  animation: `fall ${2 + Math.random() * 2}s ease-in-out infinite`,
                  animationDelay: `${Math.random() * 2}s`
                }}
              />
            ))}
          </div>
        )}

        <div style={{ fontSize: '48px', marginBottom: 20 }}>🎉</div>
        
        <h2 style={{
          fontFamily: 'var(--serif)',
          fontSize: '2rem',
          fontWeight: 600,
          color: 'var(--forest)',
          marginBottom: 16
        }}>
          {isFirstLogin ? 'Welcome to Santuary!' : 'Welcome Back!'}
        </h2>

        <p style={{
          fontSize: '1.1rem',
          color: 'var(--muted)',
          lineHeight: 1.6,
          marginBottom: 24
        }}>
          {isFirstLogin 
            ? `Hi ${user?.firstName || user?.email?.split('@')[0] || 'there'}! We're excited to have you join our community. Your secure banking journey starts now.`
            : `Hi ${user?.firstName || user?.email?.split('@')[0] || 'there'}! Great to see you again. Your accounts are ready and waiting.`
          }
        </p>

        {isFirstLogin && (
          <div style={{
            background: 'var(--ivory)',
            borderRadius: 12,
            padding: 20,
            marginBottom: 24,
            border: '1px solid #e0e0e0'
          }}>
            <h3 style={{
              fontFamily: 'var(--serif)',
              fontSize: '1.1rem',
              fontWeight: 600,
              color: 'var(--forest)',
              marginBottom: 12
            }}>
              Quick Start Tips:
            </h3>
            <ul style={{
              listStyle: 'none',
              padding: 0,
              margin: 0,
              textAlign: 'left'
            }}>
              {[
                'Check your dashboard for account overview',
                'Explore our banking products and services',
                'Set up your security preferences',
                'Contact support if you need help'
              ].map((tip, i) => (
                <li key={i} style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 8,
                  fontSize: '.9rem',
                  color: 'var(--muted)'
                }}>
                  <span style={{ color: 'var(--jade)' }}>✓</span>
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <button
            onClick={() => {
              onClose();
              navigate('dashboard');
            }}
            className="btn-primary"
            style={{
              padding: '12px 24px',
              fontSize: '1rem',
              fontWeight: 600
            }}
          >
            {isFirstLogin ? 'Go to Dashboard' : 'Continue to Dashboard'}
          </button>
          
          {isFirstLogin && (
            <button
              onClick={() => {
                onClose();
                navigate('personal');
              }}
              className="btn-outline"
              style={{
                padding: '12px 24px',
                fontSize: '1rem',
                fontWeight: 600,
                borderColor: 'var(--forest)',
                color: 'var(--forest)'
              }}
            >
              Explore Products
            </button>
          )}
        </div>

        <p style={{
          fontSize: '.8rem',
          color: 'var(--muted)',
          marginTop: 20,
          fontStyle: 'italic'
        }}>
          {isFirstLogin 
            ? 'Your security is our priority. All transactions are encrypted and protected.'
            : 'Have questions? Visit our help center or contact support.'
          }
        </p>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fall {
          0% { transform: translateY(-100px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(360deg); opacity: 0; }
        }
      ` }} />
    </div>
  );
};

// ── Live Chat Widget ──────────────────────────────────────────────────────────
const ChatWidget = () => {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([{ from: "bot", text: "Hi! 👋 I'm Maya, your Santuary assistant. How can I help you today?" }]);
  const [input, setInput] = useState("");
  const auto = ["Check my balance", "How to open an account?", "Report a lost card", "Speak to a human"];
  const send = (text) => {
    if (!text.trim()) return;
    const userMsg = { from: "user", text };
    const botMsg = { from: "bot", text: "Thank you for your message! A live agent will connect shortly, or call us at 1-800-BANKS-ST." };
    setMsgs(m => [...m, userMsg]);
    setTimeout(() => setMsgs(m => [...m, botMsg]), 900);
    setInput("");
  };
  return (
    <>
      <button className="chat-btn" onClick={() => setOpen(!open)} style={{ bottom: 28, right: 28, zIndex: 1000 }}>
        <Icon name={open ? "close" : "chat"} size={24} color="#fff"/>
      </button>
      {open && (
        <div style={{ position: "fixed", bottom: 100, right: 28, width: 340, background: "#fff", borderRadius: 18,
          boxShadow: "0 20px 60px rgba(0,0,0,.25)", border: "1px solid #eee", zIndex: 999, overflow: "hidden", animation: "popIn .3s ease" }}>
          <div style={{ background: "linear-gradient(135deg,var(--forest),var(--jade))", padding: "18px 20px", display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 38, height: 38, borderRadius: "50%", background: "var(--gold)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--serif)", fontWeight: 700, color: "var(--forest)", fontSize: "1rem" }}>M</div>
            <div>
              <div style={{ color: "#fff", fontWeight: 600, fontSize: ".92rem" }}>Maya — AI Assistant</div>
              <div style={{ color: "var(--gold)", fontSize: ".72rem", display: "flex", alignItems: "center", gap: 5 }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#4ade80", display: "inline-block", animation: "pulse 2s infinite" }}/>
                Online now
              </div>
            </div>
          </div>
          <div style={{ padding: 16, height: 220, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
            {msgs.map((m, i) => (
              <div key={i} style={{ display: "flex", justifyContent: m.from === "user" ? "flex-end" : "flex-start" }}>
                <div style={{ maxWidth: "78%", padding: "9px 14px", borderRadius: m.from === "user" ? "14px 14px 2px 14px" : "14px 14px 14px 2px",
                  background: m.from === "user" ? "var(--jade)" : "#f3f4f6",
                  color: m.from === "user" ? "#fff" : "var(--charcoal)", fontSize: ".83rem", lineHeight: 1.5 }}>
                  {m.text}
                </div>
              </div>
            ))}
          </div>
          <div style={{ padding: "0 12px 10px", display: "flex", flexWrap: "wrap", gap: 6 }}>
            {auto.map(a => (
              <button key={a} onClick={() => send(a)} style={{ padding: "4px 10px", borderRadius: 16, border: "1px solid var(--jade)",
                background: "none", color: "var(--jade)", fontSize: ".73rem", cursor: "pointer", fontFamily: "var(--sans)" }}>
                {a}
              </button>
            ))}
          </div>
          <div style={{ padding: "10px 14px 14px", borderTop: "1px solid #f0f0f0", display: "flex", gap: 8 }}>
            <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && send(input)}
              placeholder="Type a message…" style={{ flex: 1, padding: "9px 14px", fontSize: ".83rem" }}/>
            <button onClick={() => send(input)} className="btn-green" style={{ padding: "9px 14px", flexShrink: 0 }}>
              <Icon name="send" size={16} color="#fff"/>
            </button>
          </div>
        </div>
      )}
    </>
  );
};

// ── Cookie Banner ─────────────────────────────────────────────────────────────
const CookieBanner = ({ navigate }) => {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return (
    <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "rgba(11,61,46,.97)", backdropFilter: "blur(12px)",
      padding: "18px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap",
      gap: 14, zIndex: 998, borderTop: "1px solid rgba(201,168,76,.25)", animation: "slideUp .4s ease" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span style={{ fontSize: "1.4rem" }}>🍪</span>
        <p style={{ color: "rgba(255,255,255,.75)", fontSize: ".83rem", lineHeight: 1.5, maxWidth: 520 }}>
          We use cookies to enhance your banking experience, analyze performance, and personalize content. See our{" "}
          <button 
            onClick={() => navigate("privacy")}
            style={{ 
              color: "var(--gold)", 
              cursor: "pointer", 
              textDecoration: "underline", 
              background: "none", 
              border: "none", 
              padding: 0,
              font: "inherit"
            }}
          >
            Privacy Policy
          </button>.
        </p>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={() => setVisible(false)} style={{ padding: "8px 18px", borderRadius: 6, border: "1px solid rgba(255,255,255,.25)",
          background: "transparent", color: "rgba(255,255,255,.65)", cursor: "pointer", fontFamily: "var(--sans)", fontSize: ".82rem" }}>
          Decline
        </button>
        <button onClick={() => setVisible(false)} className="btn-primary" style={{ padding: "8px 22px", fontSize: ".82rem" }}>
          Accept All
        </button>
      </div>
    </div>
  );
};

// ── Navbar ────────────────────────────────────────────────────────────────────
const Navbar = ({ navigate, currentPage, isAuthenticated, user, onLogout, onShowToast }) => {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdown, setDropdown] = useState(null);
  const [notifs, setNotifs] = useState(3);
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", fn);
    return () => window.removeEventListener("scroll", fn);
  }, []);
  const navItems = [
    { 
      label: "Personal", 
      page: "personal", 
      children: [
        { label: "Checking Accounts", page: "checking-accounts" },
        { label: "Savings Accounts", page: "savings-accounts" },
        { label: "Credit Cards", page: "credit-cards" },
        { label: "Auto Loans", page: "auto-loans" },
        { label: "Student Loans", page: "student-loans" }
      ] 
    },
    { 
      label: "Business", 
      page: "business", 
      children: [
        { label: "Business Checking", page: "business-checking" },
        { label: "Merchant Services", page: "merchant-services" },
        { label: "SBA Loans", page: "sba-loans" },
        { label: "Payroll", page: "payroll" },
        { label: "Business Credit", page: "business-credit" }
      ] 
    },
    { 
      label: "Mortgages", 
      page: "mortgages", 
      children: [
        { label: "Home Purchase", page: "home-purchase" },
        { label: "Refinancing", page: "refinancing" },
        { label: "HELOC", page: "heloc" },
        { label: "VA Loans", page: "va-loans" },
        { label: "FHA Loans", page: "fha-loans" }
      ] 
    },
    { 
      label: "Invest", 
      page: "investments", 
      children: [
        { label: "Managed Portfolios", page: "managed-portfolios" },
        { label: "Roth IRA", page: "roth-ira" },
        { label: "Brokerage", page: "brokerage" },
        { label: "Crypto", page: "crypto" },
        { label: "Annuities", page: "annuities" }
      ] 
    },
    { label: "About", page: "about" },
  ];
  return (
    <>
      <div style={{ background: "var(--forest)", padding: "6px 0", fontSize: ".75rem", color: "rgba(255,255,255,.65)" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "0 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: "var(--mono)", letterSpacing: ".06em" }}>🛡 Member FDIC · Equal Housing Lender · NMLS #123456</span>
          <div style={{ display: "flex", gap: 20 }}>
            {[["phone","1-800-BANKS-ST","contact"],["location","Find a Branch","contact"],["atm","ATM Locator","contact"]].map(([icon,label,pg]) => (
              <button key={label} onClick={() => navigate(pg)} style={{ background:"none",border:"none",color:"rgba(255,255,255,.65)",cursor:"pointer",fontSize:".75rem",display:"flex",alignItems:"center",gap:5,fontFamily:"var(--sans)" }}>
                <Icon name={icon} size={12}/> {label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <nav style={{ position:"sticky",top:0,zIndex:1000,background:scrolled?"rgba(11,61,46,.97)":"var(--emerald)",backdropFilter:scrolled?"blur(20px)":"none",borderBottom:"1px solid rgba(201,168,76,.2)",transition:"all .3s ease",boxShadow:scrolled?"0 4px 30px rgba(0,0,0,.3)":"none" }}>
        <div style={{ maxWidth:1280,margin:"0 auto",padding:"0 24px",display:"flex",alignItems:"center",height:68,gap:32 }}>
          <button onClick={() => navigate("home")} style={{ background:"none",border:"none",cursor:"pointer",display:"flex",alignItems:"center",gap:12,flexShrink:0 }}>
            <Icon name="logo" size={40} color="var(--forest)"/>
            <div>
              <div style={{ fontFamily:"var(--serif)",fontWeight:600,fontSize:"1.2rem",color:"#fff",letterSpacing:".02em",lineHeight:1 }}>Santuary</div>
              <div style={{ fontFamily:"var(--mono)",fontSize:".6rem",color:"var(--gold)",letterSpacing:".1em",marginTop:2 }}>FINANCIAL SERVICES</div>
            </div>
          </button>
          <div className="hide-mobile" style={{ display:"flex",alignItems:"center",gap:2,flex:1,justifyContent:"center" }}>
            {navItems.map(item => (
              <div key={item.label} style={{ position:"relative" }} onMouseEnter={() => item.children && setDropdown(item.label)} onMouseLeave={() => setDropdown(null)}>
                <button onClick={() => navigate(item.page)} style={{ background:"none",border:"none",cursor:"pointer",display:"flex",alignItems:"center",gap:4,color:currentPage===item.page?"var(--gold-lt)":"#fff",padding:"8px 13px",borderRadius:6,fontFamily:"var(--sans)",fontSize:".88rem",fontWeight:500,transition:"color .2s" }}>
                  {item.label}{item.children && <Icon name="chevDown" size={13} color="rgba(255,255,255,.6)"/>}
                </button>
                {item.children && dropdown === item.label && (
                  <div style={{ position:"absolute",top:"100%",left:0,background:"#fff",borderRadius:10,boxShadow:"0 20px 50px rgba(0,0,0,.2)",padding:"8px 0",minWidth:200,border:"1px solid rgba(201,168,76,.2)",animation:"fadeUp .2s ease",zIndex:10 }}>
                    {item.children.map(child => (
                      <button key={child.page} onClick={() => { navigate(child.page); setDropdown(null); }}
                        style={{ display:"block",width:"100%",textAlign:"left",padding:"10px 18px",background:"none",border:"none",cursor:"pointer",fontFamily:"var(--sans)",fontSize:".87rem",color:"var(--charcoal)",transition:"all .15s" }}
                        onMouseEnter={e=>{e.target.style.background="#f0faf5";e.target.style.color="var(--jade)"}}
                        onMouseLeave={e=>{e.target.style.background="none";e.target.style.color="var(--charcoal)"}}>
                        {child.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="hide-mobile" style={{ display:"flex",alignItems:"center",gap:10,flexShrink:0 }}>
            <HeaderNotification 
              isAuthenticated={isAuthenticated} 
              onNavigate={navigate} 
              onShowToast={onShowToast}
            />
            {isAuthenticated ? (
              <div style={{ display:"flex",alignItems:"center",gap:12 }}>
                {user && ['admin','super_admin','manager'].includes(user.role) && (
                  <a 
                    href="/admin/dashboard"
                    style={{ padding:"7px 16px",fontSize:".82rem",background:"var(--gold)",color:"var(--forest)",borderRadius:6,fontWeight:700,textDecoration:"none",letterSpacing:".02em" }}
                  >
                    ⚙ Admin
                  </a>
                )}
                <button 
                  onClick={() => navigate("dashboard")} 
                  className="btn-ghost" 
                  style={{ padding:"9px 20px",fontSize:".85rem" }}
                >
                  Dashboard
                </button>
                <button 
                  onClick={onLogout}
                  className="btn-ghost" 
                  style={{ padding:"9px 20px",fontSize:".85rem",color:"var(--gold)" }}
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <>
                <button className="btn-ghost" onClick={() => navigate("login")} style={{ padding:"9px 20px",fontSize:".85rem" }}>Sign In</button>
                <button className="btn-primary" onClick={() => navigate("signup")} style={{ padding:"9px 20px",fontSize:".85rem" }}>Open Account</button>
              </>
            )}
          </div>
          <button onClick={() => setMenuOpen(!menuOpen)} style={{ marginLeft:"auto",background:"none",border:"none",cursor:"pointer",color:"#fff",display:"none" }} className="show-mobile">
            <Icon name={menuOpen?"close":"menu"} size={24}/>
          </button>
        </div>
      </nav>
      {menuOpen && (
        <div style={{ position:"fixed",inset:0,background:"var(--forest)",zIndex:999,display:"flex",flexDirection:"column",padding:"80px 24px 40px",gap:4,overflowY:"auto",animation:"fadeIn .2s" }}>
          <button onClick={() => setMenuOpen(false)} style={{ position:"absolute",top:20,right:20,background:"none",border:"none",cursor:"pointer",color:"#fff" }}><Icon name="close" size={28}/></button>
          {navItems.map(item => (
            <button key={item.label} onClick={() => { navigate(item.page); setMenuOpen(false); }} style={{ background:"none",border:"none",cursor:"pointer",color:"#fff",fontFamily:"var(--serif)",fontSize:"1.8rem",fontWeight:600,textAlign:"left",padding:"12px 0",borderBottom:"1px solid rgba(255,255,255,.08)" }}>{item.label}</button>
          ))}
          <div style={{ display:"flex",flexDirection:"column",gap:10,marginTop:24 }}>
            {isAuthenticated ? (
              <>
                <button 
                  className="btn-ghost" 
                  onClick={() => { navigate("dashboard"); setMenuOpen(false); }}
                  style={{ color:"var(--gold)" }}
                >
                  Dashboard
                </button>
                <button 
                  className="btn-ghost" 
                  onClick={() => { onLogout(); setMenuOpen(false); }}
                  style={{ color:"var(--gold)" }}
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <button className="btn-ghost" onClick={() => { navigate("login"); setMenuOpen(false); }}>Sign In</button>
                <button className="btn-primary" onClick={() => { navigate("signup"); setMenuOpen(false); }}>Open Account</button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};

// ── Footer ────────────────────────────────────────────────────────────────────
const Footer = ({ navigate }) => {
  const [email, setEmail] = useState("");
  const [subbed, setSubbed] = useState(false);
  return (
    <footer style={{ background: "var(--forest)", color: "rgba(255,255,255,.75)", paddingTop: 60 }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "0 24px" }}>
        {/* Newsletter */}
        <div style={{ background: "rgba(255,255,255,.05)", borderRadius: 16, padding: "36px 40px", marginBottom: 50, border: "1px solid rgba(201,168,76,.15)", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 24 }}>
          <div>
            <h4 style={{ fontFamily:"var(--serif)", fontWeight:600, fontSize:"1.4rem", color:"#fff", marginBottom:6 }}>Stay Financially Informed</h4>
            <p style={{ color:"rgba(255,255,255,.55)", fontSize:".87rem" }}>Rate alerts, financial tips, and exclusive offers — no spam, ever.</p>
          </div>
          {subbed ? (
            <div style={{ display:"flex",alignItems:"center",gap:10,color:"var(--gold)",fontWeight:600 }}>
              <Icon name="check" size={20} color="var(--gold)"/> You're subscribed!
            </div>
          ) : (
            <div style={{ display:"flex",gap:10,flexWrap: "wrap" }}>
              <input value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" style={{ width:240,padding:"11px 16px",fontSize:".88rem",background:"rgba(255,255,255,.08)",border:"1px solid rgba(255,255,255,.15)",borderRadius:6,color:"#fff" }}/>
              <button onClick={() => setSubbed(true)} className="btn-primary" style={{ padding:"11px 24px",fontSize:".88rem" }}>Subscribe</button>
            </div>
          )}
        </div>
        {/* Links grid */}
        <div style={{ display:"grid", gridTemplateColumns:"2fr 1fr 1fr 1fr 1fr", gap:40, paddingBottom:50, borderBottom:"1px solid rgba(255,255,255,.08)" }}>
          <div>
            <button onClick={() => navigate("home")} style={{ background:"none",border:"none",cursor:"pointer",display:"flex",alignItems:"center",gap:12,marginBottom:18 }}>
              <Icon name="logo" size={38} color="var(--forest)"/>
              <div><div style={{ fontFamily:"var(--serif)",fontWeight:600,fontSize:"1.15rem",color:"#fff" }}>Santuary</div>
              <div style={{ fontFamily:"var(--mono)",fontSize:".6rem",color:"var(--gold)",letterSpacing:".1em" }}>FINANCIAL SERVICES</div></div>
            </button>
            <p style={{ fontSize:".84rem",lineHeight:1.7,color:"rgba(255,255,255,.5)",maxWidth:250,marginBottom:20 }}>Your trusted partner for personal and business banking, investments, and financial growth since 2010.</p>
            <div style={{ display:"flex",gap:10 }}>
              {["f","t","in","yt"].map(s => (
                <div key={s} style={{ width:34,height:34,borderRadius:8,background:"rgba(255,255,255,.07)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",border:"1px solid rgba(255,255,255,.1)",fontSize:".72rem",color:"rgba(255,255,255,.55)",fontFamily:"var(--mono)",fontWeight:700,transition:"all .2s" }}
                  onMouseEnter={e=>{e.target.style.background="rgba(201,168,76,.2)";e.target.style.color="var(--gold)"}}
                  onMouseLeave={e=>{e.target.style.background="rgba(255,255,255,.07)";e.target.style.color="rgba(255,255,255,.55)"}}>
                  {s}
                </div>
              ))}
            </div>
          </div>
          {[
            { title:"Personal", links:[["Checking","personal"],["Savings","personal"],["Credit Cards","personal"],["Auto Loans","mortgages"],["Student Loans","personal"]] },
            { title:"Business", links:[["Business Checking","business"],["Loans","business"],["Merchant Services","business"],["Payroll","business"],["Insurance","business"]] },
            { title:"Invest", links:[["Portfolios","investments"],["IRAs","investments"],["Brokerage","investments"],["ETFs","investments"],["Advice","investments"]] },
            { title:"Company", links:[["About","about"],["Careers","careers"],["Press","about"],["Blog","blog"],["Contact","contact"]] },
          ].map(col => (
            <div key={col.title}>
              <h4 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"#fff",marginBottom:16,fontSize:"1rem" }}>{col.title}</h4>
              {col.links.map(([link,page]) => (
                <button key={link} onClick={() => navigate(page)} style={{ display:"block",background:"none",border:"none",cursor:"pointer",color:"rgba(255,255,255,.5)",fontSize:".83rem",padding:"5px 0",textAlign:"left",transition:"color .2s",fontFamily:"var(--sans)" }}
                  onMouseEnter={e=>e.target.style.color="var(--gold)"} onMouseLeave={e=>e.target.style.color="rgba(255,255,255,.5)"}>
                  {link}
                </button>
              ))}
            </div>
          ))}
        </div>
        {/* Trust badges */}
        <div style={{ padding:"24px 0 14px",display:"flex",flexWrap:"wrap",gap:20,alignItems:"center",justifyContent:"center",borderBottom:"1px solid rgba(255,255,255,.06)",marginBottom:14 }}>
          {[["🏛","FDIC Insured"],["🏠","Equal Housing"],["🔒","256-bit SSL"],["⭐","4.9/5 Rating"],["🏆","Best Bank 2026"]].map(([emoji,label]) => (
            <div key={label} style={{ display:"flex",alignItems:"center",gap:7,color:"rgba(255,255,255,.4)",fontSize:".75rem",fontFamily:"var(--mono)",letterSpacing:".05em" }}>
              <span style={{ fontSize:"1rem" }}>{emoji}</span> {label}
            </div>
          ))}
        </div>
        <div style={{ padding:"14px 0 20px",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12 }}>
          <p style={{ fontSize:".76rem",color:"rgba(255,255,255,.35)" }}>© 2026 Santuary Financial Services. All rights reserved.</p>
          <div style={{ display:"flex",gap:18 }}>
            {[
              { label: "Privacy", page: "privacy" },
              { label: "Terms", page: "terms" },
              { label: "Accessibility", page: "accessibility" },
              { label: "Sitemap", page: "sitemap" },
              { label: "Security", page: "security" }
            ].map(item => (
              <button key={item.page} onClick={() => navigate(item.page)} style={{ background:"none",border:"none",cursor:"pointer",color:"rgba(255,255,255,.35)",fontSize:".76rem",fontFamily:"var(--sans)",transition:"color .2s" }} onMouseEnter={e=>e.target.style.color="var(--gold)"} onMouseLeave={e=>e.target.style.color="rgba(255,255,255,.35)"}>{item.label}</button>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
//  PAGES
// ══════════════════════════════════════════════════════════════════════════════

// ── HOME PAGE ─────────────────────────────────────────────────────────────────
const HomePage = ({ navigate }) => {
  const [activeTab, setActiveTab] = useState("checking");
  const [heroSlide, setHeroSlide] = useState(0);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const slides = [
    { tag:"Zero-Fee Banking", h1:"Banking Built", h1b:"For Your Future", sub:"No monthly fees, no minimum balance. Just smart banking designed around your life.", cta1:"Open Free Account", cta2:"Explore Products" },
    { tag:"5.00% APY Savings", h1:"Make Your Money", h1b:"Work Harder", sub:"Our high-yield savings account earns 10× the national average. Fully liquid, FDIC insured.", cta1:"Open Savings Account", cta2:"See All Rates" },
    { tag:"Business Banking", h1:"Grow Your Business", h1b:"With Confidence", sub:"Business checking, SBA loans, merchant services, and payroll — all in one place.", cta1:"Open Business Account", cta2:"Learn More" },
  ];
  
  useEffect(() => { const t = setInterval(() => setHeroSlide(s => (s + 1) % slides.length), 6000); return () => clearInterval(t); }, []);

  // Fetch products from API
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/public/products');
        const data = await response.json();
        
        if (data.success && data.data.accountTypes) {
          const formattedProducts = data.data.accountTypes.map(accountType => ({
            icon: accountType.code.includes('checking') ? 'card' : 
                  accountType.code.includes('savings') ? 'dollar' : 
                  accountType.code.includes('business') ? 'briefcase' : 'home',
            title: accountType.name,
            desc: accountType.description,
            badge: accountType.interestRate ? `${(accountType.interestRate * 100).toFixed(2)}% APY` : 
                   accountType.monthlyFee === 0 ? 'No Monthly Fee' : 
                   `$${accountType.monthlyFee}/mo`,
            page: "personal"
          }));
          setProducts(formattedProducts);
        }
      } catch (error) {
        console.error('Error fetching products:', error);
        // Fallback products
        setProducts([
          { icon:"card",title:"Credit Cards",desc:"Earn up to 5% cash back on every purchase with zero annual fees.",badge:"Popular",page:"personal" },
          { icon:"home",title:"Home Mortgages",desc:"Low rates and flexible terms. Pre-approval in 24 hours.",badge:"6.75% APR",page:"mortgages" },
          { icon:"dollar",title:"High-Yield Savings",desc:"5.00% APY — 10× national average. No lock-in.",badge:"5.00% APY",page:"personal" },
        ]);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  if (loading) {
    return (
      <div className="page" style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "50vh" }}>
        <div>Loading products...</div>
      </div>
    );
  }

  const testimonials = [
    { name:"Sarah M.", role:"Small Business Owner", text:"Santuary funded my $250K expansion loan in 48 hours. The dashboard is incredible.", rating:5, avatar:"S" },
    { name:"James R.", role:"Homeowner", text:"Got a mortgage rate lower than anywhere else I checked. Closed in under 3 weeks.", rating:5, avatar:"J" },
    { name:"Priya K.", role:"Investor", text:"My portfolio is up 22% this year with their managed service. Genuinely impressive.", rating:5, avatar:"P" },
  ];

  const slide = slides[heroSlide];

  return (
    <div className="page">
      {/* ── Hero ── */}
      <section style={{ position:"relative",background:"linear-gradient(135deg,var(--forest) 0%,var(--emerald) 55%,var(--jade) 100%)",overflow:"hidden",minHeight:"92vh",display:"flex",alignItems:"center" }}>
        <div style={{ position:"absolute",inset:0,pointerEvents:"none" }}>
          {[...Array(6)].map((_,i) => <div key={i} style={{ position:"absolute",top:`${10+i*15}%`,left:`${5+i*17}%`,width:Math.random()*180+80,height:Math.random()*180+80,borderRadius:"50%",background:"rgba(201,168,76,0.03)",border:"1px solid rgba(201,168,76,0.06)",animation:`float ${5+i}s ease-in-out infinite`,animationDelay:`${i*0.7}s` }}/>)}
          {[...Array(8)].map((_,i) => <div key={i} style={{ position:"absolute",top:0,bottom:0,left:`${i*14}%`,width:1,background:"rgba(255,255,255,0.02)" }}/>)}
        </div>
        <div style={{ maxWidth:1280,margin:"0 auto",padding:"80px 24px",display:"grid",gridTemplateColumns:"1fr 1fr",gap:60,alignItems:"center",width:"100%",position:"relative",zIndex:1 }}>
          <div key={heroSlide} style={{ animation:"fadeUp .7s ease" }}>
            <div style={{ fontFamily:"var(--mono)",fontSize:".72rem",letterSpacing:".15em",textTransform:"uppercase",color:"var(--gold)",display:"flex",alignItems:"center",gap:10,marginBottom:16 }}>
              <span style={{ background:"rgba(201,168,76,.15)",border:"1px solid rgba(201,168,76,.3)",borderRadius:20,padding:"3px 12px" }}>★ {slide.tag}</span>
            </div>
            <h1 style={{ fontFamily:"var(--serif)",fontWeight:600,fontSize:"clamp(2.8rem,5vw,4.2rem)",color:"#fff",lineHeight:1.1,marginBottom:24 }}>
              {slide.h1}<br/><span style={{ fontStyle:"italic",color:"var(--gold)" }}>{slide.h1b}</span>
            </h1>
            <p style={{ fontSize:"1.1rem",color:"rgba(255,255,255,.75)",lineHeight:1.8,marginBottom:36,maxWidth:480 }}>{slide.sub}</p>
            <div style={{ display:"flex",gap:14,flexWrap:"wrap",marginBottom:40 }}>
              <button className="btn-primary" onClick={() => navigate("signup")} style={{ fontSize:"1rem",padding:"16px 36px" }}>{slide.cta1}</button>
              <button className="btn-ghost" onClick={() => navigate("personal")} style={{ fontSize:"1rem",padding:"16px 28px",display:"flex",alignItems:"center",gap:8 }}>{slide.cta2} <Icon name="arrow" size={16}/></button>
            </div>
            {/* Slider dots */}
            <div style={{ display:"flex",gap:8 }}>
              {slides.map((_,i) => <button key={i} onClick={() => setHeroSlide(i)} style={{ width:i===heroSlide?28:8,height:8,borderRadius:4,background:i===heroSlide?"var(--gold)":"rgba(255,255,255,.3)",border:"none",cursor:"pointer",transition:"all .3s" }}/>)}
            </div>
          </div>
          {/* Floating card visual */}
          <div style={{ display:"flex",justifyContent:"center",alignItems:"center" }}>
            <div style={{ position:"relative",width:380,height:440 }}>
              <div style={{ position:"absolute",top:0,left:0,width:320,height:195,borderRadius:18,background:"linear-gradient(135deg,#0B3D2E,#1E7A56)",border:"1px solid rgba(201,168,76,.4)",padding:28,boxShadow:"0 30px 60px rgba(0,0,0,.4)",animation:"float 4s ease-in-out infinite" }}>
                <div style={{ display:"flex",justifyContent:"space-between",marginBottom:30 }}>
                  <div style={{ fontFamily:"var(--mono)",color:"rgba(255,255,255,.5)",fontSize:".7rem",letterSpacing:2 }}>Santuary</div>
                  <div style={{ display:"flex" }}><div style={{ width:26,height:26,borderRadius:"50%",background:"var(--gold)",opacity:.9 }}/><div style={{ width:26,height:26,borderRadius:"50%",background:"var(--gold-lt)",opacity:.7,marginLeft:-8 }}/></div>
                </div>
                <div style={{ fontFamily:"var(--mono)",color:"rgba(255,255,255,.6)",fontSize:".85rem",letterSpacing:3,marginBottom:18 }}>•••• •••• •••• 4291</div>
                <div style={{ display:"flex",justifyContent:"space-between" }}>
                  <div><div style={{ fontSize:".62rem",color:"rgba(255,255,255,.4)",marginBottom:2 }}>CARD HOLDER</div><div style={{ fontFamily:"var(--serif)",color:"#fff",fontSize:".9rem" }}>ALEX JOHNSON</div></div>
                  <div><div style={{ fontSize:".62rem",color:"rgba(255,255,255,.4)",marginBottom:2 }}>EXPIRES</div><div style={{ fontFamily:"var(--mono)",color:"#fff",fontSize:".9rem" }}>12/28</div></div>
                </div>
              </div>
              <div style={{ position:"absolute",top:80,left:40,width:320,height:195,borderRadius:18,background:"linear-gradient(135deg,var(--gold),#A8822A)",border:"1px solid rgba(255,255,255,.2)",padding:28,boxShadow:"0 20px 50px rgba(201,168,76,.3)",animation:"float 4s ease-in-out infinite",animationDelay:"1.2s" }}>
                <div style={{ display:"flex",justifyContent:"space-between",marginBottom:30 }}>
                  <div style={{ fontFamily:"var(--mono)",color:"rgba(0,0,0,.4)",fontSize:".7rem",letterSpacing:2 }}>Santuary</div>
                  <div style={{ fontFamily:"var(--serif)",color:"rgba(0,0,0,.5)",fontSize:".75rem",fontStyle:"italic" }}>PREMIUM GOLD</div>
                </div>
                <div style={{ fontFamily:"var(--mono)",color:"rgba(0,0,0,.5)",fontSize:".85rem",letterSpacing:3,marginBottom:18 }}>•••• •••• •••• 8847</div>
                <div style={{ display:"flex",justifyContent:"space-between" }}>
                  <div><div style={{ fontSize:".62rem",color:"rgba(0,0,0,.4)",marginBottom:2 }}>CARD HOLDER</div><div style={{ fontFamily:"var(--serif)",color:"rgba(0,0,0,.7)",fontSize:".9rem" }}>MORGAN LEE</div></div>
                  <div><div style={{ fontSize:".62rem",color:"rgba(0,0,0,.4)",marginBottom:2 }}>EXPIRES</div><div style={{ fontFamily:"var(--mono)",color:"rgba(0,0,0,.6)",fontSize:".9rem" }}>09/29</div></div>
                </div>
              </div>
              {/* Balance widget */}
              <div style={{ position:"absolute",bottom:0,right:0,background:"rgba(255,255,255,.95)",backdropFilter:"blur(10px)",borderRadius:14,padding:"18px 22px",boxShadow:"0 10px 30px rgba(0,0,0,.15)",border:"1px solid rgba(201,168,76,.2)",animation:"float 5s ease-in-out infinite",animationDelay:".5s" }}>
                <div style={{ fontSize:".72rem",color:"var(--muted)",marginBottom:4 }}>Total Balance</div>
                <div style={{ fontFamily:"var(--serif)",fontSize:"1.6rem",fontWeight:700,color:"var(--forest)" }}>$48,250.00</div>
                <div style={{ fontSize:".75rem",color:"var(--jade)",display:"flex",alignItems:"center",gap:4,marginTop:4 }}><Icon name="trending" size={13} color="var(--jade)"/> +2.4% this month</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Stats ── */}
      <section style={{ background:"#fff",padding:"55px 24px",borderBottom:"1px solid #eee" }}>
        <div style={{ maxWidth:1100,margin:"0 auto",display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:30 }}>
          <Counter end={2} suffix="M+" label="Active Customers"/>
          <Counter end={850} suffix="+" label="Branch Locations"/>
          <Counter end={14} suffix=" Yrs" label="Years of Service"/>
          <Counter end={99} suffix=".8%" label="Satisfaction Rate"/>
        </div>
      </section>

      {/* ── Quick Account Switcher ── */}
      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:1000,margin:"0 auto" }}>
          <div style={{ textAlign:"center",marginBottom:36 }}>
            <div className="section-label" style={{ justifyContent:"center" }}>Our Accounts</div>
            <h2 className="section-title" style={{ fontSize:"clamp(2rem,4vw,2.8rem)",marginBottom:14 }}>Find Your Perfect Account</h2>
          </div>
          <div style={{ display:"flex",gap:0,background:"#fff",borderRadius:12,border:"1px solid #eee",overflow:"hidden",marginBottom:32 }}>
            {[["checking","card","Checking"],["savings","dollar","Savings"],["credit","sparkle","Credit"],["business","building","Business"]].map(([tab,icon,label]) => (
              <button key={tab} onClick={() => setActiveTab(tab)} style={{ flex:1,padding:"16px 10px",background:activeTab===tab?"var(--forest)":"transparent",color:activeTab===tab?"#fff":"var(--muted)",border:"none",cursor:"pointer",fontFamily:"var(--sans)",fontWeight:600,fontSize:".88rem",display:"flex",flexDirection:"column",alignItems:"center",gap:7,transition:"all .25s",borderRight:"1px solid #eee" }}>
                <Icon name={icon} size={18} color={activeTab===tab?"var(--gold)":"currentColor"}/>{label}
              </button>
            ))}
          </div>
          <div style={{ background:"#fff",borderRadius:16,border:"1px solid #eee",padding:36,display:"grid",gridTemplateColumns:"1fr 1fr",gap:36,alignItems:"center" }}>
            {activeTab==="checking" && <>
              <div><h3 style={{ fontFamily:"var(--serif)",fontSize:"1.6rem",fontWeight:600,color:"var(--forest)",marginBottom:10 }}>Essential Checking</h3><p style={{ color:"var(--muted)",lineHeight:1.7,marginBottom:20 }}>No monthly fees, unlimited transactions, free debit card, Zelle® transfers, and mobile check deposit.</p>{["No monthly fee","Free debit card","Mobile deposit","Zelle® enabled","Overdraft protection"].map(f=><div key={f} style={{ display:"flex",alignItems:"center",gap:10,marginBottom:8,fontSize:".88rem" }}><Icon name="check" size={15} color="var(--jade)"/>{f}</div>)}</div>
              <div style={{ textAlign:"center" }}><div style={{ fontFamily:"var(--serif)",fontSize:"3rem",fontWeight:700,color:"var(--forest)",marginBottom:4 }}>$0<span style={{ fontSize:"1rem",color:"var(--muted)" }}>/mo</span></div><div style={{ color:"var(--jade)",fontSize:".88rem",marginBottom:24 }}>No minimum balance required</div><button className="btn-primary" onClick={() => navigate("signup")} style={{ width:"100%" }}>Open Checking Account</button></div>
            </>}
            {activeTab==="savings" && <>
              <div><h3 style={{ fontFamily:"var(--serif)",fontSize:"1.6rem",fontWeight:600,color:"var(--forest)",marginBottom:10 }}>High-Yield Savings</h3><p style={{ color:"var(--muted)",lineHeight:1.7,marginBottom:20 }}>Earn 5.00% APY — 10× the national average. No lock-in periods. Access anytime, FDIC insured.</p>{["5.00% APY","No minimum","FDIC insured","Automatic transfers","Goal tracking"].map(f=><div key={f} style={{ display:"flex",alignItems:"center",gap:10,marginBottom:8,fontSize:".88rem" }}><Icon name="check" size={15} color="var(--jade)"/>{f}</div>)}</div>
              <div style={{ textAlign:"center" }}><div style={{ fontFamily:"var(--serif)",fontSize:"3rem",fontWeight:700,color:"var(--jade)",marginBottom:4 }}>5.00%<span style={{ fontSize:"1rem",color:"var(--muted)" }}> APY</span></div><div style={{ color:"var(--muted)",fontSize:".88rem",marginBottom:24 }}>National average: 0.46% APY</div><button className="btn-primary" onClick={() => navigate("signup")} style={{ width:"100%" }}>Open Savings Account</button></div>
            </>}
            {activeTab==="credit" && <>
              <div><h3 style={{ fontFamily:"var(--serif)",fontSize:"1.6rem",fontWeight:600,color:"var(--forest)",marginBottom:10 }}>Premium Cash Back Card</h3><p style={{ color:"var(--muted)",lineHeight:1.7,marginBottom:20 }}>Earn 5% on groceries, 3% on gas & dining, and 1.5% on everything else. No annual fee.</p>{["5% groceries","3% gas & dining","$200 welcome bonus","No foreign fees","Travel insurance"].map(f=><div key={f} style={{ display:"flex",alignItems:"center",gap:10,marginBottom:8,fontSize:".88rem" }}><Icon name="check" size={15} color="var(--jade)"/>{f}</div>)}</div>
              <div style={{ textAlign:"center" }}><div style={{ fontFamily:"var(--serif)",fontSize:"3rem",fontWeight:700,color:"var(--gold)",marginBottom:4 }}>5%<span style={{ fontSize:"1rem",color:"var(--muted)" }}> cash back</span></div><div style={{ color:"var(--muted)",fontSize:".88rem",marginBottom:24 }}>$200 welcome bonus after $500 spend</div><button className="btn-primary" onClick={() => navigate("signup")} style={{ width:"100%" }}>Apply for Card</button></div>
            </>}
            {activeTab==="business" && <>
              <div><h3 style={{ fontFamily:"var(--serif)",fontSize:"1.6rem",fontWeight:600,color:"var(--forest)",marginBottom:10 }}>Business Checking</h3><p style={{ color:"var(--muted)",lineHeight:1.7,marginBottom:20 }}>Unlimited transactions, free ACH transfers, dedicated relationship manager, and same-day deposits.</p>{["Unlimited transactions","Free wire transfers","Dedicated manager","Same-day deposits","Business debit card"].map(f=><div key={f} style={{ display:"flex",alignItems:"center",gap:10,marginBottom:8,fontSize:".88rem" }}><Icon name="check" size={15} color="var(--jade)"/>{f}</div>)}</div>
              <div style={{ textAlign:"center" }}><div style={{ fontFamily:"var(--serif)",fontSize:"3rem",fontWeight:700,color:"var(--forest)",marginBottom:4 }}>$0<span style={{ fontSize:"1rem",color:"var(--muted)" }}>/mo*</span></div><div style={{ color:"var(--muted)",fontSize:".88rem",marginBottom:24 }}>*With $5K avg. monthly balance</div><button className="btn-primary" onClick={() => navigate("signup")} style={{ width:"100%" }}>Open Business Account</button></div>
            </>}
          </div>
        </div>
      </section>

      {/* ── Products Grid ── */}
      <section style={{ padding:"80px 24px",background:"#fff" }}>
        <div style={{ maxWidth:1280,margin:"0 auto" }}>
          <div style={{ textAlign:"center",marginBottom:55 }}>
            <div className="section-label" style={{ justifyContent:"center" }}>Our Products</div>
            <h2 className="section-title" style={{ fontSize:"clamp(2rem,4vw,3rem)",marginBottom:14 }}>Everything You Need,<br/><span style={{ fontStyle:"italic" }}>All in One Place</span></h2>
            <p style={{ color:"var(--muted)",maxWidth:500,margin:"0 auto",lineHeight:1.7 }}>From everyday banking to long-term wealth management, Santuary has a solution for every financial goal.</p>
          </div>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:24 }}>
            {products.map((p,i) => (
              <button key={p.title} className="card-hover" onClick={() => navigate(p.page)} style={{ background:"var(--ivory)",border:"1px solid #eee",borderRadius:14,padding:32,textAlign:"left",cursor:"pointer",animation:`fadeUp .6s ease ${i*.1}s both`,position:"relative",overflow:"hidden",borderTop:"3px solid var(--jade)" }}>
                {p.badge && <div style={{ position:"absolute",top:16,right:16,background:"var(--jade)",color:"#fff",fontSize:".68rem",padding:"3px 10px",borderRadius:20,fontWeight:600 }}>{p.badge}</div>}
                <div style={{ width:50,height:50,borderRadius:12,background:"linear-gradient(135deg,var(--forest),var(--jade))",display:"flex",alignItems:"center",justifyContent:"center",marginBottom:18 }}><Icon name={p.icon} size={24} color="#fff"/></div>
                <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,fontSize:"1.2rem",color:"var(--forest)",marginBottom:8 }}>{p.title}</h3>
                <p style={{ fontSize:".87rem",color:"var(--muted)",lineHeight:1.7,marginBottom:16 }}>{p.desc}</p>
                <div style={{ display:"flex",alignItems:"center",gap:6,color:"var(--jade)",fontSize:".85rem",fontWeight:600 }}>Learn more <Icon name="arrow" size={15} color="var(--jade)"/></div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── Testimonials ── */}
      <section style={{ padding:"90px 24px",background:"#fff" }}>
        <div style={{ maxWidth:1280,margin:"0 auto" }}>
          <div style={{ textAlign:"center",marginBottom:50 }}>
            <div className="section-label" style={{ justifyContent:"center" }}>Testimonials</div>
            <h2 className="section-title" style={{ fontSize:"clamp(2rem,3vw,2.6rem)" }}>Trusted by Millions</h2>
          </div>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:28 }}>
            {testimonials.map((t,i) => (
              <div key={t.name} className="card-hover" style={{ background:"var(--ivory)",borderRadius:14,padding:32,border:"1px solid #eee",animation:`fadeUp .6s ease ${i*.15}s both` }}>
                <div style={{ display:"flex",gap:3,marginBottom:18 }}>{[...Array(t.rating)].map((_,j) => <Icon key={j} name="star" size={16} color="var(--gold)"/>)}</div>
                <p style={{ color:"var(--charcoal)",lineHeight:1.8,marginBottom:24,fontStyle:"italic",fontSize:".95rem" }}>"{t.text}"</p>
                <div style={{ display:"flex",alignItems:"center",gap:12 }}>
                  <div style={{ width:42,height:42,borderRadius:"50%",background:"linear-gradient(135deg,var(--forest),var(--jade))",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontFamily:"var(--serif)",fontWeight:600 }}>{t.avatar}</div>
                  <div><div style={{ fontWeight:600,fontSize:".9rem",color:"var(--forest)" }}>{t.name}</div><div style={{ fontSize:".78rem",color:"var(--muted)" }}>{t.role}</div></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Rates Banner ── */}
      <section style={{ background:"linear-gradient(90deg,var(--gold),#B8922A,var(--gold-lt))",padding:"26px 24px" }}>
        <div style={{ maxWidth:1280,margin:"0 auto",display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:16 }}>
          <div style={{ display:"flex",gap:40,flexWrap:"wrap" }}>
            {[["High-Yield Savings","5.00% APY"],["30-Yr Mortgage","6.75% APR"],["Auto Loan","3.99% APR"],["Personal Loan","8.49% APR"],["Cash Back Card","5% on Groceries"]].map(([label,rate]) => (
              <div key={label}><div style={{ fontSize:".72rem",color:"rgba(0,0,0,.5)",fontWeight:500,letterSpacing:.05 }}>{label}</div><div style={{ fontFamily:"var(--serif)",fontWeight:700,fontSize:"1.3rem",color:"var(--forest)" }}>{rate}</div></div>
            ))}
          </div>
          <button className="btn-outline" onClick={() => navigate("mortgages")} style={{ color:"var(--forest)",borderColor:"var(--forest)",flexShrink:0 }}>All Rates</button>
        </div>
      </section>
    </div>
  );
};

// ── PERSONAL BANKING PAGE ─────────────────────────────────────────────────────
const PersonalPage = ({ navigate }) => {
  const [cards, setCards] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch cards and accounts from API
  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch user's cards
        const cardsResponse = await fetch('http://localhost:5000/api/banking/cards', {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (cardsResponse.ok) {
          const cardsData = await cardsResponse.json();
          if (cardsData.success) {
            setCards(cardsData.data.cards || []);
          }
        }

        // Fetch account types for display
        const accountsResponse = await fetch('http://localhost:5000/api/public/products');
        if (accountsResponse.ok) {
          const accountsData = await accountsResponse.json();
          if (accountsData.success) {
            const formattedAccounts = accountsData.data.accountTypes.map(accountType => ({
              name: accountType.name,
              price: accountType.monthlyFee === 0 ? '$0/mo' : `$${accountType.monthlyFee}/mo`,
              sub: accountType.interestRate ? `${(accountType.interestRate * 100).toFixed(2)}% APY` : 'No minimums',
              features: [
                "Free debit card",
                "Mobile deposit", 
                "Zelle®",
                "Overdraft protection",
                accountType.monthlyFee === 0 ? "No monthly fee" : "Priority support"
              ].slice(0, 5),
              highlight: accountType.code.includes('preferred')
            }));
            setAccounts(formattedAccounts);
          }
        } else {
          const errorText = await accountsResponse.text();
          console.error('Accounts API error:', accountsResponse.status, errorText);
        }
      } catch (error) {
        console.error('Error fetching data:', error);
        // Fallback data
        setCards([
          { name:"Cash Back Everyday", apr:"19.99%", cashback:"5% groceries, 3% gas, 1.5% all else", fee:"$0", bonus:"$200 after $500 spend", color:"linear-gradient(135deg,#0B3D2E,#1E7A56)" },
        ]);
        setAccounts([
          { name:"Essential Checking", price:"$0/mo", sub:"No minimums", features:["Free debit card","Mobile deposit","Zelle®","Overdraft protection","No monthly fee"], highlight:false },
          { name:"Preferred Checking", price:"$12/mo", sub:"Interest-bearing", features:["Everything in Essential","Earns interest","ATM reimbursements","Priority support","Free wire transfers"], highlight:true },
        ]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="page" style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "50vh" }}>
        <div>Loading banking products...</div>
      </div>
    );
  }
  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"80px 24px 60px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Personal Banking</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:16 }}>Banking Made <span style={{ fontStyle:"italic",color:"var(--gold)" }}>Personal</span></h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:500,margin:"0 auto 32px",lineHeight:1.7 }}>Checking, savings, credit cards, and loans — everything designed around your life.</p>
        <button className="btn-primary" onClick={() => navigate("signup")}>Open an Account</button>
      </div>
      {/* Accounts */}
      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:1100,margin:"0 auto" }}>
          <h2 className="section-title" style={{ textAlign:"center",fontSize:"2.2rem",marginBottom:50 }}>Choose Your Account</h2>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:24 }}>
            {accounts.map((a,i) => (
              <div key={a.name} className="card-hover" style={{ background:"#fff",borderRadius:16,padding:36,border:a.highlight?"2px solid var(--jade)":"1px solid #eee",position:"relative",animation:`fadeUp .6s ease ${i*.15}s both` }}>
                {a.highlight && <div style={{ position:"absolute",top:-14,left:"50%",transform:"translateX(-50%)",background:"var(--jade)",color:"#fff",fontSize:".75rem",fontWeight:600,padding:"4px 16px",borderRadius:20 }}>Most Popular</div>}
                <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.35rem",fontWeight:600,color:"var(--forest)",marginBottom:4 }}>{a.name}</h3>
                <div style={{ fontSize:".82rem",color:"var(--muted)",marginBottom:14 }}>{a.sub}</div>
                <div style={{ fontFamily:"var(--serif)",fontSize:"2rem",fontWeight:700,color:a.highlight?"var(--jade)":"var(--forest)",marginBottom:24 }}>{a.price}</div>
                <ul style={{ listStyle:"none",marginBottom:30 }}>
                  {a.features.map(f => <li key={f} style={{ display:"flex",alignItems:"center",gap:10,padding:"7px 0",borderBottom:"1px solid #f5f5f5",fontSize:".88rem",color:"var(--charcoal)" }}><Icon name="check" size={16} color="var(--jade)"/>{f}</li>)}
                </ul>
                <button className={a.highlight?"btn-primary":"btn-outline"} onClick={() => navigate("signup")} style={{ width:"100%",textAlign:"center" }}>Open Account</button>
              </div>
            ))}
          </div>
        </div>
      </section>
      {/* Credit Cards */}
      <section style={{ padding:"80px 24px",background:"var(--forest)" }}>
        <div style={{ maxWidth:1100,margin:"0 auto" }}>
          <div style={{ textAlign:"center",marginBottom:50 }}>
            <div className="section-label" style={{ justifyContent:"center",color:"var(--gold)" }}>Credit Cards</div>
            <h2 style={{ fontFamily:"var(--serif)",fontSize:"2.4rem",fontWeight:600,color:"#fff",marginBottom:14 }}>Cards That Work As Hard As You Do</h2>
          </div>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:24 }}>
            {cards.map((card,i) => (
              <div key={card.name} className="card-hover" style={{ background:"rgba(255,255,255,.06)",borderRadius:16,overflow:"hidden",border:"1px solid rgba(255,255,255,.1)",animation:`fadeUp .6s ease ${i*.15}s both` }}>
                <div style={{ background:card.color,height:140,padding:24,position:"relative" }}>
                  <div style={{ fontFamily:"var(--mono)",fontSize:".68rem",letterSpacing:2,color:"rgba(255,255,255,.6)",marginBottom:24 }}>Santuary</div>
                  <div style={{ fontFamily:"var(--mono)",color:"rgba(255,255,255,.7)",fontSize:".8rem",letterSpacing:3 }}>•••• •••• •••• ****</div>
                  <div style={{ position:"absolute",top:16,right:16,display:"flex" }}><div style={{ width:24,height:24,borderRadius:"50%",background:"var(--gold)",opacity:.9 }}/><div style={{ width:24,height:24,borderRadius:"50%",background:"var(--gold-lt)",opacity:.7,marginLeft:-8 }}/></div>
                </div>
                <div style={{ padding:24 }}>
                  <h4 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"#fff",fontSize:"1.1rem",marginBottom:16 }}>{card.name}</h4>
                  {[["Rewards",card.cashback],["APR",card.apr],["Annual Fee",card.fee],["Welcome",card.bonus]].map(([k,v]) => (
                    <div key={k} style={{ display:"flex",justifyContent:"space-between",padding:"8px 0",borderBottom:"1px solid rgba(255,255,255,.07)",fontSize:".82rem" }}>
                      <span style={{ color:"rgba(255,255,255,.5)" }}>{k}</span>
                      <span style={{ color:"rgba(255,255,255,.85)",textAlign:"right",maxWidth:"60%" }}>{v}</span>
                    </div>
                  ))}
                  <button className="btn-primary" onClick={() => navigate("signup")} style={{ width:"100%",textAlign:"center",marginTop:18,fontSize:".85rem" }}>Apply Now</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

// ── INVESTMENTS PAGE ──────────────────────────────────────────────────────────
const InvestmentsPage = ({ navigate }) => {
  const [risk, setRisk] = useState("balanced");
  const portfolios = {
    conservative: { ret:"5–7%", alloc:[["Bonds",55,"#4CAF50"],["Stocks",30,"#2196F3"],["Cash",10,"#FF9800"],["Alts",5,"#9C27B0"]] },
    balanced:     { ret:"8–10%",alloc:[["Stocks",55,"#2196F3"],["Bonds",30,"#4CAF50"],["Real Estate",10,"#FF9800"],["Alts",5,"#9C27B0"]] },
    growth:       { ret:"11–14%",alloc:[["US Stocks",45,"#2196F3"],["Intl Stocks",30,"#3F51B5"],["Real Estate",15,"#FF9800"],["Alts",10,"#9C27B0"]] },
  };
  const port = portfolios[risk];
  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"80px 24px 60px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Wealth Management</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:16 }}>Grow Your Wealth<br/><span style={{ fontStyle:"italic",color:"var(--gold)" }}>With Confidence</span></h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:500,margin:"0 auto 32px",lineHeight:1.7 }}>Expert-managed portfolios, IRAs, brokerage accounts, and personalized financial planning.</p>
        <button className="btn-primary" onClick={() => navigate("signup")}>Start Investing Today</button>
      </div>
      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:1200,margin:"0 auto" }}>
          {/* Portfolio builder */}
          <div style={{ background:"#fff",borderRadius:20,padding:44,border:"1px solid #eee",marginBottom:60 }}>
            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:50,alignItems:"center" }}>
              <div>
                <h2 className="section-title" style={{ fontSize:"2rem",marginBottom:16 }}>Build Your Portfolio</h2>
                <p style={{ color:"var(--muted)",marginBottom:28,lineHeight:1.7 }}>Choose your risk profile and we'll design a diversified portfolio. Minimum investment: $1,000.</p>
                <div style={{ display:"flex",gap:10,marginBottom:28 }}>
                  {["conservative","balanced","growth"].map(r => (
                    <button key={r} onClick={() => setRisk(r)} style={{ flex:1,padding:"12px 8px",borderRadius:8,border:risk===r?"2px solid var(--jade)":"1.5px solid #eee",background:risk===r?"rgba(30,122,86,.08)":"#fff",color:risk===r?"var(--jade)":"var(--muted)",fontWeight:risk===r?700:400,cursor:"pointer",fontFamily:"var(--sans)",textTransform:"capitalize",fontSize:".85rem",transition:"all .2s" }}>
                      {r}
                    </button>
                  ))}
                </div>
                <div style={{ background:"var(--cream)",borderRadius:12,padding:20,marginBottom:24 }}>
                  <div style={{ fontSize:".8rem",color:"var(--muted)",marginBottom:4 }}>Expected Annual Return</div>
                  <div style={{ fontFamily:"var(--serif)",fontSize:"2rem",fontWeight:700,color:"var(--forest)" }}>{port.ret}</div>
                </div>
                {port.alloc.map(([name,pct,color]) => (
                  <div key={name} style={{ marginBottom:12 }}>
                    <div style={{ display:"flex",justifyContent:"space-between",marginBottom:5,fontSize:".83rem" }}>
                      <span style={{ color:"var(--charcoal)",fontWeight:500 }}>{name}</span><span style={{ color:"var(--muted)" }}>{pct}%</span>
                    </div>
                    <div className="progress-bar"><div className="progress-fill" style={{ "--tw":pct+"%",background:color }}/></div>
                  </div>
                ))}
                <button className="btn-primary" onClick={() => navigate("signup")} style={{ width:"100%",marginTop:20,textAlign:"center" }}>Open Investment Account</button>
              </div>
              <div>
                <div style={{ display:"flex",flexDirection:"column",gap:16 }}>
                  {[{ icon:"trending",title:"Managed Portfolios",desc:"AI-powered rebalancing with human oversight. Conservative, Balanced, or Growth.",badge:"Hands-Free" },
                    { icon:"gift",title:"Roth IRA",desc:"Tax-free growth. Contribute up to $7,000/yr ($8K if 50+).",badge:"Tax-Free" },
                    { icon:"chart",title:"Self-Directed Brokerage",desc:"$0 commissions on stocks & ETFs. Advanced charting & research.",badge:"$0 Commission" },
                    { icon:"globe",title:"International Investing",desc:"Access 50+ global markets. Hedge currency risk with our FX tools.",badge:"Global" }].map((item,i) => (
                    <div key={item.title} style={{ display:"flex",gap:14,padding:18,borderRadius:12,background:"var(--ivory)",border:"1px solid #eee" }}>
                      <div style={{ width:44,height:44,borderRadius:10,background:"linear-gradient(135deg,var(--forest),var(--jade))",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}><Icon name={item.icon} size={20} color="#fff"/></div>
                      <div style={{ flex:1 }}>
                        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4 }}>
                          <h4 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:".95rem" }}>{item.title}</h4>
                          <span className="chip" style={{ fontSize:".65rem" }}>{item.badge}</span>
                        </div>
                        <p style={{ color:"var(--muted)",fontSize:".82rem",lineHeight:1.5 }}>{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

// ── MORTGAGES / LOANS PAGE ────────────────────────────────────────────────────
const MortgagesPage = ({ navigate }) => {
  const [loanAmt, setLoanAmt] = useState(350000);
  const [rate, setRate] = useState(6.75);
  const [term, setTerm] = useState(30);
  const [down, setDown] = useState(70000);
  const monthly = ((loanAmt-down) * (rate/100/12) * Math.pow(1+rate/100/12,term*12)) / (Math.pow(1+rate/100/12,term*12)-1);
  const loanTypes = [
    { icon:"home",title:"30-Year Fixed",rate:"6.75% APR",desc:"Stable monthly payments. Most popular choice for first-time buyers." },
    { icon:"trending",title:"15-Year Fixed",rate:"6.25% APR",desc:"Pay off sooner, build equity faster, save on interest." },
    { icon:"repeat",title:"5/1 ARM",rate:"5.99% APR",desc:"Lower initial rate. Great if you plan to move within 5–7 years." },
    { icon:"shield",title:"VA Loan",rate:"5.75% APR",desc:"For veterans and service members. Zero down payment required." },
    { icon:"gift",title:"FHA Loan",rate:"6.50% APR",desc:"Low down payment (3.5%). For buyers with lower credit scores." },
    { icon:"building",title:"HELOC",rate:"Prime + 0.5%",desc:"Tap your home equity as a flexible line of credit." },
  ];
  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"80px 24px 60px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Mortgages & Loans</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:16 }}>Your Dream Home<br/><span style={{ fontStyle:"italic",color:"var(--gold)" }}>Starts Here</span></h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:500,margin:"0 auto 32px",lineHeight:1.7 }}>Competitive rates, flexible terms, and dedicated advisors to guide every step.</p>
        <button className="btn-primary" onClick={() => navigate("signup")}>Get Pre-Approved</button>
      </div>
      {/* Loan Types */}
      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:1200,margin:"0 auto" }}>
          <h2 className="section-title" style={{ textAlign:"center",fontSize:"2.2rem",marginBottom:50 }}>Loan Products</h2>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:22,marginBottom:70 }}>
            {loanTypes.map((l,i) => (
              <div key={l.title} className="card-hover" style={{ background:"#fff",borderRadius:14,padding:28,border:"1px solid #eee",animation:`fadeUp .6s ease ${i*.1}s both`,borderTop:"3px solid var(--jade)" }}>
                <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:16 }}>
                  <div style={{ width:44,height:44,borderRadius:10,background:"linear-gradient(135deg,var(--forest),var(--jade))",display:"flex",alignItems:"center",justifyContent:"center" }}><Icon name={l.icon} size={20} color="#fff"/></div>
                  <span className="chip">{l.rate}</span>
                </div>
                <h4 style={{ fontFamily:"var(--serif)",fontSize:"1.15rem",fontWeight:600,color:"var(--forest)",marginBottom:8 }}>{l.title}</h4>
                <p style={{ color:"var(--muted)",fontSize:".85rem",lineHeight:1.6,marginBottom:16 }}>{l.desc}</p>
                <button onClick={() => navigate("signup")} style={{ background:"none",border:"none",cursor:"pointer",color:"var(--jade)",fontSize:".85rem",fontWeight:600,display:"flex",alignItems:"center",gap:6,fontFamily:"var(--sans)",padding:0 }}>Apply Now <Icon name="arrow" size={14} color="var(--jade)"/></button>
              </div>
            ))}
          </div>
          {/* Calculator */}
          <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:48,alignItems:"start" }}>
            <div>
              <h2 className="section-title" style={{ fontSize:"2rem",marginBottom:8 }}>Mortgage Calculator</h2>
              <p style={{ color:"var(--muted)",marginBottom:32,lineHeight:1.6 }}>Estimate your monthly payment in seconds.</p>
              {[{ label:"Home Price",value:loanAmt,min:50000,max:2000000,step:5000,fmt:v=>`$${v.toLocaleString()}`,set:setLoanAmt },
                { label:"Down Payment",value:down,min:0,max:loanAmt*.5,step:1000,fmt:v=>`$${v.toLocaleString()} (${((v/loanAmt)*100).toFixed(0)}%)`,set:setDown },
                { label:"Interest Rate",value:rate,min:1,max:15,step:.05,fmt:v=>`${v.toFixed(2)}%`,set:setRate },
                { label:"Loan Term",value:term,min:5,max:30,step:5,fmt:v=>`${v} yrs`,set:setTerm },
              ].map(f => (
                <div key={f.label} style={{ marginBottom:22 }}>
                  <div style={{ display:"flex",justifyContent:"space-between",marginBottom:8 }}>
                    <label style={{ fontSize:".88rem",fontWeight:500 }}>{f.label}</label>
                    <span style={{ fontFamily:"var(--mono)",fontSize:".88rem",color:"var(--jade)",fontWeight:600 }}>{f.fmt(f.value)}</span>
                  </div>
                  <input type="range" min={f.min} max={f.max} step={f.step} value={f.value} onChange={e=>f.set(parseFloat(e.target.value))} style={{ width:"100%",accentColor:"var(--jade)",height:4,background:"none",border:"none",padding:0,cursor:"pointer" }}/>
                </div>
              ))}
            </div>
            <div style={{ background:"var(--forest)",borderRadius:20,padding:40,color:"#fff",textAlign:"center" }}>
              <div style={{ fontSize:".85rem",color:"rgba(255,255,255,.6)",marginBottom:12 }}>Est. Monthly Payment</div>
              <div style={{ fontFamily:"var(--serif)",fontSize:"3.5rem",fontWeight:700,color:"var(--gold)",marginBottom:4 }}>
                ${isNaN(monthly)||monthly<0?0:monthly.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g,",")}
              </div>
              <div style={{ fontSize:".78rem",color:"rgba(255,255,255,.4)",marginBottom:28 }}>Principal & Interest only · Taxes & insurance extra</div>
              <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:28 }}>
                {[["Home Price",`$${loanAmt.toLocaleString()}`],["Down Payment",`$${down.toLocaleString()}`],["Loan Amount",`$${(loanAmt-down).toLocaleString()}`],["Total Paid",`$${(isNaN(monthly)||monthly<0?0:monthly*term*12).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g,",")}`]].map(([k,v]) => (
                  <div key={k} style={{ background:"rgba(255,255,255,.07)",borderRadius:10,padding:"12px 16px" }}>
                    <div style={{ fontSize:".68rem",color:"rgba(255,255,255,.45)",marginBottom:3 }}>{k}</div>
                    <div style={{ fontFamily:"var(--mono)",fontSize:".9rem",fontWeight:600 }}>{v}</div>
                  </div>
                ))}
              </div>
              <button className="btn-primary" onClick={() => navigate("signup")} style={{ width:"100%" }}>Apply for This Loan</button>
              <p style={{ fontSize:".72rem",color:"rgba(255,255,255,.3)",marginTop:12 }}>Rates are illustrative. Subject to credit approval.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

// ── BUSINESS PAGE ─────────────────────────────────────────────────────────────
const BusinessPage = ({ navigate }) => {
  const plans = [
    { name:"Starter", price:"$0", sub:"/mo with $5K balance", features:["250 transactions/mo","Free debit cards (2)","Online banking","Basic reporting","Email support"], cta:"Get Started" },
    { name:"Growth", price:"$25", sub:"/mo", features:["Unlimited transactions","Free debit cards (5)","Merchant services","Advanced analytics","Priority phone support","Free wire transfers"], cta:"Most Popular", highlight:true },
    { name:"Enterprise", price:"Custom", sub:"pricing", features:["Everything in Growth","Dedicated banker","Custom integrations","Multi-user access","SLA guarantee","24/7 concierge"], cta:"Contact Sales" },
  ];
  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"80px 24px 60px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Business Banking</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:16 }}>Power Your <span style={{ fontStyle:"italic",color:"var(--gold)" }}>Business Forward</span></h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:520,margin:"0 auto 32px",lineHeight:1.7 }}>Complete business banking solutions — from day-to-day operations to long-term growth financing.</p>
        <button className="btn-primary" onClick={() => navigate("signup")}>Open a Business Account</button>
      </div>
      {/* Services grid */}
      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:1200,margin:"0 auto" }}>
          <h2 className="section-title" style={{ textAlign:"center",fontSize:"2.2rem",marginBottom:50 }}>Everything Your Business Needs</h2>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:22,marginBottom:70 }}>
            {[{ icon:"building",title:"Business Checking",desc:"Unlimited transactions, free ACH, dedicated manager, and same-day deposits. Scale from startup to enterprise." },
              { icon:"dollar",title:"SBA & Business Loans",desc:"Up to $5M in working capital, equipment financing, and lines of credit. Fast approval, competitive rates." },
              { icon:"users",title:"Merchant Services",desc:"Accept all payment methods. In-store POS, online checkout, invoicing, and real-time analytics." },
              { icon:"briefcase",title:"Payroll & HR",desc:"Streamline payroll, taxes, benefits, and compliance. Integrates with QuickBooks, ADP, and Gusto." }].map((item,i) => (
              <div key={item.title} className="card-hover" style={{ background:"#fff",borderRadius:16,padding:36,border:"1px solid #eee",display:"flex",gap:22,animation:`fadeUp .6s ease ${i*.12}s both` }}>
                <div style={{ width:54,height:54,borderRadius:14,background:"linear-gradient(135deg,var(--forest),var(--jade))",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}><Icon name={item.icon} size={24} color="#fff"/></div>
                <div><h3 style={{ fontFamily:"var(--serif)",fontSize:"1.2rem",fontWeight:600,color:"var(--forest)",marginBottom:8 }}>{item.title}</h3><p style={{ color:"var(--muted)",fontSize:".87rem",lineHeight:1.7,marginBottom:16 }}>{item.desc}</p><button className="btn-outline" onClick={() => navigate("signup")} style={{ padding:"8px 20px",fontSize:".82rem" }}>Learn More</button></div>
              </div>
            ))}
          </div>
          {/* Pricing */}
          <h2 className="section-title" style={{ textAlign:"center",fontSize:"2rem",marginBottom:40 }}>Simple, Transparent Pricing</h2>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:24 }}>
            {plans.map((plan,i) => (
              <div key={plan.name} className="card-hover" style={{ background:plan.highlight?"var(--forest)":"#fff",borderRadius:16,padding:36,border:plan.highlight?"2px solid var(--gold)":"1px solid #eee",position:"relative",animation:`fadeUp .6s ease ${i*.15}s both` }}>
                {plan.highlight && <div style={{ position:"absolute",top:-14,left:"50%",transform:"translateX(-50%)",background:"var(--gold)",color:"var(--forest)",fontSize:".75rem",fontWeight:700,padding:"4px 16px",borderRadius:20 }}>Most Popular</div>}
                <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.3rem",fontWeight:600,color:plan.highlight?"#fff":"var(--forest)",marginBottom:6 }}>{plan.name}</h3>
                <div style={{ fontFamily:"var(--serif)",fontSize:"2.5rem",fontWeight:700,color:plan.highlight?"var(--gold)":"var(--jade)",lineHeight:1,marginBottom:4 }}>{plan.price}</div>
                <div style={{ fontSize:".8rem",color:plan.highlight?"rgba(255,255,255,.5)":"var(--muted)",marginBottom:24 }}>{plan.sub}</div>
                {plan.features.map(f => {
                  const borderStyle = plan.highlight ? "1px solid rgba(255,255,255,.07)" : "1px solid #f5f5f5";
                  const textColor = plan.highlight ? "rgba(255,255,255,.8)" : "var(--charcoal)";
                  return (
                    <div key={f} style={{ display:"flex",gap:10,padding:"7px 0",borderBottom:borderStyle,fontSize:".87rem",color:textColor }}>
                      <Icon name="check" size={15} color={plan.highlight?"var(--gold)":"var(--jade)"}/>{f}
                    </div>
                  );
                })}
                <button className={plan.highlight?"btn-primary":"btn-outline"} onClick={() => navigate("signup")} style={{ width:"100%",textAlign:"center",marginTop:24 }}>{plan.cta}</button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

// ── LOGIN PAGE ────────────────────────────────────────────────────────────────
const LoginPage = ({ navigate, onLogin }) => {
  const [form, setForm] = useState({ user:"",pass:"" });
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const handle = e => setForm({ ...form, [e.target.name]: e.target.value });
  
  const login = async () => {
    if (!form.user || !form.pass) {
      setError("Please enter both username and password");
      return;
    }
    
    setLoading(true);
    setError("");
    
    // Real authentication API call
    try {
      const response = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: form.user,
          password: form.pass
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.message || 'Invalid credentials');
        return;
      }

      // Store token and user data
      localStorage.setItem('token', data.data.tokens.accessToken);
      localStorage.setItem('refreshToken', data.data.tokens.refreshToken);
      localStorage.setItem('user', JSON.stringify(data.data.user));

      // Admin functionality removed - all users go to main dashboard

      // Check if this is a first-time login (could be determined from user data or API response)
      const isFirstLogin = !data.data.user.lastLoginAt; // Assuming API provides this info
      
      onLogin(data.data.user, isFirstLogin);

    } catch (error) {
      console.error('Login error:', error);
      setError('Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <div className="page" style={{ minHeight:"85vh",display:"flex",alignItems:"center",background:"var(--cream)",padding:"40px 24px" }}>
      <div style={{ maxWidth:460,width:"100%",margin:"0 auto" }}>
        <div style={{ textAlign:"center",marginBottom:36 }}>
          <button onClick={() => navigate("home")} style={{ background:"none",border:"none",cursor:"pointer",display:"flex",alignItems:"center",gap:12,margin:"0 auto 20px" }}>
            <Icon name="logo" size={44} color="var(--forest)"/>
            <div style={{ textAlign:"left" }}><div style={{ fontFamily:"var(--serif)",fontWeight:600,fontSize:"1.25rem",color:"var(--forest)" }}>Santuary</div><div style={{ fontFamily:"var(--mono)",fontSize:".62rem",color:"var(--jade)",letterSpacing:".1em" }}>FINANCIAL SERVICES</div></div>
          </button>
          <h1 style={{ fontFamily:"var(--serif)",fontSize:"2rem",fontWeight:600,color:"var(--forest)",marginBottom:6 }}>Welcome Back</h1>
          <p style={{ color:"var(--muted)",fontSize:".9rem" }}>Sign in to access your account</p>
        </div>
        <div style={{ background:"#fff",borderRadius:20,padding:40,boxShadow:"0 8px 40px rgba(11,61,46,.1)",border:"1px solid #eee" }}>
          {error && (
            <div style={{ background:"rgba(239,68,68,.1)",border:"1px solid rgba(239,68,68,.2)",borderRadius:8,padding:12,marginBottom:20 }}>
              <p style={{ color:"#dc2626",fontSize:".85rem",margin:0 }}>{error}</p>
            </div>
          )}
            <div style={{ marginBottom:20 }}>
              <label style={{ fontSize:".83rem",fontWeight:500,display:"block",marginBottom:7 }}>Email Address</label>
              <input name="user" value={form.user} onChange={handle} placeholder="Enter your email address" type="email"/>
          </div>
          <div style={{ marginBottom:8 }}>
            <label style={{ fontSize:".83rem",fontWeight:500,display:"block",marginBottom:7 }}>Password</label>
            <div style={{ position:"relative" }}>
              <input name="pass" type={show?"text":"password"} value={form.pass} onChange={handle} placeholder="Enter your password" style={{ paddingRight:44 }}/>
              <button onClick={() => setShow(!show)} style={{ position:"absolute",right:14,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",color:"var(--muted)" }}><Icon name="eye" size={18}/></button>
            </div>
          </div>
          <div style={{ textAlign:"right",marginBottom:24 }}><button style={{ background:"none",border:"none",cursor:"pointer",color:"var(--jade)",fontSize:".83rem",fontWeight:500,fontFamily:"var(--sans)" }}>Forgot Password?</button></div>
          <button className="btn-primary" onClick={login} style={{ width:"100%",textAlign:"center",fontSize:"1rem",padding:15,display:"flex",alignItems:"center",justifyContent:"center",gap:10 }}>
            {loading ? <><div style={{ width:18,height:18,border:"2px solid rgba(11,61,46,.3)",borderTop:"2px solid var(--forest)",borderRadius:"50%",animation:"spin 1s linear infinite" }}/> Signing in…</> : "Sign In Securely"}
          </button>
          <div style={{ display:"flex",alignItems:"center",gap:12,margin:"20px 0" }}><div style={{ flex:1,height:1,background:"#eee" }}/><span style={{ color:"var(--muted)",fontSize:".8rem" }}>or</span><div style={{ flex:1,height:1,background:"#eee" }}/></div>
          <button style={{ width:"100%",padding:13,border:"1.5px solid #eee",borderRadius:8,background:"#fff",cursor:"pointer",fontFamily:"var(--sans)",fontSize:".9rem",display:"flex",alignItems:"center",justifyContent:"center",gap:10 }}>
            <span style={{ fontSize:18 }}>🔑</span> Sign in with Passkey
          </button>
          <p style={{ textAlign:"center",marginTop:22,fontSize:".85rem",color:"var(--muted)" }}>
            Don't have an account?{" "}<button onClick={() => navigate("signup")} style={{ background:"none",border:"none",cursor:"pointer",color:"var(--jade)",fontWeight:600,fontFamily:"var(--sans)" }}>Open an Account</button>
          </p>
        </div>
        <div style={{ display:"flex",alignItems:"center",justifyContent:"center",gap:8,marginTop:20,color:"var(--muted)",fontSize:".78rem" }}>
          <Icon name="shield" size={14} color="var(--jade)"/> 256-bit SSL encryption · FDIC insured up to $250K
        </div>
      </div>
    </div>
  );
};

// ── SIGN UP PAGE ──────────────────────────────────────────────────────────────
const SignupPage = ({ navigate, onLogin }) => {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ 
    type:"personal", 
    firstName:"", 
    lastName:"", 
    email:"", 
    phone:"", 
    ssn:"", 
    dateOfBirth:"", 
    address:"", 
    account:"checking",
    password:"",
    confirmPassword:""
  });
  
  // Use fallback validation if hook is not available
  const [errors, setErrors] = useState({});
  const [isValidating, setIsValidating] = useState(false);
  
  // Clear field error
  const clearFieldError = (fieldName) => {
    setErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[fieldName];
      return newErrors;
    });
  };

  // Basic date of birth validation
  const validateDateOfBirth = (dobString) => {
    if (!dobString || typeof dobString !== 'string') {
      setErrors(prev => ({ ...prev, dateOfBirth: 'Date of birth is required' }));
      return { isValid: false, error: 'Date of birth is required' };
    }

    const cleanDob = dobString.trim();
    const dateRegex = /^(0[1-9]|1[0-2])\/(0[1-9]|[12][0-9]|3[01])\/(19|20)\d{2}$/;
    
    if (!dateRegex.test(cleanDob)) {
      setErrors(prev => ({ ...prev, dateOfBirth: 'Date must be in MM/DD/YYYY format (e.g., 09/15/1990)' }));
      return { isValid: false, error: 'Date must be in MM/DD/YYYY format' };
    }

    const [monthStr, dayStr, yearStr] = cleanDob.split('/');
    const month = parseInt(monthStr, 10);
    const day = parseInt(dayStr, 10);
    const year = parseInt(yearStr, 10);

    const parsedDate = new Date(year, month - 1, day);
    
    if (parsedDate.getFullYear() !== year || 
        parsedDate.getMonth() !== month - 1 || 
        parsedDate.getDate() !== day) {
      setErrors(prev => ({ ...prev, dateOfBirth: 'Invalid date. Please check the month, day, and year.' }));
      return { isValid: false, error: 'Invalid date' };
    }

    // Calculate age
    const today = new Date();
    let age = today.getFullYear() - year;
    const monthDiff = today.getMonth() - (month - 1);
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
      age--;
    }

    if (age < 18) {
      setErrors(prev => ({ ...prev, dateOfBirth: `You must be at least 18 years old. Your age is ${age}.` }));
      return { isValid: false, error: 'Under 18', age };
    }

    clearFieldError('dateOfBirth');
    return { isValid: true, age };
  };

  // Basic field validation
  const validateField = (fieldName, value) => {
    let result = { isValid: true, error: null };

    switch (fieldName) {
      case 'firstName':
        if (!value || value.trim().length < 2) {
          result = { isValid: false, error: 'First name must be at least 2 characters long' };
        }
        break;
      case 'lastName':
        if (!value || value.trim().length < 2) {
          result = { isValid: false, error: 'Last name must be at least 2 characters long' };
        }
        break;
      case 'email':
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) {
          result = { isValid: false, error: 'Please enter a valid email address' };
        }
        break;
      case 'phone':
        // Allow both international format and standard US format
        const phoneRegex = /^\+?[1-9]\d{1,14}$|^\d{3}-\d{3}-\d{4}$|^\d{10}$/;
        if (!phoneRegex.test(value)) {
          result = { isValid: false, error: 'Please enter a valid phone number' };
        }
        break;
      case 'ssn':
        const ssnDigits = value.replace(/\D/g, '');
        if (ssnDigits.length !== 4) {
          result = { isValid: false, error: 'SSN last 4 digits must contain exactly 4 digits' };
        }
        break;
      case 'address':
        if (!value || value.trim().length < 10) {
          result = { isValid: false, error: 'Please enter a complete address' };
        }
        break;
      case 'password':
        if (!value || value.length < 8) {
          result = { isValid: false, error: 'Password must be at least 8 characters long' };
        } else if (!/[A-Z]/.test(value) || !/[a-z]/.test(value) || !/\d/.test(value) || !/[@$!%*?&]/.test(value)) {
          result = { isValid: false, error: 'Password must contain uppercase, lowercase, numbers, and special characters' };
        }
        break;
      default:
        break;
    }

    if (result.isValid) {
      clearFieldError(fieldName);
    } else {
      setErrors(prev => ({ ...prev, [fieldName]: result.error }));
    }

    return result;
  };

  // Password confirmation validation
  const validatePasswordConfirmation = (password, confirmPassword) => {
    if (!confirmPassword) {
      setErrors(prev => ({ ...prev, confirmPassword: 'Please confirm your password' }));
      return { isValid: false, error: 'Password confirmation required' };
    }

    if (password !== confirmPassword) {
      setErrors(prev => ({ ...prev, confirmPassword: 'Passwords do not match' }));
      return { isValid: false, error: 'Passwords do not match' };
    }

    clearFieldError('confirmPassword');
    return { isValid: true };
  };

  // Format input values
  const formatInputValue = (fieldName, value) => {
    const cleanValue = value.replace(/\D/g, '');
    
    switch (fieldName) {
      case 'phone':
        if (cleanValue.length === 0) return '';
        // Check if it starts with + (international) or is just digits (US format)
        if (cleanValue.startsWith('+')) {
          // International format: +1234567890
          if (cleanValue.length <= 4) return cleanValue;
          if (cleanValue.length <= 7) return `${cleanValue.slice(0, 4)} ${cleanValue.slice(4)}`;
          return `${cleanValue.slice(0, 4)} ${cleanValue.slice(4, 7)}-${cleanValue.slice(7, 11)}`;
        } else {
          // US format: 123-456-7890 (no parentheses)
          if (cleanValue.length <= 3) return cleanValue;
          if (cleanValue.length <= 6) return `${cleanValue.slice(0, 3)}-${cleanValue.slice(3)}`;
          return `${cleanValue.slice(0, 3)}-${cleanValue.slice(3, 6)}-${cleanValue.slice(6, 10)}`;
        }
      case 'ssn':
        if (cleanValue.length === 0) return '';
        if (cleanValue.length <= 4) return cleanValue;
        return cleanValue.slice(0, 4);
      case 'dateOfBirth':
        if (cleanValue.length === 0) return '';
        if (cleanValue.length <= 2) return cleanValue;
        if (cleanValue.length <= 4) return `${cleanValue.slice(0, 2)}/${cleanValue.slice(2)}`;
        return `${cleanValue.slice(0, 2)}/${cleanValue.slice(2, 4)}/${cleanValue.slice(4, 8)}`;
      default:
        return value;
    }
  };

  // Convert MM/DD/YYYY to YYYY-MM-DD for backend
  const convertDateToISO = (dateStr) => {
    if (!dateStr) return undefined;
    const [month, day, year] = dateStr.split('/');
    if (month && day && year) {
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
    return dateStr;
  };

  // Password strength indicator
  const getPasswordStrength = (password) => {
    if (!password) return { score: 0, label: 'Very Weak', color: '#ef4444' };

    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[a-z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) score++;

    let label, color;
    if (score <= 2) {
      label = 'Weak';
      color = '#f59e0b';
    } else if (score <= 4) {
      label = 'Fair';
      color = '#eab308';
    } else {
      label = 'Strong';
      color = '#22c55e';
    }

    return { score, label, color };
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    // Format input value for specific fields
    const formattedValue = formatInputValue(name, value);
    
    setForm(prev => ({ ...prev, [name]: formattedValue }));
    
    // Clear existing error for this field
    clearFieldError(name);
    
    // Validate field in real-time (except for confirm password)
    if (name !== 'confirmPassword') {
      validateField(name, formattedValue);
    }
  };

  const handleDateOfBirthChange = (e) => {
    const { name, value } = e.target;
    const formattedValue = formatInputValue(name, value);
    
    setForm(prev => ({ ...prev, [name]: formattedValue }));
    
    // Validate date of birth with age requirement
    validateDateOfBirth(formattedValue);
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    
    if (name === 'password') {
      validateField(name, value);
      // Also validate confirm password if it has a value
      if (form.confirmPassword) {
        validatePasswordConfirmation(value, form.confirmPassword);
      }
    }
  };

  const handleConfirmPasswordChange = (e) => {
    const { value } = e.target;
    setForm(prev => ({ ...prev, confirmPassword: value }));
    
    // Validate password match
    validatePasswordConfirmation(form.password, value);
  };

  const handleNextStep = async () => {
    // Validate current step before proceeding
    const stepFields = {
      1: ['type'],
      2: ['firstName', 'lastName', 'email', 'phone', 'dateOfBirth'],
      3: ['ssn', 'address', 'password', 'confirmPassword'],
      4: []
    };

    const fieldsToValidate = stepFields[step] || [];
    
    if (fieldsToValidate.length > 0) {
      let hasErrors = false;
      
      for (const field of fieldsToValidate) {
        if (field === 'dateOfBirth') {
          const result = validateDateOfBirth(form[field]);
          if (!result.isValid) hasErrors = true;
        } else if (field === 'confirmPassword') {
          const result = validatePasswordConfirmation(form.password, form.confirmPassword);
          if (!result.isValid) hasErrors = true;
        } else {
          const result = validateField(field, form[field]);
          if (!result.isValid) hasErrors = true;
        }
      }

      if (hasErrors) {
        return; // Don't proceed if there are validation errors
      }
    }

    if (step < 4) {
      setStep(step + 1);
    } else {
      // Final validation before submission
      setIsValidating(true);
      try {
        // Call backend registration API
        const response = await fetch('http://localhost:5000/api/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            firstName: form.firstName,
            lastName: form.lastName,
            email: form.email,
            phone: form.phone,
            dateOfBirth: form.dateOfBirth ? convertDateToISO(form.dateOfBirth) : undefined,
            ssnLast4: form.ssn,
            address: {
              line1: form.address || '123 Test St', // Use form address or default
              line2: 'Apt 4B', // Provide a value for line2
              city: 'Anytown', // Default for demo
              state: 'CA',
              zipCode: '12345',
              country: 'USA'
            },
            password: form.password
          })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Registration failed');
        }

        // Store token and user data
        localStorage.setItem('token', data.data.token);
        localStorage.setItem('user', JSON.stringify(data.data.user));
        
        // Call login with isNewUser = true to show welcome modal
        onLogin(data.data.user, true);
        
      } catch (error) {
        console.error('Registration error:', error);
        setErrors(prev => ({ ...prev, submit: error.message }));
      } finally {
        setIsValidating(false);
      }
    }
  };

  const steps = ["Account Type","Personal Info","Security","Review"];
  const passwordStrength = getPasswordStrength(form.password);

  return (
    <div className="page" style={{ minHeight:"85vh",background:"var(--cream)",padding:"50px 24px" }}>
      <div style={{ maxWidth:600,width:"100%",margin:"0 auto" }}>
        <div style={{ textAlign:"center",marginBottom:36 }}>
          <button onClick={() => navigate("home")} style={{ background:"none",border:"none",cursor:"pointer",display:"flex",alignItems:"center",gap:10,margin:"0 auto 16px" }}>
            <Icon name="logo" size={40} color="var(--forest)"/>
            <div style={{ fontFamily:"var(--serif)",fontWeight:600,fontSize:"1.15rem",color:"var(--forest)" }}>Santuary</div>
          </button>
          <h1 style={{ fontFamily:"var(--serif)",fontSize:"2rem",fontWeight:600,color:"var(--forest)",marginBottom:6 }}>Open Your Account</h1>
          <p style={{ color:"var(--muted)",fontSize:".9rem" }}>Takes less than 5 minutes · Must be 18+ years old</p>
        </div>
        
        {/* Progress stepper */}
        <div style={{ display:"flex",alignItems:"center",marginBottom:36 }}>
          {steps.map((s,i) => (
            <div key={s} style={{ flex:1,display:"flex",flexDirection:"column",alignItems:"center" }}>
              <div style={{ display:"flex",alignItems:"center",width:"100%" }}>
                {i>0 && <div style={{ flex:1,height:2,background:i<=step-1?"var(--jade)":"#ddd",transition:"background .3s" }}/>}
                <div style={{ width:32,height:32,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:600,fontSize:".85rem",flexShrink:0,transition:"all .3s",background:i<step-1?"var(--jade)":i===step-1?"var(--forest)":"#ddd",color:i<step-1||i===step-1?"#fff":"#aaa" }}>
                  {i<step-1?<Icon name="check" size={14} color="#fff"/>:i+1}
                </div>
                {i<steps.length-1 && <div style={{ flex:1,height:2,background:i<step-1?"var(--jade)":"#ddd",transition:"background .3s" }}/>}
              </div>
              <div style={{ fontSize:".7rem",color:i===step-1?"var(--forest)":"var(--muted)",marginTop:6,fontWeight:i===step-1?600:400 }}>{s}</div>
            </div>
          ))}
        </div>
        
        <div style={{ background:"#fff",borderRadius:20,padding:40,boxShadow:"0 8px 40px rgba(11,61,46,.1)",border:"1px solid #eee" }}>
          {errors.submit && (
            <div style={{ background:"rgba(239,68,68,.1)",border:"1px solid rgba(239,68,68,.2)",borderRadius:8,padding:12,marginBottom:20 }}>
              <p style={{ color:"#dc2626",fontSize:".85rem",margin:0 }}>{errors.submit}</p>
            </div>
          )}
          {step===1 && (
            <div>
              <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.4rem",color:"var(--forest)",marginBottom:8,fontWeight:600 }}>What type of account?</h3>
              <p style={{ color:"var(--muted)",marginBottom:24,fontSize:".88rem" }}>Select the account that best fits your needs.</p>
              {[
                ["personal","users","Personal Account","For individuals and families"],
                ["business","building","Business Account","For LLCs, corporations, and sole proprietors"]
              ].map(([val,icon,title,desc]) => {
                const isActive = form.type === val;
                const bgColor = isActive ? "var(--jade)" : "#f0f0f0";
                const iconColor = isActive ? "#fff" : "var(--muted)";
                return (
                  <div key={val} onClick={() => setForm({...form,type:val})} style={{ padding:20,borderRadius:12,border:isActive?"2px solid var(--jade)":"1.5px solid #eee",cursor:"pointer",marginBottom:14,display:"flex",alignItems:"center",gap:16,transition:"all .2s",background:isActive?"rgba(30,122,86,.04)":"#fff" }}>
                    <div style={{ width:44,height:44,borderRadius:"50%",background:bgColor,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"background .2s" }}>
                      <Icon name={icon} size={20} color={iconColor}/>
                    </div>
                    <div>
                      <div style={{ fontFamily:"var(--serif)",fontSize:"1rem",fontWeight:600,color:"var(--charcoal)",marginBottom:2 }}>{title}</div>
                      <div style={{ fontSize:".82rem",color:"var(--muted)" }}>{desc}</div>
                    </div>
                  </div>
                );
              })}
              <div style={{ marginTop:24 }}>
                <label style={{ fontSize:".82rem",fontWeight:500,display:"block",marginBottom:12 }}>Which product would you like?</label>
                <div style={{ display:"flex",gap:10 }}>
                  {["checking","savings","both"].map(a => (
                    <button key={a} onClick={() => setForm({...form,account:a})} style={{ flex:1,padding:10,borderRadius:8,cursor:"pointer",fontFamily:"var(--sans)",border:form.account===a?"2px solid var(--jade)":"1.5px solid #eee",background:form.account===a?"rgba(30,122,86,.08)":"#fff",color:"var(--charcoal)",fontWeight:form.account===a?600:400,textTransform:"capitalize",fontSize:".85rem",transition:"all .2s" }}>{a}</button>
                  ))}
                </div>
              </div>
            </div>
          )}
          
          {step===2 && (
            <div>
              <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.4rem",color:"var(--forest)",marginBottom:8,fontWeight:600 }}>Personal Information</h3>
              <p style={{ color:"var(--muted)",marginBottom:24,fontSize:".88rem" }}>We need this to verify your identity securely.</p>
              
              <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:16 }}>
                <div>
                  <label style={{ fontSize:".82rem",fontWeight:500,display:"block",marginBottom:6 }}>First Name</label>
                  <input 
                    name="firstName" 
                    value={form.firstName} 
                    onChange={handleInputChange} 
                    placeholder="John"
                    style={{ 
                      borderColor: errors.firstName ? '#ef4444' : '#ddd',
                      borderWidth: errors.firstName ? '2px' : '1px'
                    }}
                  />
                  {errors.firstName && (
                    <p style={{ color:'#ef4444',fontSize:'0.75rem',marginTop:'4px',marginBottom:'0' }}>
                      {errors.firstName}
                    </p>
                  )}
                </div>
                <div>
                  <label style={{ fontSize:".82rem",fontWeight:500,display:"block",marginBottom:6 }}>Last Name</label>
                  <input 
                    name="lastName" 
                    value={form.lastName} 
                    onChange={handleInputChange} 
                    placeholder="Smith"
                    style={{ 
                      borderColor: errors.lastName ? '#ef4444' : '#ddd',
                      borderWidth: errors.lastName ? '2px' : '1px'
                    }}
                  />
                  {errors.lastName && (
                    <p style={{ color:'#ef4444',fontSize:'0.75rem',marginTop:'4px',marginBottom:'0' }}>
                      {errors.lastName}
                    </p>
                  )}
                </div>
              </div>
              
              <div style={{ marginBottom:16 }}>
                <label style={{ fontSize:".82rem",fontWeight:500,display:"block",marginBottom:6 }}>Email Address</label>
                <input 
                  name="email" 
                  type="email" 
                  value={form.email} 
                  onChange={handleInputChange} 
                  placeholder="john@email.com"
                  style={{ 
                    borderColor: errors.email ? '#ef4444' : '#ddd',
                    borderWidth: errors.email ? '2px' : '1px'
                  }}
                />
                {errors.email && (
                  <p style={{ color:'#ef4444',fontSize:'0.75rem',marginTop:'4px',marginBottom:'0' }}>
                    {errors.email}
                  </p>
                )}
              </div>
              
              <div style={{ marginBottom:16 }}>
                <label style={{ fontSize:".82rem",fontWeight:500,display:"block",marginBottom:6 }}>Phone Number</label>
                <input 
                  name="phone" 
                  type="tel" 
                  value={form.phone} 
                  onChange={handleInputChange} 
                  placeholder="555-000-0000"
                  maxLength="14"
                  style={{ 
                    borderColor: errors.phone ? '#ef4444' : '#ddd',
                    borderWidth: errors.phone ? '2px' : '1px'
                  }}
                />
                {errors.phone && (
                  <p style={{ color:'#ef4444',fontSize:'0.75rem',marginTop:'4px',marginBottom:'0' }}>
                    {errors.phone}
                  </p>
                )}
              </div>
              
              <div>
                <label style={{ fontSize:".82rem",fontWeight:500,display:"block",marginBottom:6 }}>
                  Date of Birth <span style={{ color:'var(--muted)',fontWeight:'400' }}>(MM/DD/YYYY)</span>
                </label>
                <input 
                  name="dateOfBirth" 
                  type="text" 
                  value={form.dateOfBirth} 
                  onChange={handleDateOfBirthChange} 
                  placeholder="09/15/1990"
                  maxLength="10"
                  style={{ 
                    borderColor: errors.dateOfBirth ? '#ef4444' : '#ddd',
                    borderWidth: errors.dateOfBirth ? '2px' : '1px'
                  }}
                />
                {errors.dateOfBirth && (
                  <p style={{ color:'#ef4444',fontSize:'0.75rem',marginTop:'4px',marginBottom:'0' }}>
                    {errors.dateOfBirth}
                  </p>
                )}
                <p style={{ color:'var(--muted)',fontSize:'0.75rem',marginTop:'4px',marginBottom:'0' }}>
                  You must be at least 18 years old to create an account
                </p>
              </div>
            </div>
          )}
          
          {step===3 && (
            <div>
              <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.4rem",color:"var(--forest)",marginBottom:8,fontWeight:600 }}>Security Setup</h3>
              <div style={{ background:"rgba(30,122,86,.06)",border:"1px solid rgba(30,122,86,.15)",borderRadius:10,padding:16,marginBottom:24,display:"flex",gap:10 }}>
                <Icon name="shield" size={18} color="var(--jade)"/>
                <p style={{ fontSize:".83rem",color:"var(--jade)",lineHeight:1.5 }}>256-bit SSL encryption. Your data is never sold or shared.</p>
              </div>
              
              <div style={{ marginBottom:16 }}>
                <label style={{ fontSize:".82rem",fontWeight:500,display:"block",marginBottom:6 }}>Social Security Number</label>
                <input 
                  name="ssn" 
                  value={form.ssn} 
                  onChange={handleInputChange} 
                  placeholder="XXXX"
                  maxLength="4"
                  style={{ 
                    borderColor: errors.ssn ? '#ef4444' : '#ddd',
                    borderWidth: errors.ssn ? '2px' : '1px'
                  }}
                />
                {errors.ssn && (
                  <p style={{ color:'#ef4444',fontSize:'0.75rem',marginTop:'4px',marginBottom:'0' }}>
                    {errors.ssn}
                  </p>
                )}
              </div>
              
              <div style={{ marginBottom:16 }}>
                <label style={{ fontSize:".82rem",fontWeight:500,display:"block",marginBottom:6 }}>Home Address</label>
                <input 
                  name="address" 
                  value={form.address} 
                  onChange={handleInputChange} 
                  placeholder="123 Main St, City, State, ZIP"
                  style={{ 
                    borderColor: errors.address ? '#ef4444' : '#ddd',
                    borderWidth: errors.address ? '2px' : '1px'
                  }}
                />
                {errors.address && (
                  <p style={{ color:'#ef4444',fontSize:'0.75rem',marginTop:'4px',marginBottom:'0' }}>
                    {errors.address}
                  </p>
                )}
              </div>

              <div style={{ marginBottom:16 }}>
                <label style={{ fontSize:".82rem",fontWeight:500,display:"block",marginBottom:6 }}>Password</label>
                <input 
                  name="password" 
                  type="password" 
                  value={form.password} 
                  onChange={handlePasswordChange} 
                  placeholder="Create a strong password"
                  style={{ 
                    borderColor: errors.password ? '#ef4444' : '#ddd',
                    borderWidth: errors.password ? '2px' : '1px'
                  }}
                />
                {errors.password && (
                  <p style={{ color:'#ef4444',fontSize:'0.75rem',marginTop:'4px',marginBottom:'0' }}>
                    {errors.password}
                  </p>
                )}
                {form.password && (
                  <div style={{ marginTop:'8px' }}>
                    <div style={{ display:'flex',alignItems:'center',gap:'8px',marginBottom:'4px' }}>
                      <span style={{ fontSize:'0.75rem',color:'var(--muted)' }}>Password strength:</span>
                      <span style={{ fontSize:'0.75rem',fontWeight:600,color:passwordStrength.color }}>
                        {passwordStrength.label}
                      </span>
                    </div>
                    <div style={{ height:'4px',background:'#e5e7eb',borderRadius:'2px',overflow:'hidden' }}>
                      <div 
                        style={{ 
                          height:'100%', 
                          background:passwordStrength.color, 
                          width:`${(passwordStrength.score / 10) * 100}%`,
                          transition:'all 0.3s ease'
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label style={{ fontSize:".82rem",fontWeight:500,display:"block",marginBottom:6 }}>Confirm Password</label>
                <input 
                  name="confirmPassword" 
                  type="password" 
                  value={form.confirmPassword} 
                  onChange={handleConfirmPasswordChange} 
                  placeholder="Confirm your password"
                  style={{ 
                    borderColor: errors.confirmPassword ? '#ef4444' : '#ddd',
                    borderWidth: errors.confirmPassword ? '2px' : '1px'
                  }}
                />
                {errors.confirmPassword && (
                  <p style={{ color:'#ef4444',fontSize:'0.75rem',marginTop:'4px',marginBottom:'0' }}>
                    {errors.confirmPassword}
                  </p>
                )}
              </div>
            </div>
          )}
          
          {step===4 && (
            <div style={{ textAlign:"center",padding:"10px 0" }}>
              <div style={{ width:68,height:68,borderRadius:"50%",background:"var(--jade)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 20px" }}>
                <Icon name="check" size={32} color="#fff"/>
              </div>
              <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.6rem",fontWeight:600,color:"var(--forest)",marginBottom:10 }}>Review & Submit</h3>
              <p style={{ color:"var(--muted)",marginBottom:28,lineHeight:1.6 }}>
                Everything looks good! By submitting you agree to our 
                <button onClick={() => navigate("terms")} style={{ color:"var(--jade)",background:"none",border:"none",cursor:"pointer",textDecoration:"underline",padding:0,font:"inherit" }}>Terms of Service</button> and 
                <button onClick={() => navigate("privacy")} style={{ color:"var(--jade)",background:"none",border:"none",cursor:"pointer",textDecoration:"underline",padding:0,font:"inherit" }}>Privacy Policy</button>.
              </p>
              <div style={{ background:"var(--cream)",borderRadius:12,padding:20,marginBottom:24,textAlign:"left" }}>
                {[
                  { key: "Account Type", value: form.type },
                  { key: "Product", value: form.account },
                  { key: "Name", value: `${form.firstName} ${form.lastName}` },
                  { key: "Email", value: form.email },
                  { key: "Phone", value: form.phone },
                  { key: "Date of Birth", value: form.dateOfBirth }
                ].map(({ key, value }) => (
                  <div key={key} style={{ display:"flex",justifyContent:"space-between",padding:"8px 0",borderBottom:"1px solid #eee",fontSize:".87rem" }}>
                    <span style={{ color:"var(--muted)" }}>{key}</span>
                    <span style={{ fontWeight:600,color:"var(--forest)" }}>{value || "—"}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          <div style={{ display:"flex",gap:12,marginTop:32 }}>
            {step > 1 && (
              <button 
                className="btn-outline" 
                onClick={() => setStep(step - 1)} 
                style={{ flex:1 }}
                disabled={isValidating}
              >
                Back
              </button>
            )}
            <button 
              className="btn-primary" 
              onClick={handleNextStep} 
              style={{ flex:2,textAlign:"center" }}
              disabled={isValidating}
            >
              {isValidating ? 'Validating...' : (
                step === 4 ? "Submit Application →" : 
                step === 3 ? "Review Application →" : 
                "Continue →"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ── BLOG PAGE ─────────────────────────────────────────────────────────────────
const BlogPage = ({ navigate }) => {
  const posts = [
    { cat:"Savings", title:"How to Build a 6-Month Emergency Fund in 2026", date:"Dec 12, 2026", read:"4 min", summary:"Financial security starts with an emergency fund. Here's a step-by-step plan to build yours in under a year." },
    { cat:"Mortgages", title:"First-Time Homebuyer Guide: Everything You Need to Know", date:"Dec 9, 2026", read:"7 min", summary:"Buying your first home is exciting and complex. We break down every step from pre-approval to closing day." },
    { cat:"Investing", title:"Why High-Yield Savings Beats Most Bonds Right Now", date:"Dec 6, 2026", read:"3 min", summary:"With the Fed's rate at 23-year highs, money market accounts and HYSAs are yielding more than government bonds." },
    { cat:"Credit", title:"How to Improve Your Credit Score by 100 Points Fast", date:"Nov 30, 2026", read:"5 min", summary:"Small, consistent changes to your credit habits can have a dramatic impact on your score in as few as 90 days." },
    { cat:"Business", title:"SBA Loan vs. Business Line of Credit: Which is Right For You?", date:"Nov 26, 2026", read:"6 min", summary:"Both options fund your business, but they work very differently. Here's how to choose the right financing." },
    { cat:"Taxes", title:"Year-End Tax Moves Every Investor Should Make", date:"Nov 22, 2026", read:"5 min", summary:"Before December 31st, these moves can save you thousands in taxes for 2026 and set you up for 2025." },
  ];
  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"80px 24px 60px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Financial Knowledge</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:16 }}>The Santuary <span style={{ fontStyle:"italic",color:"var(--gold)" }}>Blog</span></h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:450,margin:"0 auto" }}>Expert articles on banking, investing, mortgages, and personal finance.</p>
      </div>
      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:1100,margin:"0 auto",display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:28 }}>
          {posts.map((post,i) => (
            <div key={post.title} className="card-hover" style={{ borderRadius:14,overflow:"hidden",border:"1px solid #eee",background:"#fff",cursor:"pointer",animation:`fadeUp .6s ease ${i*.1}s both` }}>
              <div style={{ height:150,background:`linear-gradient(135deg,var(--forest) ${i*10}%,var(--jade))`,display:"flex",alignItems:"center",justifyContent:"center" }}>
                <Icon name="news" size={36} color="rgba(255,255,255,.2)"/>
              </div>
              <div style={{ padding:26 }}>
                <span className="chip" style={{ marginBottom:12,display:"inline-flex" }}>{post.cat}</span>
                <h4 style={{ fontFamily:"var(--serif)",fontWeight:600,fontSize:"1.05rem",color:"var(--forest)",lineHeight:1.4,marginBottom:10 }}>{post.title}</h4>
                <p style={{ color:"var(--muted)",fontSize:".83rem",lineHeight:1.6,marginBottom:14 }}>{post.summary}</p>
                <div style={{ display:"flex",justifyContent:"space-between",fontSize:".75rem",color:"var(--muted)" }}>
                  <span>{post.date}</span><span>{post.read} read</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

// ── GENERIC SERVICE PAGE ───────────────────────────────────────────────────────
const ServicePage = ({ navigate, pageType, title, description, features, benefits }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    interest: pageType
  });
  const { toast, show } = useToast();

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log('Service inquiry:', formData);
    show('Thank you for your interest! We\'ll contact you within 24 hours.', 'check');
    setFormData({ name: '', email: '', phone: '', interest: pageType });
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <div className="page">
      {/* Hero Section */}
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"100px 24px 80px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Financial Services</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:20 }}>{title}</h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:600,margin:"0 auto",fontSize:"1.1rem",lineHeight:1.6 }}>{description}</p>
        <div style={{ marginTop:32,display:"flex",gap:16,justifyContent:"center",flexWrap:"wrap" }}>
          <button className="btn-primary" onClick={() => navigate("signup")}>Get Started</button>
          <button className="btn-ghost" onClick={() => navigate("contact")}>Learn More</button>
        </div>
      </div>

      {/* Features Section */}
      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:1200,margin:"0 auto" }}>
          <h2 style={{ fontFamily:"var(--serif)",fontSize:"2.5rem",color:"var(--forest)",textAlign:"center",marginBottom:16 }}>Key Features</h2>
          <p style={{ color:"var(--muted)",textAlign:"center",fontSize:"1.1rem",marginBottom:48 }}>Discover what makes our {title.toLowerCase()} service exceptional</p>
          
          <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:32 }}>
            {features.map((feature, index) => (
              <div key={index} style={{ background:"#fff",padding:32,borderRadius:16,border:"1px solid #eee",textAlign:"center" }}>
                <div style={{ width:64,height:64,borderRadius:"50%",background:"rgba(30,122,86,.1)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 20px" }}>
                  <Icon name={feature.icon} size={28} color="var(--jade)"/>
                </div>
                <h3 style={{ color:"var(--forest)",marginBottom:12,fontSize:"1.2rem" }}>{feature.title}</h3>
                <p style={{ color:"var(--muted)",lineHeight:1.6 }}>{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section style={{ padding:"80px 24px",background:"#fff" }}>
        <div style={{ maxWidth:1200,margin:"0 auto",display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:60,alignItems:"center" }}>
          <div>
            <h2 style={{ fontFamily:"var(--serif)",fontSize:"2.5rem",color:"var(--forest)",marginBottom:24 }}>Why Choose {title}?</h2>
            <p style={{ color:"var(--muted)",fontSize:"1.1rem",lineHeight:1.7,marginBottom:32 }}>
              Experience the difference with our comprehensive {title.toLowerCase()} solutions designed to meet your unique financial needs.
            </p>
            
            <div style={{ display:"flex",flexDirection:"column",gap:16 }}>
              {benefits.map((benefit, index) => (
                <div key={index} style={{ display:"flex",gap:16,alignItems:"flex-start" }}>
                  <div style={{ width:24,height:24,borderRadius:"50%",background:"var(--gold)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:2 }}>
                    <Icon name="check" size={14} color="var(--forest)"/>
                  </div>
                  <div>
                    <div style={{ fontWeight:600,color:"var(--forest)",marginBottom:4 }}>{benefit.title}</div>
                    <div style={{ color:"var(--muted)",fontSize:".95rem" }}>{benefit.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          <div>
            <div style={{ background:"linear-gradient(135deg,var(--forest),var(--jade))",borderRadius:20,padding:40,color:"#fff" }}>
              <h3 style={{ fontSize:"1.8rem",marginBottom:20 }}>Ready to Get Started?</h3>
              <p style={{ marginBottom:32,opacity:0.9 }}>Take the first step towards better financial management with our {title.toLowerCase()} services.</p>
              
              <form onSubmit={handleSubmit} style={{ display:"flex",flexDirection:"column",gap:16 }}>
                <div style={{ display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:16 }}>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    placeholder="Your Name"
                    style={{ padding:"12px 16px",border:"none",borderRadius:8,fontSize:"1rem" }}
                  />
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    placeholder="Email Address"
                    style={{ padding:"12px 16px",border:"none",borderRadius:8,fontSize:"1rem" }}
                  />
                </div>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="Phone Number (Optional)"
                  style={{ padding:"12px 16px",border:"none",borderRadius:8,fontSize:"1rem" }}
                />
                <button
                  type="submit"
                  style={{ background:"var(--gold)",color:"var(--forest)",border:"none",padding:"14px 24px",borderRadius:8,fontSize:"1rem",fontWeight:600,cursor:"pointer" }}
                >
                  Request Information
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section style={{ padding:"80px 24px",background:"var(--ivory)",textAlign:"center" }}>
        <div style={{ maxWidth:800,margin:"0 auto" }}>
          <h2 style={{ fontFamily:"var(--serif)",fontSize:"2.5rem",color:"var(--forest)",marginBottom:16 }}>Have Questions?</h2>
          <p style={{ color:"var(--muted)",fontSize:"1.1rem",marginBottom:32 }}>Our financial experts are here to help you make the best decisions for your future.</p>
          <div style={{ display:"flex",gap:16,justifyContent:"center",flexWrap:"wrap" }}>
            <button className="btn-green" onClick={() => navigate("contact")}>Contact an Expert</button>
            <button className="btn-ghost" onClick={() => navigate("faq")}>View FAQ</button>
          </div>
        </div>
      </section>
    </div>
  );
};

// ── CONTACT PAGE ───────────────────────────────────────────────────────────────
const ContactPage = ({ navigate }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: ''
  });
  const [submitted, setSubmitted] = useState(false);
  const { toast, show } = useToast();

  const handleSubmit = (e) => {
    e.preventDefault();
    // Here you would normally send the data to your backend
    console.log('Contact form submitted:', formData);
    setSubmitted(true);
    show('Message sent successfully! We\'ll respond within 24 hours.', 'check');
    setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
    setTimeout(() => setSubmitted(false), 3000);
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"80px 24px 60px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Get in Touch</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:16 }}>Contact Us</h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:450,margin:"0 auto" }}>Have questions? We're here to help. Reach out to our team and we'll get back to you soon.</p>
      </div>
      
      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:1200,margin:"0 auto",display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:60 }}>
          {/* Contact Information */}
          <div>
            <h2 style={{ fontFamily:"var(--serif)",fontSize:"2rem",color:"var(--forest)",marginBottom:32 }}>Get in Touch</h2>
            <p style={{ color:"var(--muted)",fontSize:"1.1rem",lineHeight:1.7,marginBottom:40 }}>
              Whether you have questions about your account, need help with our services, or want to learn more about Santuary, our team is ready to assist you.
            </p>
            
            <div style={{ display:"flex",flexDirection:"column",gap:24 }}>
              <div style={{ display:"flex",gap:16 }}>
                <div style={{ width:48,height:48,borderRadius:"50%",background:"rgba(30,122,86,.1)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                  <Icon name="phone" size={20} color="var(--jade)"/>
                </div>
                <div>
                  <div style={{ fontWeight:600,color:"var(--forest)",marginBottom:4 }}>Phone</div>
                  <div style={{ color:"var(--muted)" }}>1-800-Santuary</div>
                  <div style={{ color:"var(--muted)",fontSize:".9rem" }}>Mon-Fri 8AM-8PM EST</div>
                </div>
              </div>
              
              <div style={{ display:"flex",gap:16 }}>
                <div style={{ width:48,height:48,borderRadius:"50%",background:"rgba(30,122,86,.1)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                  <Icon name="mail" size={20} color="var(--jade)"/>
                </div>
                <div>
                  <div style={{ fontWeight:600,color:"var(--forest)",marginBottom:4 }}>Email</div>
                  <div style={{ color:"var(--muted)" }}>support@Santuary.com</div>
                  <div style={{ color:"var(--muted)",fontSize:".9rem" }}>We respond within 24 hours</div>
                </div>
              </div>
              
              <div style={{ display:"flex",gap:16 }}>
                <div style={{ width:48,height:48,borderRadius:"50%",background:"rgba(30,122,86,.1)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                  <Icon name="location" size={20} color="var(--jade)"/>
                </div>
                <div>
                  <div style={{ fontWeight:600,color:"var(--forest)",marginBottom:4 }}>Headquarters</div>
                  <div style={{ color:"var(--muted)" }}>1234 Banking Avenue</div>
                  <div style={{ color:"var(--muted)",fontSize:".9rem" }}>New York, NY 10001</div>
                </div>
              </div>
            </div>
          </div>
          
          {/* Contact Form */}
          <div>
            <h2 style={{ fontFamily:"var(--serif)",fontSize:"2rem",color:"var(--forest)",marginBottom:32 }}>Send us a Message</h2>
            
            {submitted ? (
              <div style={{ background:"rgba(30,122,86,.1)",border:"1px solid var(--jade)",borderRadius:12,padding:32,textAlign:"center" }}>
                <div style={{ width:64,height:64,borderRadius:"50%",background:"var(--jade)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 16px" }}>
                  <Icon name="check" size={32} color="#fff"/>
                </div>
                <h3 style={{ color:"var(--forest)",marginBottom:8 }}>Message Sent!</h3>
                <p style={{ color:"var(--muted)" }}>Thank you for contacting us. We'll get back to you within 24 hours.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display:"flex",flexDirection:"column",gap:20 }}>
                <div style={{ display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:20 }}>
                  <div>
                    <label style={{ display:"block",color:"var(--forest)",fontWeight:500,marginBottom:8 }}>Name *</label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      required
                      style={{ width:"100%",padding:"12px 16px",border:"1px solid #ddd",borderRadius:8,fontSize:"1rem",fontFamily:"var(--sans)" }}
                      placeholder="John Doe"
                    />
                  </div>
                  <div>
                    <label style={{ display:"block",color:"var(--forest)",fontWeight:500,marginBottom:8 }}>Email *</label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      required
                      style={{ width:"100%",padding:"12px 16px",border:"1px solid #ddd",borderRadius:8,fontSize:"1rem",fontFamily:"var(--sans)" }}
                      placeholder="john@example.com"
                    />
                  </div>
                </div>
                
                <div>
                  <label style={{ display:"block",color:"var(--forest)",fontWeight:500,marginBottom:8 }}>Phone</label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    style={{ width:"100%",padding:"12px 16px",border:"1px solid #ddd",borderRadius:8,fontSize:"1rem",fontFamily:"var(--sans)" }}
                    placeholder="(555) 123-4567"
                  />
                </div>
                
                <div>
                  <label style={{ display:"block",color:"var(--forest)",fontWeight:500,marginBottom:8 }}>Subject *</label>
                  <input
                    type="text"
                    name="subject"
                    value={formData.subject}
                    onChange={handleChange}
                    required
                    style={{ width:"100%",padding:"12px 16px",border:"1px solid #ddd",borderRadius:8,fontSize:"1rem",fontFamily:"var(--sans)" }}
                    placeholder="How can we help you?"
                  />
                </div>
                
                <div>
                  <label style={{ display:"block",color:"var(--forest)",fontWeight:500,marginBottom:8 }}>Message *</label>
                  <textarea
                    name="message"
                    value={formData.message}
                    onChange={handleChange}
                    required
                    rows={5}
                    style={{ width:"100%",padding:"12px 16px",border:"1px solid #ddd",borderRadius:8,fontSize:"1rem",fontFamily:"var(--sans)",resize:"vertical" }}
                    placeholder="Tell us more about how we can help you..."
                  />
                </div>
                
                <button
                  type="submit"
                  className="btn-green"
                  style={{ padding:"14px 28px",fontSize:"1rem",fontWeight:600,justifyContent:"center" }}
                >
                  Send Message
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
      
      {/* FAQ Section */}
      <section style={{ padding:"80px 24px",background:"#fff" }}>
        <div style={{ maxWidth:800,margin:"0 auto",textAlign:"center" }}>
          <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Quick Help</div>
          <h2 style={{ fontFamily:"var(--serif)",fontSize:"2.5rem",color:"var(--forest)",marginBottom:16 }}>Frequently Asked Questions</h2>
          <p style={{ color:"var(--muted)",fontSize:"1.1rem",marginBottom:48 }}>Find quick answers to common questions about Santuary services.</p>
          
          <div style={{ display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:24,textAlign:"left" }}>
            <div style={{ padding:24,border:"1px solid #eee",borderRadius:12 }}>
              <h4 style={{ color:"var(--forest)",marginBottom:12 }}>How do I open an account?</h4>
              <p style={{ color:"var(--muted)",fontSize:".95rem" }}>You can open an account online in minutes. Just click "Sign Up" and follow our simple application process.</p>
            </div>
            <div style={{ padding:24,border:"1px solid #eee",borderRadius:12 }}>
              <h4 style={{ color:"var(--forest)",marginBottom:12 }}>What are the interest rates?</h4>
              <p style={{ color:"var(--muted)",fontSize:".95rem" }}>Our rates vary by product type. Check our Personal Banking page for current rates on all accounts.</p>
            </div>
            <div style={{ padding:24,border:"1px solid #eee",borderRadius:12 }}>
              <h4 style={{ color:"var(--forest)",marginBottom:12 }}>Is my money insured?</h4>
              <p style={{ color:"var(--muted)",fontSize:".95rem" }}>Yes, all deposits are FDIC insured up to $250,000 per depositor, per institution.</p>
            </div>
            <div style={{ padding:24,border:"1px solid #eee",borderRadius:12 }}>
              <h4 style={{ color:"var(--forest)",marginBottom:12 }}>How do I contact support?</h4>
              <p style={{ color:"var(--muted)",fontSize:".95rem" }}>Call us at 1-800-Santuary, email support@Santuary.com, or use the contact form.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

// ── ABOUT PAGE ───────────────────────────────────────────────────────────────
const AboutPage = ({ navigate }) => {
  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"100px 24px 80px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Our Story</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:20 }}>About Santuary</h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:600,margin:"0 auto",fontSize:"1.1rem",lineHeight:1.6 }}>
          Building trust and financial security for our communities since 2010.
        </p>
      </div>

      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:1200,margin:"0 auto",display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:60,alignItems:"center" }}>
          <div>
            <h2 style={{ fontFamily:"var(--serif)",fontSize:"2.5rem",color:"var(--forest)",marginBottom:24 }}>Our Mission</h2>
            <p style={{ color:"var(--muted)",fontSize:"1.1rem",lineHeight:1.7,marginBottom:32 }}>
              To provide exceptional banking services that help our customers achieve their financial goals while building stronger communities.
            </p>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:24 }}>
              <div>
                <div style={{ fontSize:"2.5rem",fontWeight:700,color:"var(--jade)",marginBottom:8 }}>14+</div>
                <div style={{ color:"var(--muted)",fontSize:".95rem" }}>Years of Service</div>
              </div>
              <div>
                <div style={{ fontSize:"2.5rem",fontWeight:700,color:"var(--jade)",marginBottom:8 }}>500K+</div>
                <div style={{ color:"var(--muted)",fontSize:".95rem" }}>Happy Customers</div>
              </div>
              <div>
                <div style={{ fontSize:"2.5rem",fontWeight:700,color:"var(--jade)",marginBottom:8 }}>50+</div>
                <div style={{ color:"var(--muted)",fontSize:".95rem" }}>Branch Locations</div>
              </div>
              <div>
                <div style={{ fontSize:"2.5rem",fontWeight:700,color:"var(--jade)",marginBottom:8 }}>$10B+</div>
                <div style={{ color:"var(--muted)",fontSize:".95rem" }}>Assets Under Management</div>
              </div>
            </div>
          </div>
          <div>
            <div style={{ background:"#fff",borderRadius:20,padding:40,boxShadow:"0 10px 40px rgba(0,0,0,.1)" }}>
              <h3 style={{ fontSize:"1.5rem",color:"var(--forest)",marginBottom:20 }}>Our Values</h3>
              <div style={{ display:"flex",flexDirection:"column",gap:16 }}>
                {[
                  { title: "Integrity", desc: "We operate with honesty and transparency in everything we do." },
                  { title: "Customer Focus", desc: "Our customers' success is our success." },
                  { title: "Innovation", desc: "We embrace technology to make banking simpler and better." },
                  { title: "Community", desc: "We're committed to strengthening the communities we serve." }
                ].map((value, index) => (
                  <div key={index} style={{ display:"flex",gap:12,alignItems:"flex-start" }}>
                    <div style={{ width:24,height:24,borderRadius:"50%",background:"var(--gold)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:2 }}>
                      <Icon name="check" size={14} color="var(--forest)"/>
                    </div>
                    <div>
                      <div style={{ fontWeight:600,color:"var(--forest)",marginBottom:4 }}>{value.title}</div>
                      <div style={{ color:"var(--muted)",fontSize:".95rem" }}>{value.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section style={{ padding:"80px 24px",background:"#fff" }}>
        <div style={{ maxWidth:1200,margin:"0 auto",textAlign:"center" }}>
          <h2 style={{ fontFamily:"var(--serif)",fontSize:"2.5rem",color:"var(--forest)",marginBottom:16 }}>Leadership Team</h2>
          <p style={{ color:"var(--muted)",fontSize:"1.1rem",marginBottom:48 }}>Meet the experienced professionals guiding our vision</p>
          
          <div style={{ display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:32 }}>
            {[
              { name:"Sarah Johnson", role:"CEO & President", bio:"20+ years in banking leadership" },
              { name:"Michael Chen", role:"CFO", bio:"Expert in financial strategy and risk management" },
              { name:"Emily Rodriguez", role:"COO", bio:"Operations excellence and customer experience" },
              { name:"David Thompson", role:"CTO", bio:"Digital transformation and innovation leader" }
            ].map((person, index) => (
              <div key={index} style={{ textAlign:"center" }}>
                <div style={{ width:120,height:120,borderRadius:"50%",background:"linear-gradient(135deg,var(--forest),var(--jade))",margin:"0 auto 16px",display:"flex",alignItems:"center",justifyContent:"center" }}>
                  <span style={{ fontSize:"3rem",color:"#fff",fontFamily:"var(--serif)" }}>{person.name.charAt(0)}</span>
                </div>
                <h3 style={{ color:"var(--forest)",marginBottom:4 }}>{person.name}</h3>
                <div style={{ color:"var(--gold)",fontSize:".9rem",fontWeight:500,marginBottom:8 }}>{person.role}</div>
                <p style={{ color:"var(--muted)",fontSize:".85rem" }}>{person.bio}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding:"80px 24px",background:"var(--ivory)",textAlign:"center" }}>
        <div style={{ maxWidth:800,margin:"0 auto" }}>
          <h2 style={{ fontFamily:"var(--serif)",fontSize:"2.5rem",color:"var(--forest)",marginBottom:16 }}>Join Our Team</h2>
          <p style={{ color:"var(--muted)",fontSize:"1.1rem",marginBottom:32 }}>We're always looking for talented individuals to help us shape the future of banking.</p>
          <div style={{ display:"flex",gap:16,justifyContent:"center",flexWrap:"wrap" }}>
            <button className="btn-green" onClick={() => navigate("careers")}>View Open Positions</button>
            <button className="btn-ghost" onClick={() => navigate("contact")}>Contact HR</button>
          </div>
        </div>
      </section>
    </div>
  );
};

// ── CAREERS PAGE ─────────────────────────────────────────────────────────────
const CareersPage = ({ navigate }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    position: '',
    experience: ''
  });
  const { toast, show } = useToast();

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log('Career application:', formData);
    show('Application submitted successfully! We\'ll review your profile and contact you soon.', 'check');
    setFormData({ name: '', email: '', phone: '', position: '', experience: '' });
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const positions = [
    { title:"Relationship Manager", type:"Full-time", location:"Multiple", dept:"Retail Banking" },
    { title:"Financial Analyst", type:"Full-time", location:"New York, NY", dept:"Finance" },
    { title:"Software Engineer", type:"Full-time", location:"Remote", dept:"Technology" },
    { title:"Marketing Specialist", type:"Full-time", location:"New York, NY", dept:"Marketing" },
    { title:"Loan Officer", type:"Full-time", location:"Multiple", dept:"Lending" },
    { title:"Customer Service Rep", type:"Full-time", location:"Multiple", dept:"Operations" }
  ];

  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"100px 24px 80px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Join Our Team</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:20 }}>Careers at Santuary</h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:600,margin:"0 auto",fontSize:"1.1rem",lineHeight:1.6 }}>
          Build your career with a team that's shaping the future of banking.
        </p>
      </div>

      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:1200,margin:"0 auto" }}>
          <h2 style={{ fontFamily:"var(--serif)",fontSize:"2.5rem",color:"var(--forest)",textAlign:"center",marginBottom:16 }}>Why Work With Us?</h2>
          <p style={{ color:"var(--muted)",textAlign:"center",fontSize:"1.1rem",marginBottom:48 }}>Discover the benefits of joining the Santuary family</p>
          
          <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:32,marginBottom:60 }}>
            {[
              { icon:"users", title:"Great Culture", desc:"Collaborative environment where your voice matters and ideas are valued." },
              { icon:"trending", title:"Career Growth", desc:"Opportunities for advancement with continuous learning and development programs." },
              { icon:"gift", title:"Competitive Benefits", desc:"Comprehensive health, wellness, and financial benefits for you and your family." },
              { icon:"refresh", title:"Work-Life Balance", desc:"Flexible work arrangements and generous time-off policies." },
              { icon:"shield", title:"Job Security", desc:"Stable, growing company with strong financial performance." },
              { icon:"star", title:"Make an Impact", desc:"Help people achieve their financial goals and strengthen communities." }
            ].map((benefit, index) => (
              <div key={index} style={{ background:"#fff",padding:32,borderRadius:16,border:"1px solid #eee",textAlign:"center" }}>
                <div style={{ width:64,height:64,borderRadius:"50%",background:"rgba(30,122,86,.1)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 20px" }}>
                  <Icon name={benefit.icon} size={28} color="var(--jade)"/>
                </div>
                <h3 style={{ color:"var(--forest)",marginBottom:12,fontSize:"1.2rem" }}>{benefit.title}</h3>
                <p style={{ color:"var(--muted)",lineHeight:1.6 }}>{benefit.desc}</p>
              </div>
            ))}
          </div>

          <h3 style={{ fontFamily:"var(--serif)",fontSize:"2rem",color:"var(--forest)",textAlign:"center",marginBottom:32 }}>Open Positions</h3>
          <div style={{ background:"#fff",borderRadius:16,overflow:"hidden",border:"1px solid #eee" }}>
            {positions.map((position, index) => (
              <div key={index} style={{ padding:"24px",borderBottom:index < positions.length - 1 ? "1px solid #eee" : "none",display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                <div>
                  <h4 style={{ color:"var(--forest)",marginBottom:8,fontSize:"1.1rem" }}>{position.title}</h4>
                  <div style={{ display:"flex",gap:16,fontSize:".9rem",color:"var(--muted)" }}>
                    <span>{position.type}</span>
                    <span>•</span>
                    <span>{position.location}</span>
                    <span>•</span>
                    <span>{position.dept}</span>
                  </div>
                </div>
                <button className="btn-green" onClick={() => setFormData({...formData, position: position.title})}>Apply Now</button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding:"80px 24px",background:"#fff" }}>
        <div style={{ maxWidth:800,margin:"0 auto" }}>
          <h3 style={{ fontFamily:"var(--serif)",fontSize:"2rem",color:"var(--forest)",textAlign:"center",marginBottom:32 }}>Quick Application</h3>
          <form onSubmit={handleSubmit} style={{ display:"flex",flexDirection:"column",gap:20 }}>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:20 }}>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                placeholder="Full Name"
                style={{ padding:"14px 16px",border:"1px solid #ddd",borderRadius:8,fontSize:"1rem" }}
              />
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder="Email Address"
                style={{ padding:"14px 16px",border:"1px solid #ddd",borderRadius:8,fontSize:"1rem" }}
              />
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:20 }}>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="Phone Number"
                style={{ padding:"14px 16px",border:"1px solid #ddd",borderRadius:8,fontSize:"1rem" }}
              />
              <input
                type="text"
                name="position"
                value={formData.position}
                onChange={handleChange}
                placeholder="Position of Interest"
                style={{ padding:"14px 16px",border:"1px solid #ddd",borderRadius:8,fontSize:"1rem" }}
              />
            </div>
            <textarea
              name="experience"
              value={formData.experience}
              onChange={handleChange}
              rows={4}
              placeholder="Tell us about your experience and why you'd be a great fit..."
              style={{ padding:"14px 16px",border:"1px solid #ddd",borderRadius:8,fontSize:"1rem",resize:"vertical" }}
            />
            <button
              type="submit"
              className="btn-green"
              style={{ padding:"16px 32px",fontSize:"1rem",fontWeight:600,justifyContent:"center" }}
            >
              Submit Application
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};

// ── FAQ PAGE ──────────────────────────────────────────────────────────────────
const FaqPage = ({ navigate }) => {
  const [activeCategory, setActiveCategory] = useState("general");
  const [expandedItems, setExpandedItems] = useState([]);

  const toggleExpanded = (index) => {
    setExpandedItems(prev => 
      prev.includes(index) 
        ? prev.filter(i => i !== index)
        : [...prev, index]
    );
  };

  const categories = [
    { id: "general", name: "General", icon: "help" },
    { id: "accounts", name: "Accounts", icon: "wallet" },
    { id: "loans", name: "Loans", icon: "trending" },
    { id: "digital", name: "Digital Banking", icon: "mobile" }
  ];

  const faqs = {
    general: [
      { q: "What is Santuary?", a: "Santuary is a full-service financial institution offering personal banking, business banking, mortgages, and investment services. We've been serving our communities since 2010." },
      { q: "Is Santuary FDIC insured?", a: "Yes, all deposit accounts are FDIC insured up to $250,000 per depositor, per institution." },
      { q: "How do I open an account?", a: "You can open an account online in minutes by clicking 'Open Account' on our website, or visit any of our 50+ branch locations." },
      { q: "What are your hours?", a: "Our branches are typically open Monday-Friday 9AM-5PM, with some locations offering Saturday hours. Our digital banking is available 24/7." }
    ],
    accounts: [
      { q: "What types of accounts do you offer?", a: "We offer checking accounts, high-yield savings accounts, money market accounts, CDs, and retirement accounts including IRAs." },
      { q: "Are there monthly fees?", a: "Our checking accounts have no monthly fees and no minimum balance requirements. Some specialty accounts may have fees, which are clearly disclosed." },
      { q: "How do I check my balance?", a: "You can check your balance through our mobile app, online banking, ATM, or by calling our 24/7 customer service line." },
      { q: "Can I set up direct deposit?", a: "Yes, direct deposit is free and easy to set up. You'll need our routing number and your account number, which you can find in online banking." }
    ],
    loans: [
      { q: "What types of loans do you offer?", a: "We offer personal loans, auto loans, home mortgages, home equity lines of credit, business loans, and SBA loans." },
      { q: "How do I apply for a loan?", a: "You can apply online through our website, over the phone, or in person at any branch. The application typically takes 10-15 minutes." },
      { q: "What credit score do I need?", a: "Credit requirements vary by loan type and amount. We consider many factors beyond credit score, including income, employment, and debt-to-income ratio." },
      { q: "How long does approval take?", a: "Many loans can be approved within 24 hours. Mortgages typically take 30-45 days from application to closing." }
    ],
    digital: [
      { q: "Is your mobile app free?", a: "Yes, our mobile banking app is completely free to download and use for all Santuary customers." },
      { q: "What features are available in mobile banking?", a: "You can check balances, transfer funds, pay bills, deposit checks, locate ATMs, and manage your cards from our mobile app." },
      { q: "Is mobile banking secure?", a: "Yes, we use industry-leading security including multi-factor authentication, encryption, and real-time fraud monitoring." },
      { q: "Can I use Zelle?", a: "Yes, Zelle is integrated into our mobile app for fast, secure person-to-person payments." }
    ]
  };

  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"100px 24px 80px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Help Center</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:20 }}>Frequently Asked Questions</h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:600,margin:"0 auto",fontSize:"1.1rem",lineHeight:1.6 }}>
          Find quick answers to common questions about our products and services.
        </p>
      </div>

      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:1000,margin:"0 auto" }}>
          {/* Category Tabs */}
          <div style={{ display:"flex",gap:8,marginBottom:48,justifyContent:"center",flexWrap:"wrap" }}>
            {categories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                style={{
                  padding:"12px 24px",
                  border:"none",
                  borderRadius:25,
                  background:activeCategory === cat.id ? "var(--forest)" : "#fff",
                  color:activeCategory === cat.id ? "#fff" : "var(--charcoal)",
                  fontSize:"1rem",
                  fontWeight:500,
                  cursor:"pointer",
                  display:"flex",
                  alignItems:"center",
                  gap:8,
                  border:"1px solid #eee"
                }}
              >
                <Icon name={cat.icon} size={16} color={activeCategory === cat.id ? "#fff" : "var(--jade)"}/>
                {cat.name}
              </button>
            ))}
          </div>

          {/* FAQ Items */}
          <div style={{ display:"flex",flexDirection:"column",gap:16 }}>
            {faqs[activeCategory].map((faq, index) => (
              <div key={index} style={{ background:"#fff",borderRadius:12,overflow:"hidden",border:"1px solid #eee" }}>
                <button
                  onClick={() => toggleExpanded(index)}
                  style={{
                    width:"100%",
                    padding:"20px 24px",
                    border:"none",
                    background:"none",
                    cursor:"pointer",
                    display:"flex",
                    justifyContent:"space-between",
                    alignItems:"center",
                    textAlign:"left"
                  }}
                >
                  <span style={{ fontSize:"1.1rem",fontWeight:500,color:"var(--forest)" }}>{faq.q}</span>
                  <Icon 
                    name="chevDown" 
                    size={20} 
                    color="var(--jade)"
                    style={{
                      transform: expandedItems.includes(index) ? "rotate(180deg)" : "none",
                      transition:"transform 0.2s"
                    }}
                  />
                </button>
                {expandedItems.includes(index) && (
                  <div style={{ padding:"0 24px 20px",borderTop:"1px solid #eee" }}>
                    <p style={{ color:"var(--muted)",lineHeight:1.6,fontSize:"1rem" }}>{faq.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding:"80px 24px",background:"#fff",textAlign:"center" }}>
        <div style={{ maxWidth:800,margin:"0 auto" }}>
          <h2 style={{ fontFamily:"var(--serif)",fontSize:"2.5rem",color:"var(--forest)",marginBottom:16 }}>Still Have Questions?</h2>
          <p style={{ color:"var(--muted)",fontSize:"1.1rem",marginBottom:32 }}>Our support team is here to help you with any questions or concerns.</p>
          <div style={{ display:"flex",gap:16,justifyContent:"center",flexWrap:"wrap" }}>
            <button className="btn-green" onClick={() => navigate("contact")}>Contact Support</button>
            <button className="btn-ghost" onClick={() => navigate("login")}>Sign In to Online Banking</button>
          </div>
        </div>
      </section>
    </div>
  );
};

// ── DASHBOARD SECTION COMPONENTS ──────────────────────────────────────────────

// Spending Section Component
const DashboardSpendingSection = ({ accounts, formatCurrency }) => {
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('month');
  const [accountId, setAccountId] = useState('');
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [trends, setTrends] = useState([]);

  useEffect(() => {
    const fetchSpendingData = async () => {
      setLoading(true);
      try {
        const [summaryRes, categoriesRes, trendsRes] = await Promise.all([
          apiService.getSpendingSummary({ period, account_id: accountId }),
          apiService.getSpendingCategories({ period, account_id: accountId }),
          apiService.getSpendingTrends({ period })
        ]);
        setSummary(summaryRes.data || {});
        setCategories(categoriesRes.data?.categories || []);
        setTrends(trendsRes.data?.trends || []);
      } catch (err) {
        console.error('Error fetching spending data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSpendingData();
  }, [period, accountId]);

  const categoryColors = ['#1E7A56', '#C9A84C', '#2D9CDB', '#9B51E0', '#EB5757', '#27AE60', '#F2994A', '#56CCF2'];

  if (loading) {
    return (
      <div style={{ background:"#fff",borderRadius:16,padding:40,border:"1px solid #eee",textAlign:"center" }}>
        <div style={{ color:"var(--muted)" }}>Loading spending data...</div>
      </div>
    );
  }

  return (
    <div style={{ display:"flex",flexDirection:"column",gap:20 }}>
      {/* Filters */}
      <div style={{ background:"#fff",borderRadius:16,padding:20,border:"1px solid #eee",display:"flex",gap:16,flexWrap:"wrap",alignItems:"center" }}>
        <div>
          <label style={{ fontSize:".75rem",color:"var(--muted)",display:"block",marginBottom:4 }}>Period</label>
          <select value={period} onChange={e => setPeriod(e.target.value)} style={{ padding:"8px 12px",border:"1px solid #ddd",borderRadius:8,fontSize:".85rem",minWidth:120 }}>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="quarter">This Quarter</option>
            <option value="year">This Year</option>
          </select>
        </div>
        <div>
          <label style={{ fontSize:".75rem",color:"var(--muted)",display:"block",marginBottom:4 }}>Account</label>
          <select value={accountId} onChange={e => setAccountId(e.target.value)} style={{ padding:"8px 12px",border:"1px solid #ddd",borderRadius:8,fontSize:".85rem",minWidth:150 }}>
            <option value="">All Accounts</option>
            {accounts.map(acc => <option key={acc.id} value={acc.id}>{acc.nickname || acc.accountNumber}</option>)}
          </select>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:16 }}>
        <div style={{ background:"linear-gradient(135deg,var(--forest),var(--jade))",borderRadius:16,padding:24,color:"#fff" }}>
          <div style={{ fontSize:".8rem",opacity:.7,marginBottom:8 }}>Total Spent</div>
          <div style={{ fontSize:"1.8rem",fontWeight:700,fontFamily:"var(--serif)" }}>{formatCurrency(summary?.totalSpent || 0)}</div>
          <div style={{ fontSize:".75rem",marginTop:8,color:summary?.changePercent > 0 ? "#fca5a5" : "#86efac" }}>
            {summary?.changePercent > 0 ? '↑' : '↓'} {Math.abs(summary?.changePercent || 0)}% vs last period
          </div>
        </div>
        <div style={{ background:"#fff",borderRadius:16,padding:24,border:"1px solid #eee" }}>
          <div style={{ fontSize:".8rem",color:"var(--muted)",marginBottom:8 }}>Total Income</div>
          <div style={{ fontSize:"1.8rem",fontWeight:700,fontFamily:"var(--serif)",color:"var(--jade)" }}>{formatCurrency(summary?.totalIncome || 0)}</div>
        </div>
        <div style={{ background:"#fff",borderRadius:16,padding:24,border:"1px solid #eee" }}>
          <div style={{ fontSize:".8rem",color:"var(--muted)",marginBottom:8 }}>Net Flow</div>
          <div style={{ fontSize:"1.8rem",fontWeight:700,fontFamily:"var(--serif)",color:summary?.netFlow >= 0 ? "var(--jade)" : "#ef4444" }}>{formatCurrency(summary?.netFlow || 0)}</div>
        </div>
        <div style={{ background:"#fff",borderRadius:16,padding:24,border:"1px solid #eee" }}>
          <div style={{ fontSize:".8rem",color:"var(--muted)",marginBottom:8 }}>Transactions</div>
          <div style={{ fontSize:"1.8rem",fontWeight:700,fontFamily:"var(--serif)",color:"var(--charcoal)" }}>{summary?.transactionCount || 0}</div>
        </div>
      </div>

      {/* Categories */}
      <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.1rem",marginBottom:20 }}>Spending by Category</h3>
        {categories.length > 0 ? (
          <div style={{ display:"flex",flexDirection:"column",gap:12 }}>
            {categories.map((cat, i) => (
              <div key={cat.category} style={{ display:"flex",alignItems:"center",gap:12 }}>
                <div style={{ width:12,height:12,borderRadius:3,background:categoryColors[i % categoryColors.length],flexShrink:0 }} />
                <div style={{ flex:1 }}>
                  <div style={{ display:"flex",justifyContent:"space-between",marginBottom:4 }}>
                    <span style={{ fontSize:".88rem",fontWeight:500 }}>{cat.category}</span>
                    <span style={{ fontSize:".88rem",fontWeight:600 }}>{formatCurrency(cat.total)}</span>
                  </div>
                  <div style={{ height:8,background:"#f0f0f0",borderRadius:4,overflow:"hidden" }}>
                    <div style={{ height:"100%",width:`${cat.percentage}%`,background:categoryColors[i % categoryColors.length],borderRadius:4,transition:"width .3s" }} />
                  </div>
                </div>
                <span style={{ fontSize:".75rem",color:"var(--muted)",minWidth:40,textAlign:"right" }}>{cat.percentage}%</span>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ textAlign:"center",padding:"30px 0",color:"var(--muted)" }}>No spending data for this period</div>
        )}
      </div>
    </div>
  );
};

// Transfer Section Component
const DashboardTransferSection = ({ accounts, formatCurrency, onTransferComplete, show }) => {
  const [fromAccount, setFromAccount] = useState('');
  const [toAccount, setToAccount] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleTransfer = async (e) => {
    e.preventDefault();
    setError('');

    if (!fromAccount || !toAccount) {
      setError('Please select both accounts');
      return;
    }
    if (fromAccount === toAccount) {
      setError('Cannot transfer to the same account');
      return;
    }
    if (!amount || parseFloat(amount) <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    const sourceAcc = accounts.find(a => a.id === fromAccount);
    if (sourceAcc && parseFloat(amount) > (sourceAcc.availableBalance || sourceAcc.balance)) {
      setError('Insufficient funds');
      return;
    }

    setLoading(true);
    try {
      const result = await apiService.executeDashboardTransfer({
        from_account_id: fromAccount,
        to_account_id: toAccount,
        amount: parseFloat(amount),
        description: description || 'Transfer'
      });

      if (result.success) {
        show('Transfer completed successfully!', 'check');
        setFromAccount('');
        setToAccount('');
        setAmount('');
        setDescription('');
        onTransferComplete();
      } else {
        setError(result.message || 'Transfer failed');
      }
    } catch (err) {
      setError(err.message || 'Transfer failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee",maxWidth:500 }}>
      <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem",marginBottom:8 }}>Transfer Money</h3>
      <p style={{ color:"var(--muted)",fontSize:".87rem",marginBottom:24 }}>Move funds between your accounts instantly.</p>
      
      <form onSubmit={handleTransfer} style={{ display:"flex",flexDirection:"column",gap:18 }}>
        <div>
          <label style={{ fontSize:".82rem",fontWeight:600,color:"var(--charcoal)",display:"block",marginBottom:6 }}>From Account</label>
          <select value={fromAccount} onChange={e => setFromAccount(e.target.value)} style={{ width:"100%",padding:"12px 14px",border:"1px solid #ddd",borderRadius:8,fontSize:".9rem" }}>
            <option value="">Select source account...</option>
            {accounts.filter(a => a.status === 'active' && (a.approvalStatus === 'approved' || !a.approvalStatus)).map(acc => (
              <option key={acc.id} value={acc.id}>{acc.nickname || acc.accountType?.name} - {formatCurrency(acc.balance)}</option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ fontSize:".82rem",fontWeight:600,color:"var(--charcoal)",display:"block",marginBottom:6 }}>To Account</label>
          <select value={toAccount} onChange={e => setToAccount(e.target.value)} style={{ width:"100%",padding:"12px 14px",border:"1px solid #ddd",borderRadius:8,fontSize:".9rem" }}>
            <option value="">Select destination account...</option>
            {accounts.filter(a => a.status === 'active' && a.id !== fromAccount && (a.approvalStatus === 'approved' || !a.approvalStatus)).map(acc => (
              <option key={acc.id} value={acc.id}>{acc.nickname || acc.accountType?.name} - {formatCurrency(acc.balance)}</option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ fontSize:".82rem",fontWeight:600,color:"var(--charcoal)",display:"block",marginBottom:6 }}>Amount</label>
          <div style={{ position:"relative" }}>
            <span style={{ position:"absolute",left:14,top:"50%",transform:"translateY(-50%)",color:"var(--muted)" }}>$</span>
            <input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" style={{ width:"100%",padding:"12px 14px 12px 28px",border:"1px solid #ddd",borderRadius:8,fontSize:".9rem",boxSizing:"border-box" }} />
          </div>
        </div>

        <div>
          <label style={{ fontSize:".82rem",fontWeight:600,color:"var(--charcoal)",display:"block",marginBottom:6 }}>Description (optional)</label>
          <input type="text" value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g., Savings transfer" maxLength={100} style={{ width:"100%",padding:"12px 14px",border:"1px solid #ddd",borderRadius:8,fontSize:".9rem",boxSizing:"border-box" }} />
        </div>

        {error && <div style={{ color:"#ef4444",fontSize:".84rem",padding:"10px 12px",background:"rgba(239,68,68,.07)",borderRadius:6 }}>{error}</div>}

        <button type="submit" className="btn-green" style={{ padding:"14px 24px",fontSize:".95rem",marginTop:8 }} disabled={loading}>
          {loading ? 'Processing...' : 'Transfer Funds'}
        </button>
      </form>
    </div>
  );
};

// Cards Section Component
const DashboardCardsSection = ({ accounts, formatCurrency, show }) => {
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddCard, setShowAddCard] = useState(false);
  const [newCard, setNewCard] = useState({ account_id: '', card_type: 'debit', cardholder_name: '' });
  const [creating, setCreating] = useState(false);

  const fetchCards = async () => {
    try {
      const result = await apiService.getDashboardCards();
      setCards(result.data?.cards || []);
    } catch (err) {
      console.error('Error fetching cards:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCards(); }, []);

  const handleFreezeToggle = async (card) => {
    try {
      if (card.status === 'active') {
        await apiService.freezeDashboardCard(card.id);
        show('Card frozen successfully', 'check');
      } else if (card.status === 'frozen') {
        await apiService.unfreezeDashboardCard(card.id);
        show('Card unfrozen successfully', 'check');
      }
      fetchCards();
    } catch (err) {
      show(err.message || 'Failed to update card', 'alert');
    }
  };

  const handleAddCard = async (e) => {
    e.preventDefault();
    if (!newCard.account_id || !newCard.cardholder_name) {
      show('Please fill all required fields', 'alert');
      return;
    }
    setCreating(true);
    try {
      await apiService.createDashboardCard(newCard);
      show('Card created successfully!', 'check');
      setShowAddCard(false);
      setNewCard({ account_id: '', card_type: 'debit', cardholder_name: '' });
      fetchCards();
    } catch (err) {
      show(err.message || 'Failed to create card', 'alert');
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return <div style={{ background:"#fff",borderRadius:16,padding:40,border:"1px solid #eee",textAlign:"center",color:"var(--muted)" }}>Loading cards...</div>;
  }

  return (
    <div style={{ display:"flex",flexDirection:"column",gap:20 }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center" }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem" }}>My Cards</h3>
        <button onClick={() => setShowAddCard(true)} className="btn-green" style={{ display:"flex",alignItems:"center",gap:6 }}>
          <Icon name="plus" size={16} color="#fff" /> Request New Card
        </button>
      </div>

      {cards.length > 0 ? (
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(320px,1fr))",gap:20 }}>
          {cards.map(card => (
            <div key={card.id} style={{ background:card.status === 'frozen' ? "linear-gradient(135deg,#6b7280,#9ca3af)" : "linear-gradient(135deg,var(--forest),var(--jade))",borderRadius:16,padding:24,color:"#fff",position:"relative",overflow:"hidden" }}>
              <div style={{ position:"absolute",top:-30,right:-30,width:100,height:100,borderRadius:"50%",background:"rgba(255,255,255,.06)" }} />
              <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:20 }}>
                <div>
                  <div style={{ fontSize:".75rem",opacity:.7,textTransform:"uppercase",letterSpacing:1 }}>{card.brand}</div>
                  <div style={{ fontSize:".85rem",fontWeight:600 }}>{card.card_type === 'credit' ? 'Credit Card' : 'Debit Card'}</div>
                </div>
                <div style={{ padding:"4px 10px",background:card.status === 'active' ? "rgba(255,255,255,.2)" : "rgba(0,0,0,.2)",borderRadius:12,fontSize:".7rem",fontWeight:600,textTransform:"uppercase" }}>
                  {card.status}
                </div>
              </div>
              <div style={{ fontFamily:"var(--mono)",fontSize:"1.3rem",letterSpacing:3,marginBottom:16 }}>{card.masked_number}</div>
              <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-end" }}>
                <div>
                  <div style={{ fontSize:".65rem",opacity:.6,marginBottom:2 }}>CARDHOLDER</div>
                  <div style={{ fontSize:".85rem",fontWeight:500 }}>{card.cardholder_name}</div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:".65rem",opacity:.6,marginBottom:2 }}>EXPIRES</div>
                  <div style={{ fontSize:".85rem" }}>{new Date(card.expiry_date).toLocaleDateString('en-US', { month: '2-digit', year: '2-digit' })}</div>
                </div>
              </div>
              <div style={{ marginTop:16,paddingTop:16,borderTop:"1px solid rgba(255,255,255,.15)",display:"flex",gap:10 }}>
                <button onClick={() => handleFreezeToggle(card)} style={{ flex:1,padding:"8px",background:"rgba(255,255,255,.15)",border:"none",borderRadius:8,color:"#fff",cursor:"pointer",fontSize:".8rem",fontWeight:500 }}>
                  {card.status === 'frozen' ? 'Unfreeze' : 'Freeze Card'}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ background:"#fff",borderRadius:16,padding:40,border:"1px solid #eee",textAlign:"center" }}>
          <div style={{ fontSize:"1rem",color:"var(--charcoal)",marginBottom:8 }}>No cards found</div>
          <div style={{ fontSize:".85rem",color:"var(--muted)",marginBottom:20 }}>Request a new card to get started</div>
          <button onClick={() => setShowAddCard(true)} className="btn-green">Request Card</button>
        </div>
      )}

      {/* Add Card Modal */}
      {showAddCard && (
        <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,.45)",zIndex:2000,display:"flex",alignItems:"center",justifyContent:"center" }} onClick={() => setShowAddCard(false)}>
          <div style={{ background:"#fff",borderRadius:16,padding:32,width:"100%",maxWidth:420,boxShadow:"0 20px 60px rgba(0,0,0,.2)" }} onClick={e => e.stopPropagation()}>
            <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.3rem",color:"var(--forest)",marginBottom:20 }}>Request New Card</h3>
            <form onSubmit={handleAddCard} style={{ display:"flex",flexDirection:"column",gap:16 }}>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Link to Account *</label>
                <select value={newCard.account_id} onChange={e => setNewCard({...newCard, account_id: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8 }}>
                  <option value="">Select account...</option>
                  {accounts.map(acc => <option key={acc.id} value={acc.id}>{acc.nickname || acc.accountType?.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Card Type</label>
                <select value={newCard.card_type} onChange={e => setNewCard({...newCard, card_type: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8 }}>
                  <option value="debit">Debit Card</option>
                  <option value="credit">Credit Card</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Cardholder Name *</label>
                <input value={newCard.cardholder_name} onChange={e => setNewCard({...newCard, cardholder_name: e.target.value})} placeholder="Name as it appears on card" style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
              </div>
              <div style={{ display:"flex",gap:10,marginTop:8 }}>
                <button type="button" onClick={() => setShowAddCard(false)} style={{ flex:1,padding:"10px",border:"1px solid #ddd",borderRadius:8,background:"none",cursor:"pointer" }}>Cancel</button>
                <button type="submit" className="btn-green" style={{ flex:1,padding:"10px" }} disabled={creating}>{creating ? 'Creating...' : 'Request Card'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// Settings Section Component
const DashboardSettingsSection = ({ show }) => {
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState({});
  const [notifications, setNotifications] = useState({});
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const result = await apiService.getDashboardSettings();
        setProfile(result.data?.profile || {});
        setNotifications(result.data?.notificationSettings || {});
      } catch (err) {
        console.error('Error fetching settings:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleProfileSave = async () => {
    setSaving(true);
    try {
      await apiService.updateDashboardProfile(profile);
      show('Profile updated successfully!', 'check');
    } catch (err) {
      show(err.message || 'Failed to update profile', 'alert');
    } finally {
      setSaving(false);
    }
  };

  const handleNotificationsSave = async () => {
    setSaving(true);
    try {
      await apiService.updateDashboardNotifications(notifications);
      show('Notification preferences saved!', 'check');
    } catch (err) {
      show(err.message || 'Failed to update notifications', 'alert');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPasswordError('');
    
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordError('Passwords do not match');
      return;
    }
    if (passwords.newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters');
      return;
    }

    setSaving(true);
    try {
      await apiService.changeDashboardPassword(passwords);
      show('Password changed successfully!', 'check');
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPasswordError(err.message || 'Failed to change password');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div style={{ background:"#fff",borderRadius:16,padding:40,border:"1px solid #eee",textAlign:"center",color:"var(--muted)" }}>Loading settings...</div>;
  }

  const tabs = [
    { key: 'profile', label: 'Profile', icon: 'users' },
    { key: 'security', label: 'Security', icon: 'lock' },
    { key: 'notifications', label: 'Notifications', icon: 'bell' }
  ];

  return (
    <div style={{ display:"flex",gap:24,flexWrap:"wrap" }}>
      {/* Sidebar */}
      <div style={{ width:200,flexShrink:0 }}>
        <div style={{ background:"#fff",borderRadius:12,border:"1px solid #eee",overflow:"hidden" }}>
          {tabs.map(tab => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)} style={{ display:"flex",alignItems:"center",gap:10,width:"100%",padding:"14px 16px",background:activeTab === tab.key ? "var(--ivory)" : "transparent",border:"none",borderLeft:activeTab === tab.key ? "3px solid var(--jade)" : "3px solid transparent",cursor:"pointer",fontSize:".88rem",fontWeight:activeTab === tab.key ? 600 : 400,color:activeTab === tab.key ? "var(--forest)" : "var(--charcoal)",textAlign:"left" }}>
              <Icon name={tab.icon} size={16} color={activeTab === tab.key ? "var(--jade)" : "var(--muted)"} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div style={{ flex:1,minWidth:300 }}>
        {activeTab === 'profile' && (
          <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
            <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.2rem",color:"var(--forest)",marginBottom:20 }}>Profile Settings</h3>
            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:16 }}>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>First Name</label>
                <input value={profile.first_name || ''} onChange={e => setProfile({...profile, first_name: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
              </div>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Last Name</label>
                <input value={profile.last_name || ''} onChange={e => setProfile({...profile, last_name: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
              </div>
              <div style={{ gridColumn:"1/-1" }}>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Email</label>
                <input value={profile.email || ''} disabled style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,background:"#f9f9f9",boxSizing:"border-box" }} />
              </div>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Phone</label>
                <input value={profile.phone || ''} onChange={e => setProfile({...profile, phone: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
              </div>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>City</label>
                <input value={profile.city || ''} onChange={e => setProfile({...profile, city: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
              </div>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>State</label>
                <input value={profile.state || ''} onChange={e => setProfile({...profile, state: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
              </div>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>ZIP Code</label>
                <input value={profile.zip_code || ''} onChange={e => setProfile({...profile, zip_code: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
              </div>
            </div>
            <button onClick={handleProfileSave} className="btn-green" style={{ marginTop:20,padding:"12px 28px" }} disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button>
          </div>
        )}

        {activeTab === 'security' && (
          <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
            <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.2rem",color:"var(--forest)",marginBottom:20 }}>Change Password</h3>
            <form onSubmit={handlePasswordChange} style={{ maxWidth:400,display:"flex",flexDirection:"column",gap:16 }}>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Current Password</label>
                <input type="password" value={passwords.currentPassword} onChange={e => setPasswords({...passwords, currentPassword: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
              </div>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>New Password</label>
                <input type="password" value={passwords.newPassword} onChange={e => setPasswords({...passwords, newPassword: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
              </div>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Confirm New Password</label>
                <input type="password" value={passwords.confirmPassword} onChange={e => setPasswords({...passwords, confirmPassword: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
              </div>
              {passwordError && <div style={{ color:"#ef4444",fontSize:".84rem",padding:"8px 12px",background:"rgba(239,68,68,.07)",borderRadius:6 }}>{passwordError}</div>}
              <button type="submit" className="btn-green" style={{ padding:"12px 28px" }} disabled={saving}>{saving ? 'Changing...' : 'Change Password'}</button>
            </form>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
            <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.2rem",color:"var(--forest)",marginBottom:20 }}>Notification Preferences</h3>
            <div style={{ display:"flex",flexDirection:"column",gap:16 }}>
              {[
                { key: 'emailNotifications', label: 'Email Notifications', desc: 'Receive important updates via email' },
                { key: 'transactionAlerts', label: 'Transaction Alerts', desc: 'Get notified for every transaction' },
                { key: 'securityAlerts', label: 'Security Alerts', desc: 'Alerts for login attempts and security events' },
                { key: 'marketingEmails', label: 'Marketing Emails', desc: 'Receive promotional offers and news' },
                { key: 'weeklyDigest', label: 'Weekly Digest', desc: 'Weekly summary of your account activity' }
              ].map(item => (
                <div key={item.key} style={{ display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 0",borderBottom:"1px solid #f0f0f0" }}>
                  <div>
                    <div style={{ fontWeight:500,fontSize:".9rem" }}>{item.label}</div>
                    <div style={{ fontSize:".8rem",color:"var(--muted)" }}>{item.desc}</div>
                  </div>
                  <label style={{ position:"relative",width:48,height:26,cursor:"pointer" }}>
                    <input type="checkbox" checked={notifications[item.key] || false} onChange={e => setNotifications({...notifications, [item.key]: e.target.checked})} style={{ opacity:0,width:0,height:0 }} />
                    <span style={{ position:"absolute",inset:0,background:notifications[item.key] ? "var(--jade)" : "#ccc",borderRadius:26,transition:".3s" }}>
                      <span style={{ position:"absolute",left:notifications[item.key] ? 24 : 2,top:2,width:22,height:22,background:"#fff",borderRadius:"50%",transition:".3s" }} />
                    </span>
                  </label>
                </div>
              ))}
            </div>
            <button onClick={handleNotificationsSave} className="btn-green" style={{ marginTop:20,padding:"12px 28px" }} disabled={saving}>{saving ? 'Saving...' : 'Save Preferences'}</button>
          </div>
        )}
      </div>
    </div>
  );
};

// Bill Payments Section Component
const DashboardBillsSection = ({ accounts, formatCurrency, show }) => {
  const [bills, setBills] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [showAddBill, setShowAddBill] = useState(false);
  const [showPayModal, setShowPayModal] = useState(null);
  const [selectedAccount, setSelectedAccount] = useState('');
  const [newBill, setNewBill] = useState({ payee_name: '', amount: '', due_date: '', account_id: '', category: 'other', frequency: 'one-time' });

  const fetchBills = async () => {
    try {
      const result = await apiService.getDashboardBills();
      setBills(result.data?.bills || []);
      setSummary(result.data?.summary || {});
    } catch (err) {
      console.error('Error fetching bills:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchBills(); }, []);

  const handlePayBill = async (bill) => {
    if (!selectedAccount) {
      show('Please select an account', 'alert');
      return;
    }
    try {
      await apiService.payDashboardBill(bill.id, selectedAccount);
      show('Bill paid successfully!', 'check');
      setShowPayModal(null);
      setSelectedAccount('');
      fetchBills();
    } catch (err) {
      show(err.message || 'Failed to pay bill', 'alert');
    }
  };

  const handleAddBill = async (e) => {
    e.preventDefault();
    if (!newBill.payee_name || !newBill.amount || !newBill.due_date || !newBill.account_id) {
      show('Please fill all required fields', 'alert');
      return;
    }
    try {
      await apiService.createDashboardBill(newBill);
      show('Bill added successfully!', 'check');
      setShowAddBill(false);
      setNewBill({ payee_name: '', amount: '', due_date: '', account_id: '', category: 'other', frequency: 'one-time' });
      fetchBills();
    } catch (err) {
      show(err.message || 'Failed to add bill', 'alert');
    }
  };

  const handleDeleteBill = async (billId) => {
    if (!window.confirm('Delete this bill?')) return;
    try {
      await apiService.deleteDashboardBill(billId);
      show('Bill deleted', 'check');
      fetchBills();
    } catch (err) {
      show(err.message || 'Failed to delete bill', 'alert');
    }
  };

  const categoryIcons = { utilities: 'zap', rent: 'home', insurance: 'shield', subscription: 'repeat', credit_card: 'credit-card', loan: 'percent', other: 'file-text' };

  if (loading) return <div style={{ background:"#fff",borderRadius:16,padding:40,border:"1px solid #eee",textAlign:"center",color:"var(--muted)" }}>Loading bills...</div>;

  return (
    <div style={{ display:"flex",flexDirection:"column",gap:20 }}>
      {/* Summary Cards */}
      <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:16 }}>
        <div style={{ background:"linear-gradient(135deg,#ef4444,#f87171)",borderRadius:16,padding:20,color:"#fff" }}>
          <div style={{ fontSize:".75rem",opacity:.8 }}>Overdue</div>
          <div style={{ fontSize:"1.6rem",fontWeight:700,fontFamily:"var(--serif)" }}>{formatCurrency(summary.overdueAmount || 0)}</div>
          <div style={{ fontSize:".7rem",marginTop:4 }}>{summary.overdueCount || 0} bills</div>
        </div>
        <div style={{ background:"linear-gradient(135deg,var(--gold),#d4a84b)",borderRadius:16,padding:20,color:"#fff" }}>
          <div style={{ fontSize:".75rem",opacity:.8 }}>Upcoming</div>
          <div style={{ fontSize:"1.6rem",fontWeight:700,fontFamily:"var(--serif)" }}>{formatCurrency(summary.upcomingAmount || 0)}</div>
          <div style={{ fontSize:".7rem",marginTop:4 }}>{summary.upcomingCount || 0} bills</div>
        </div>
        <div style={{ background:"linear-gradient(135deg,var(--forest),var(--jade))",borderRadius:16,padding:20,color:"#fff" }}>
          <div style={{ fontSize:".75rem",opacity:.8 }}>Paid This Month</div>
          <div style={{ fontSize:"1.6rem",fontWeight:700,fontFamily:"var(--serif)" }}>{formatCurrency(summary.paidThisMonth || 0)}</div>
        </div>
      </div>

      {/* Bills List */}
      <div style={{ background:"#fff",borderRadius:16,padding:24,border:"1px solid #eee" }}>
        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20 }}>
          <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.15rem" }}>Your Bills</h3>
          <button onClick={() => setShowAddBill(true)} className="btn-green" style={{ display:"flex",alignItems:"center",gap:6,padding:"8px 16px" }}>
            <Icon name="plus" size={16} color="#fff" /> Add Bill
          </button>
        </div>

        {bills.length > 0 ? (
          <div style={{ display:"flex",flexDirection:"column",gap:12 }}>
            {bills.map(bill => (
              <div key={bill.id} style={{ display:"flex",alignItems:"center",gap:14,padding:"14px 16px",background:bill.isOverdue ? "rgba(239,68,68,.05)" : "#fafafa",borderRadius:12,border:bill.isOverdue ? "1px solid rgba(239,68,68,.2)" : "1px solid #eee" }}>
                <div style={{ width:42,height:42,borderRadius:10,background:bill.isOverdue ? "rgba(239,68,68,.1)" : "rgba(30,122,86,.1)",display:"flex",alignItems:"center",justifyContent:"center" }}>
                  <Icon name={categoryIcons[bill.category] || 'file-text'} size={18} color={bill.isOverdue ? "#ef4444" : "var(--jade)"} />
                </div>
                <div style={{ flex:1 }}>
                  <div style={{ fontWeight:600,fontSize:".9rem",color:"var(--charcoal)" }}>{bill.payeeName}</div>
                  <div style={{ fontSize:".75rem",color:"var(--muted)" }}>
                    Due: {new Date(bill.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    {bill.isOverdue && <span style={{ color:"#ef4444",fontWeight:600,marginLeft:8 }}>OVERDUE</span>}
                    {bill.daysUntilDue > 0 && bill.daysUntilDue <= 7 && <span style={{ color:"#f59e0b",marginLeft:8 }}>Due in {bill.daysUntilDue} days</span>}
                  </div>
                </div>
                <div style={{ fontFamily:"var(--mono)",fontWeight:700,fontSize:".95rem",color:"var(--charcoal)" }}>{formatCurrency(bill.amount)}</div>
                <div style={{ display:"flex",gap:8 }}>
                  {bill.status === 'pending' && (
                    <button onClick={() => setShowPayModal(bill)} style={{ padding:"6px 14px",background:"var(--jade)",color:"#fff",border:"none",borderRadius:6,cursor:"pointer",fontSize:".8rem",fontWeight:500 }}>Pay</button>
                  )}
                  {bill.status === 'paid' && (
                    <span style={{ padding:"6px 12px",background:"rgba(30,122,86,.1)",color:"var(--jade)",borderRadius:6,fontSize:".75rem",fontWeight:600 }}>PAID</span>
                  )}
                  {bill.status === 'pending' && (
                    <button onClick={() => handleDeleteBill(bill.id)} style={{ padding:"6px 10px",background:"none",border:"1px solid #ddd",borderRadius:6,cursor:"pointer" }}>
                      <Icon name="trash" size={14} color="var(--muted)" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ textAlign:"center",padding:"40px 0",color:"var(--muted)" }}>
            <div style={{ marginBottom:8 }}>No bills found</div>
            <button onClick={() => setShowAddBill(true)} className="btn-green">Add Your First Bill</button>
          </div>
        )}
      </div>

      {/* Pay Bill Modal */}
      {showPayModal && (
        <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,.45)",zIndex:2000,display:"flex",alignItems:"center",justifyContent:"center" }} onClick={() => setShowPayModal(null)}>
          <div style={{ background:"#fff",borderRadius:16,padding:28,width:"100%",maxWidth:400,boxShadow:"0 20px 60px rgba(0,0,0,.2)" }} onClick={e => e.stopPropagation()}>
            <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.2rem",color:"var(--forest)",marginBottom:16 }}>Pay Bill</h3>
            <div style={{ marginBottom:16,padding:16,background:"#f9f9f9",borderRadius:8 }}>
              <div style={{ fontWeight:600 }}>{showPayModal.payeeName}</div>
              <div style={{ fontSize:"1.3rem",fontWeight:700,color:"var(--jade)",marginTop:4 }}>{formatCurrency(showPayModal.amount)}</div>
            </div>
            <div style={{ marginBottom:16 }}>
              <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Pay From Account</label>
              <select value={selectedAccount} onChange={e => setSelectedAccount(e.target.value)} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8 }}>
                <option value="">Select account...</option>
                {accounts.filter(a => a.status === 'active').map(acc => (
                  <option key={acc.id} value={acc.id}>{acc.nickname || acc.accountType?.name} - {formatCurrency(acc.balance)}</option>
                ))}
              </select>
            </div>
            <div style={{ display:"flex",gap:10 }}>
              <button onClick={() => setShowPayModal(null)} style={{ flex:1,padding:"10px",border:"1px solid #ddd",borderRadius:8,background:"none",cursor:"pointer" }}>Cancel</button>
              <button onClick={() => handlePayBill(showPayModal)} className="btn-green" style={{ flex:1,padding:"10px" }}>Pay Now</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Bill Modal */}
      {showAddBill && (
        <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,.45)",zIndex:2000,display:"flex",alignItems:"center",justifyContent:"center" }} onClick={() => setShowAddBill(false)}>
          <div style={{ background:"#fff",borderRadius:16,padding:28,width:"100%",maxWidth:450,boxShadow:"0 20px 60px rgba(0,0,0,.2)" }} onClick={e => e.stopPropagation()}>
            <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.2rem",color:"var(--forest)",marginBottom:20 }}>Add New Bill</h3>
            <form onSubmit={handleAddBill} style={{ display:"flex",flexDirection:"column",gap:14 }}>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Payee Name *</label>
                <input value={newBill.payee_name} onChange={e => setNewBill({...newBill, payee_name: e.target.value})} placeholder="e.g., Electric Company" style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
              </div>
              <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12 }}>
                <div>
                  <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Amount *</label>
                  <input type="number" min="0.01" step="0.01" value={newBill.amount} onChange={e => setNewBill({...newBill, amount: e.target.value})} placeholder="0.00" style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
                </div>
                <div>
                  <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Due Date *</label>
                  <input type="date" value={newBill.due_date} onChange={e => setNewBill({...newBill, due_date: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
                </div>
              </div>
              <div>
                <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Pay From Account *</label>
                <select value={newBill.account_id} onChange={e => setNewBill({...newBill, account_id: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8 }}>
                  <option value="">Select account...</option>
                  {accounts.map(acc => <option key={acc.id} value={acc.id}>{acc.nickname || acc.accountType?.name}</option>)}
                </select>
              </div>
              <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12 }}>
                <div>
                  <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Category</label>
                  <select value={newBill.category} onChange={e => setNewBill({...newBill, category: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8 }}>
                    <option value="utilities">Utilities</option>
                    <option value="rent">Rent</option>
                    <option value="insurance">Insurance</option>
                    <option value="subscription">Subscription</option>
                    <option value="credit_card">Credit Card</option>
                    <option value="loan">Loan</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Frequency</label>
                  <select value={newBill.frequency} onChange={e => setNewBill({...newBill, frequency: e.target.value})} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8 }}>
                    <option value="one-time">One-time</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
              </div>
              <div style={{ display:"flex",gap:10,marginTop:8 }}>
                <button type="button" onClick={() => setShowAddBill(false)} style={{ flex:1,padding:"10px",border:"1px solid #ddd",borderRadius:8,background:"none",cursor:"pointer" }}>Cancel</button>
                <button type="submit" className="btn-green" style={{ flex:1,padding:"10px" }}>Add Bill</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// Loans Section Component
const DashboardLoansSection = ({ accounts, formatCurrency, show }) => {
  const [loans, setLoans] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [showPayModal, setShowPayModal] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [selectedAccount, setSelectedAccount] = useState('');

  const fetchLoans = async () => {
    try {
      const result = await apiService.getDashboardLoans();
      setLoans(result.data?.loans || []);
      setSummary(result.data?.summary || {});
    } catch (err) {
      console.error('Error fetching loans:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLoans(); }, []);

  const handlePayment = async () => {
    if (!selectedAccount || !paymentAmount) {
      show('Please fill all fields', 'alert');
      return;
    }
    try {
      const result = await apiService.makeLoanPayment(showPayModal.id, selectedAccount, parseFloat(paymentAmount));
      show(result.message || 'Payment successful!', 'check');
      setShowPayModal(null);
      setPaymentAmount('');
      setSelectedAccount('');
      fetchLoans();
    } catch (err) {
      show(err.message || 'Payment failed', 'alert');
    }
  };

  if (loading) return <div style={{ background:"#fff",borderRadius:16,padding:40,border:"1px solid #eee",textAlign:"center",color:"var(--muted)" }}>Loading loans...</div>;

  return (
    <div style={{ display:"flex",flexDirection:"column",gap:20 }}>
      {/* Summary */}
      <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:16 }}>
        <div style={{ background:"linear-gradient(135deg,var(--forest),var(--jade))",borderRadius:16,padding:24,color:"#fff" }}>
          <div style={{ fontSize:".8rem",opacity:.7 }}>Total Balance</div>
          <div style={{ fontSize:"1.8rem",fontWeight:700,fontFamily:"var(--serif)" }}>{formatCurrency(summary.totalBalance || 0)}</div>
          <div style={{ fontSize:".75rem",marginTop:4 }}>{summary.activeLoans || 0} active loans</div>
        </div>
        <div style={{ background:"#fff",borderRadius:16,padding:24,border:"1px solid #eee" }}>
          <div style={{ fontSize:".8rem",color:"var(--muted)" }}>Monthly Payment</div>
          <div style={{ fontSize:"1.8rem",fontWeight:700,fontFamily:"var(--serif)",color:"var(--charcoal)" }}>{formatCurrency(summary.totalMonthlyPayment || 0)}</div>
        </div>
        <div style={{ background:"#fff",borderRadius:16,padding:24,border:"1px solid #eee" }}>
          <div style={{ fontSize:".8rem",color:"var(--muted)" }}>Next Payment</div>
          <div style={{ fontSize:"1.1rem",fontWeight:600,color:"var(--charcoal)" }}>
            {summary.nextPaymentDate ? new Date(summary.nextPaymentDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'N/A'}
          </div>
        </div>
      </div>

      {/* Loans List */}
      {loans.length > 0 ? (
        <div style={{ display:"flex",flexDirection:"column",gap:16 }}>
          {loans.map(loan => (
            <div key={loan.id} style={{ background:"#fff",borderRadius:16,padding:24,border:"1px solid #eee" }}>
              <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:16 }}>
                <div>
                  <div style={{ display:"flex",alignItems:"center",gap:10 }}>
                    <span style={{ fontFamily:"var(--serif)",fontWeight:600,fontSize:"1.1rem",color:"var(--forest)" }}>{loan.loanType}</span>
                    <span style={{ padding:"3px 10px",borderRadius:12,fontSize:".7rem",fontWeight:600,textTransform:"uppercase",background:loan.status === 'active' ? "rgba(30,122,86,.1)" : loan.status === 'paid_off' ? "rgba(59,130,246,.1)" : "rgba(156,163,175,.1)",color:loan.status === 'active' ? "var(--jade)" : loan.status === 'paid_off' ? "#3b82f6" : "#6b7280" }}>
                      {loan.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div style={{ fontSize:".8rem",color:"var(--muted)",marginTop:4 }}>{loan.purpose || 'General purpose'}</div>
                </div>
                {loan.status === 'active' && (
                  <button onClick={() => { setShowPayModal(loan); setPaymentAmount(loan.monthlyPayment.toString()); }} className="btn-green" style={{ padding:"8px 16px",fontSize:".85rem" }}>Make Payment</button>
                )}
              </div>

              <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:16,marginBottom:16 }}>
                <div>
                  <div style={{ fontSize:".7rem",color:"var(--muted)",textTransform:"uppercase" }}>Original Amount</div>
                  <div style={{ fontWeight:600,color:"var(--charcoal)" }}>{formatCurrency(loan.originalAmount)}</div>
                </div>
                <div>
                  <div style={{ fontSize:".7rem",color:"var(--muted)",textTransform:"uppercase" }}>Current Balance</div>
                  <div style={{ fontWeight:600,color:"var(--charcoal)" }}>{formatCurrency(loan.currentBalance)}</div>
                </div>
                <div>
                  <div style={{ fontSize:".7rem",color:"var(--muted)",textTransform:"uppercase" }}>Interest Rate</div>
                  <div style={{ fontWeight:600,color:"var(--charcoal)" }}>{loan.interestRate}%</div>
                </div>
                <div>
                  <div style={{ fontSize:".7rem",color:"var(--muted)",textTransform:"uppercase" }}>Monthly Payment</div>
                  <div style={{ fontWeight:600,color:"var(--charcoal)" }}>{formatCurrency(loan.monthlyPayment)}</div>
                </div>
              </div>

              {/* Progress Bar */}
              <div style={{ marginBottom:8 }}>
                <div style={{ display:"flex",justifyContent:"space-between",fontSize:".75rem",marginBottom:4 }}>
                  <span style={{ color:"var(--muted)" }}>Paid off</span>
                  <span style={{ fontWeight:600,color:"var(--jade)" }}>{loan.progressPercent}%</span>
                </div>
                <div style={{ height:8,background:"#f0f0f0",borderRadius:4,overflow:"hidden" }}>
                  <div style={{ height:"100%",width:`${loan.progressPercent}%`,background:"linear-gradient(90deg,var(--jade),var(--forest))",borderRadius:4,transition:"width .3s" }} />
                </div>
              </div>

              {loan.nextPayment && (
                <div style={{ fontSize:".8rem",color:"var(--muted)",marginTop:8 }}>
                  Next payment: <span style={{ fontWeight:600,color:"var(--charcoal)" }}>{formatCurrency(loan.nextPayment.amount)}</span> due {new Date(loan.nextPayment.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div style={{ background:"#fff",borderRadius:16,padding:40,border:"1px solid #eee",textAlign:"center",color:"var(--muted)" }}>
          <div style={{ marginBottom:8 }}>No loans found</div>
          <div style={{ fontSize:".85rem" }}>You don't have any active loans</div>
        </div>
      )}

      {/* Payment Modal */}
      {showPayModal && (
        <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,.45)",zIndex:2000,display:"flex",alignItems:"center",justifyContent:"center" }} onClick={() => setShowPayModal(null)}>
          <div style={{ background:"#fff",borderRadius:16,padding:28,width:"100%",maxWidth:420,boxShadow:"0 20px 60px rgba(0,0,0,.2)" }} onClick={e => e.stopPropagation()}>
            <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.2rem",color:"var(--forest)",marginBottom:16 }}>Make Loan Payment</h3>
            <div style={{ marginBottom:16,padding:16,background:"#f9f9f9",borderRadius:8 }}>
              <div style={{ fontWeight:600 }}>{showPayModal.loanType}</div>
              <div style={{ fontSize:".85rem",color:"var(--muted)" }}>Balance: {formatCurrency(showPayModal.currentBalance)}</div>
            </div>
            <div style={{ marginBottom:14 }}>
              <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Payment Amount</label>
              <input type="number" min="0.01" step="0.01" value={paymentAmount} onChange={e => setPaymentAmount(e.target.value)} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,boxSizing:"border-box" }} />
            </div>
            <div style={{ marginBottom:16 }}>
              <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Pay From Account</label>
              <select value={selectedAccount} onChange={e => setSelectedAccount(e.target.value)} style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8 }}>
                <option value="">Select account...</option>
                {accounts.filter(a => a.status === 'active').map(acc => (
                  <option key={acc.id} value={acc.id}>{acc.nickname || acc.accountType?.name} - {formatCurrency(acc.balance)}</option>
                ))}
              </select>
            </div>
            <div style={{ display:"flex",gap:10 }}>
              <button onClick={() => setShowPayModal(null)} style={{ flex:1,padding:"10px",border:"1px solid #ddd",borderRadius:8,background:"none",cursor:"pointer" }}>Cancel</button>
              <button onClick={handlePayment} className="btn-green" style={{ flex:1,padding:"10px" }}>Pay Now</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Investments Section Component
const DashboardInvestmentsSection = ({ formatCurrency, show }) => {
  const [portfolio, setPortfolio] = useState(null);
  const [holdings, setHoldings] = useState([]);
  const [summary, setSummary] = useState({});
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchInvestments = async () => {
      try {
        const result = await apiService.getDashboardInvestments();
        setPortfolio(result.data?.portfolio);
        setHoldings(result.data?.holdings || []);
        setSummary(result.data?.summary || {});
        setRecentActivity(result.data?.recentActivity || []);
      } catch (err) {
        console.error('Error fetching investments:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchInvestments();
  }, []);

  if (loading) return <div style={{ background:"#fff",borderRadius:16,padding:40,border:"1px solid #eee",textAlign:"center",color:"var(--muted)" }}>Loading investments...</div>;

  if (!portfolio) {
    return (
      <div style={{ background:"#fff",borderRadius:16,padding:40,border:"1px solid #eee",textAlign:"center" }}>
        <Icon name="trending-up" size={48} color="var(--muted)" />
        <h3 style={{ fontFamily:"var(--serif)",color:"var(--forest)",marginTop:16,marginBottom:8 }}>Start Investing</h3>
        <p style={{ color:"var(--muted)",fontSize:".9rem",marginBottom:20 }}>You don't have an investment portfolio yet. Contact us to get started.</p>
        <button className="btn-green">Learn More</button>
      </div>
    );
  }

  return (
    <div style={{ display:"flex",flexDirection:"column",gap:20 }}>
      {/* Summary Cards */}
      <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:16 }}>
        <div style={{ background:"linear-gradient(135deg,var(--forest),var(--jade))",borderRadius:16,padding:24,color:"#fff" }}>
          <div style={{ fontSize:".8rem",opacity:.7 }}>Total Value</div>
          <div style={{ fontSize:"1.8rem",fontWeight:700,fontFamily:"var(--serif)" }}>{formatCurrency(summary.totalValue || 0)}</div>
        </div>
        <div style={{ background:"#fff",borderRadius:16,padding:24,border:"1px solid #eee" }}>
          <div style={{ fontSize:".8rem",color:"var(--muted)" }}>Total Invested</div>
          <div style={{ fontSize:"1.5rem",fontWeight:700,fontFamily:"var(--serif)",color:"var(--charcoal)" }}>{formatCurrency(summary.totalInvested || 0)}</div>
        </div>
        <div style={{ background:"#fff",borderRadius:16,padding:24,border:"1px solid #eee" }}>
          <div style={{ fontSize:".8rem",color:"var(--muted)" }}>Total Gain/Loss</div>
          <div style={{ fontSize:"1.5rem",fontWeight:700,fontFamily:"var(--serif)",color:summary.totalGainLoss >= 0 ? "var(--jade)" : "#ef4444" }}>
            {summary.totalGainLoss >= 0 ? '+' : ''}{formatCurrency(summary.totalGainLoss || 0)}
          </div>
          <div style={{ fontSize:".75rem",color:summary.gainLossPercent >= 0 ? "var(--jade)" : "#ef4444" }}>
            {summary.gainLossPercent >= 0 ? '↑' : '↓'} {Math.abs(summary.gainLossPercent || 0)}%
          </div>
        </div>
        <div style={{ background:"#fff",borderRadius:16,padding:24,border:"1px solid #eee" }}>
          <div style={{ fontSize:".8rem",color:"var(--muted)" }}>Holdings</div>
          <div style={{ fontSize:"1.5rem",fontWeight:700,fontFamily:"var(--serif)",color:"var(--charcoal)" }}>{summary.holdingsCount || 0}</div>
        </div>
      </div>

      {/* Holdings */}
      <div style={{ background:"#fff",borderRadius:16,padding:24,border:"1px solid #eee" }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.1rem",marginBottom:16 }}>Your Holdings</h3>
        {holdings.length > 0 ? (
          <div style={{ overflowX:"auto" }}>
            <table style={{ width:"100%",borderCollapse:"collapse",fontSize:".88rem" }}>
              <thead>
                <tr style={{ borderBottom:"2px solid #eee" }}>
                  <th style={{ textAlign:"left",padding:"10px 8px",color:"var(--muted)",fontWeight:600,fontSize:".75rem",textTransform:"uppercase" }}>Symbol</th>
                  <th style={{ textAlign:"right",padding:"10px 8px",color:"var(--muted)",fontWeight:600,fontSize:".75rem",textTransform:"uppercase" }}>Shares</th>
                  <th style={{ textAlign:"right",padding:"10px 8px",color:"var(--muted)",fontWeight:600,fontSize:".75rem",textTransform:"uppercase" }}>Price</th>
                  <th style={{ textAlign:"right",padding:"10px 8px",color:"var(--muted)",fontWeight:600,fontSize:".75rem",textTransform:"uppercase" }}>Value</th>
                  <th style={{ textAlign:"right",padding:"10px 8px",color:"var(--muted)",fontWeight:600,fontSize:".75rem",textTransform:"uppercase" }}>Gain/Loss</th>
                </tr>
              </thead>
              <tbody>
                {holdings.map(h => (
                  <tr key={h.id} style={{ borderBottom:"1px solid #f5f5f5" }}>
                    <td style={{ padding:"12px 8px" }}>
                      <div style={{ fontWeight:600,color:"var(--charcoal)" }}>{h.symbol}</div>
                      <div style={{ fontSize:".75rem",color:"var(--muted)" }}>{h.name}</div>
                    </td>
                    <td style={{ textAlign:"right",padding:"12px 8px",fontFamily:"var(--mono)" }}>{h.quantity}</td>
                    <td style={{ textAlign:"right",padding:"12px 8px" }}>
                      <div style={{ fontFamily:"var(--mono)" }}>{formatCurrency(h.currentPrice)}</div>
                      <div style={{ fontSize:".7rem",color:h.priceChangePercent24h >= 0 ? "var(--jade)" : "#ef4444" }}>
                        {h.priceChangePercent24h >= 0 ? '+' : ''}{h.priceChangePercent24h.toFixed(2)}%
                      </div>
                    </td>
                    <td style={{ textAlign:"right",padding:"12px 8px",fontWeight:600,fontFamily:"var(--mono)" }}>{formatCurrency(h.currentValue)}</td>
                    <td style={{ textAlign:"right",padding:"12px 8px" }}>
                      <div style={{ fontWeight:600,color:h.gainLoss >= 0 ? "var(--jade)" : "#ef4444",fontFamily:"var(--mono)" }}>
                        {h.gainLoss >= 0 ? '+' : ''}{formatCurrency(h.gainLoss)}
                      </div>
                      <div style={{ fontSize:".7rem",color:h.gainLossPercent >= 0 ? "var(--jade)" : "#ef4444" }}>
                        {h.gainLossPercent >= 0 ? '+' : ''}{h.gainLossPercent}%
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ textAlign:"center",padding:"30px 0",color:"var(--muted)" }}>No holdings yet</div>
        )}
      </div>

      {/* Recent Activity */}
      {recentActivity.length > 0 && (
        <div style={{ background:"#fff",borderRadius:16,padding:24,border:"1px solid #eee" }}>
          <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.1rem",marginBottom:16 }}>Recent Activity</h3>
          <div style={{ display:"flex",flexDirection:"column",gap:10 }}>
            {recentActivity.map(a => (
              <div key={a.id} style={{ display:"flex",alignItems:"center",gap:12,padding:"10px 0",borderBottom:"1px solid #f5f5f5" }}>
                <div style={{ width:36,height:36,borderRadius:8,background:a.type === 'buy' ? "rgba(30,122,86,.1)" : "rgba(239,68,68,.1)",display:"flex",alignItems:"center",justifyContent:"center" }}>
                  <Icon name={a.type === 'buy' ? 'arrow-down' : 'arrow-up'} size={16} color={a.type === 'buy' ? "var(--jade)" : "#ef4444"} />
                </div>
                <div style={{ flex:1 }}>
                  <div style={{ fontWeight:600,fontSize:".88rem" }}>{a.type === 'buy' ? 'Bought' : 'Sold'} {a.symbol}</div>
                  <div style={{ fontSize:".75rem",color:"var(--muted)" }}>{a.quantity} shares @ {formatCurrency(a.price)}</div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontWeight:600,fontFamily:"var(--mono)" }}>{formatCurrency(a.total)}</div>
                  <div style={{ fontSize:".7rem",color:"var(--muted)" }}>{new Date(a.date).toLocaleDateString()}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ── ONLINE BANKING DASHBOARD ──────────────────────────────────────────────────
const DashboardPage = ({ navigate, user, onLogout }) => {
  const [activeDb, setActiveDb] = useState("overview");
  const [showTransfer, setShowTransfer] = useState(false);
  const [visibleAccountNumbers, setVisibleAccountNumbers] = useState({});
  
  const toggleAccountNumber = (accountId) => {
    setVisibleAccountNumbers(prev => ({ ...prev, [accountId]: !prev[accountId] }));
  };
  const { toast, show } = useToast();
  
  // Use real-time banking data
  const {
    data,
    loading,
    error,
    totalBalance,
    recentTransactions,
    unreadNotificationsCount,
    primaryAccount,
    refreshAccounts,
    refreshTransactions,
    transferFunds,
    markNotificationRead
  } = useBankingData();


  // Navigation items
  const navItems = [
    { key:"overview",icon:"home",label:"Overview" },
    { key:"transactions",icon:"repeat",label:"Transactions" },
    { key:"spending",icon:"pie",label:"Spending" },
    { key:"transfer",icon:"send",label:"Transfer" },
    { key:"bills",icon:"file-text",label:"Bill Pay" },
    { key:"loans",icon:"percent",label:"Loans" },
    { key:"investments",icon:"trending-up",label:"Investments" },
    { key:"cards",icon:"card",label:"My Cards" },
    { key:"settings",icon:"settings",label:"Settings" },
  ];

  // Admin navigation removed - users should not see administration items

  // Handle transfer
  const handleTransfer = async (transferData) => {
    const result = await transferFunds(
      transferData.fromAccountId,
      transferData.toAccountId,
      transferData.amount,
      transferData.description
    );
    
    if (result.success) {
      show('Transfer completed successfully!', 'check');
      setShowTransfer(false);
    } else {
      show(result.error, 'alert');
    }
  };

  // Format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  // Get transaction icon
  const getTransactionIcon = (transaction) => {
    const iconMap = {
      'deposit': 'dollar',
      'withdrawal': 'arrowUp',
      'transfer': 'repeat',
      'payment': 'card',
      'fee': 'alertCircle'
    };
    return iconMap[transaction.type] || 'repeat';
  };

  // Show loading state
  if (loading) {
    return (
      <div className="page" style={{ display:"flex",minHeight:"85vh",justifyContent:"center",alignItems:"center" }}>
        <div style={{ textAlign:"center" }}>
          <div style={{ fontSize:"1.2rem",color:"var(--forest)",marginBottom:10 }}>Loading your banking data...</div>
          <div style={{ color:"var(--muted)" }}>Please wait while we connect to your accounts</div>
        </div>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className="page" style={{ display:"flex",minHeight:"85vh",justifyContent:"center",alignItems:"center" }}>
        <div style={{ textAlign:"center" }}>
          <div style={{ fontSize:"1.2rem",color:"var(--red)",marginBottom:10 }}>Unable to load banking data</div>
          <div style={{ color:"var(--muted)",marginBottom:20 }}>{error}</div>
          <button 
            onClick={() => window.location.reload()} 
            className="btn-green"
            style={{ padding:"12px 24px" }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Show empty state if no accounts
  if (data.accounts.length === 0) {
    return (
      <div className="page" style={{ display:"flex",minHeight:"85vh",justifyContent:"center",alignItems:"center" }}>
        <div style={{ textAlign:"center" }}>
          <div style={{ fontSize:"1.2rem",color:"var(--forest)",marginBottom:10 }}>No accounts found</div>
          <div style={{ color:"var(--muted)",marginBottom:24 }}>You don't have any bank accounts yet. Please contact support to open an account.</div>
          <div style={{ display:"flex",gap:12,justifyContent:"center",flexWrap:"wrap" }}>
            <button onClick={() => navigate("contact")} className="btn-green" style={{ padding:"12px 28px" }}>Contact Support</button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="page" style={{ display:"flex",minHeight:"85vh" }}>
      <Toast toast={toast}/>
      {/* Sidebar */}
      <div className="db-sidebar hide-mobile">
        <div style={{ padding:"0 24px 24px",borderBottom:"1px solid rgba(255,255,255,.08)" }}>
          <button onClick={() => navigate("home")} style={{ background:"none",border:"none",cursor:"pointer",display:"flex",alignItems:"center",gap:10,color:"rgba(255,255,255,.8)",fontFamily:"var(--sans)",fontSize:".82rem",marginBottom:20 }}>
            <Icon name="chevR" size={14} color="rgba(255,255,255,.5)" style={{ transform:"rotate(180deg)" }}/> Back to site
          </button>
          <div style={{ display:"flex",alignItems:"center",gap:10 }}>
            <div style={{ width:40,height:40,borderRadius:"50%",background:"linear-gradient(135deg,var(--gold),#A8822A)",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"var(--serif)",fontWeight:700,color:"var(--forest)",fontSize:"1rem" }}>
              {data.user?.firstName?.charAt(0) || 'A'}
            </div>
            <div>
              <div style={{ color:"#fff",fontWeight:600,fontSize:".88rem" }}>
                {data.user ? `${data.user.firstName} ${data.user.lastName}` : 'Loading...'}
              </div>
              <div style={{ color:"rgba(255,255,255,.45)",fontSize:".72rem" }}>
                {data.user?.email || 'user@Santuary.com'}
              </div>
            </div>
          </div>
        </div>
        <nav style={{ padding:"16px 0" }}>
          <div style={{ padding:"0 24px", marginBottom:8 }}>
            <div style={{ fontSize:".7rem",color:"rgba(255,255,255,.4)",textTransform:"uppercase",letterSpacing:"0.5px",fontWeight:600 }}>Banking</div>
          </div>
          {navItems.map(item => (
            <div key={item.key} onClick={() => { setActiveDb(item.key); if(item.key==="transfer") setShowTransfer(true); }} className={`db-nav-item ${activeDb===item.key?"db-nav-active":""}`}>
              <Icon name={item.icon} size={18} color={activeDb===item.key?"var(--gold)":"rgba(255,255,255,.55)"}/>{item.label}
            </div>
          ))}
          {/* Administration section removed from user dashboard */}
        </nav>
        <div style={{ padding:"16px 24px",marginTop:"auto",borderTop:"1px solid rgba(255,255,255,.08)" }}>
          <button onClick={() => navigate("login")} className="db-nav-item" style={{ display:"flex",alignItems:"center",gap:12,color:"rgba(255,255,255,.5)",background:"none",border:"none",cursor:"pointer",width:"100%",padding:"10px 0",fontFamily:"var(--sans)",fontSize:".88rem" }}>
            <Icon name="logout" size={16}/> Sign Out
          </button>
        </div>
      </div>
      {/* Main */}
      <div style={{ flex:1,background:"#f8f9fa",overflowX:"hidden" }}>
        <div style={{ background:"#fff",borderBottom:"1px solid #eee",padding:"18px 32px",display:"flex",justifyContent:"space-between",alignItems:"center" }}>
          <div>
            <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.4rem",fontWeight:600,color:"var(--forest)" }}>
              Good morning, {data.user?.firstName || 'User'} 👋
            </h2>
            <div style={{ fontSize:".82rem",color:"var(--muted)" }}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </div>
          </div>
          <div style={{ display:"flex",gap:12,alignItems:"center" }}>
            <button className="btn-green" onClick={() => { setShowTransfer(true); setActiveDb("transfer"); }} style={{ display:"flex",alignItems:"center",gap:7 }}>
              <Icon name="send" size={16} color="#fff"/> Transfer Money
            </button>
            <div style={{ position:"relative" }}>
              <button 
                style={{ background:"none",border:"1px solid #eee",borderRadius:8,cursor:"pointer",padding:"9px",display:"flex",alignItems:"center" }} 
                onClick={() => show(`${unreadNotificationsCount} new notifications`,"bell")}
              >
                <Icon name="bell" size={18} color="var(--muted)"/>
              </button>
              {unreadNotificationsCount > 0 && (
                <div style={{ position:"absolute",top:-4,right:-4,width:16,height:16,borderRadius:"50%",background:"var(--gold)",color:"var(--forest)",fontSize:".6rem",fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center" }}>
                  {unreadNotificationsCount}
                </div>
              )}
            </div>
            <button 
              onClick={onLogout}
              style={{ 
                background:"none", 
                border:"1px solid #ddd", 
                borderRadius:8, 
                cursor:"pointer", 
                padding:"9px 16px", 
                display:"flex", 
                alignItems:"center", 
                gap:7,
                color:"var(--muted)",
                fontSize:".88rem",
                transition:"all .2s"
              }}
              onMouseEnter={e => {
                e.target.style.background="rgba(239,68,68,.1)";
                e.target.style.borderColor="#ef4444";
                e.target.style.color="#ef4444";
              }}
              onMouseLeave={e => {
                e.target.style.background="none";
                e.target.style.borderColor="#ddd";
                e.target.style.color="var(--muted)";
              }}
            >
              <Icon name="logout" size={16} color="currentColor"/>
              Sign Out
            </button>
          </div>
        </div>
        <div style={{ padding:32 }}>
          {/* Balance cards */}
          <div style={{ display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:20,marginBottom:28 }}>
            {data.accounts.map(account => {
              const isProcessing = account.approvalStatus === 'processing';
              const isRejected = account.approvalStatus === 'rejected';
              const isApproved = account.approvalStatus === 'approved' || !account.approvalStatus;
              
              return (
                <div key={account.id} style={{ 
                  background: isProcessing ? "linear-gradient(135deg,#6b7280,#9ca3af)" : 
                             isRejected ? "linear-gradient(135deg,#dc2626,#ef4444)" :
                             "linear-gradient(135deg,var(--forest),var(--jade))",
                  borderRadius:16,padding:28,color:"#fff",position:"relative",overflow:"hidden",
                  opacity: isProcessing ? 0.9 : 1
                }}>
                  <div style={{ position:"absolute",top:-20,right:-20,width:120,height:120,borderRadius:"50%",background:"rgba(255,255,255,.04)" }}/>
                  
                  {/* Processing/Rejected Badge */}
                  {isProcessing && (
                    <div style={{ position:"absolute",top:12,right:12,background:"rgba(255,255,255,.2)",padding:"4px 12px",borderRadius:12,fontSize:".7rem",fontWeight:600,display:"flex",alignItems:"center",gap:6 }}>
                      <span style={{ width:8,height:8,borderRadius:"50%",background:"#fbbf24",animation:"pulse 1.5s infinite" }}></span>
                      Processing
                    </div>
                  )}
                  {isRejected && (
                    <div style={{ position:"absolute",top:12,right:12,background:"rgba(255,255,255,.2)",padding:"4px 12px",borderRadius:12,fontSize:".7rem",fontWeight:600 }}>
                      Rejected
                    </div>
                  )}
                  
                  <div style={{ fontSize:".78rem",color:"rgba(255,255,255,.6)",marginBottom:4 }}>{account.nickname || account.accountType?.name}</div>
                  <div style={{ fontFamily:"var(--mono)",fontSize:".75rem",color:"rgba(255,255,255,.4)",marginBottom:16,display:"flex",alignItems:"center",gap:8 }}>
                    <span>{visibleAccountNumbers[account.id] ? account.accountNumber : `••••${account.accountNumber?.slice(-4) || '0000'}`}</span>
                    <button 
                      onClick={(e) => { e.stopPropagation(); toggleAccountNumber(account.id); }}
                      style={{ background:"none",border:"none",cursor:"pointer",padding:2,display:"flex",alignItems:"center" }}
                      title={visibleAccountNumbers[account.id] ? "Hide account number" : "Show account number"}
                    >
                      <Icon name={visibleAccountNumbers[account.id] ? "eye-off" : "eye"} size={14} color="rgba(255,255,255,.5)" />
                    </button>
                  </div>
                  
                  {/* Show different content based on approval status */}
                  {isProcessing ? (
                    <>
                      <div style={{ fontFamily:"var(--serif)",fontSize:"1.4rem",fontWeight:600,marginBottom:6,opacity:0.7 }}>
                        Requested: {formatCurrency(account.requestedInitialBalance || 0)}
                      </div>
                      <div style={{ fontSize:".75rem",color:"rgba(255,255,255,.7)" }}>
                        Pending admin approval
                      </div>
                    </>
                  ) : isRejected ? (
                    <>
                      <div style={{ fontFamily:"var(--serif)",fontSize:"1.2rem",fontWeight:600,marginBottom:6 }}>
                        Account Rejected
                      </div>
                      <div style={{ fontSize:".75rem",color:"rgba(255,255,255,.7)" }}>
                        {account.approvalNotes || 'Please contact support for details'}
                      </div>
                    </>
                  ) : (
                    <>
                      <div style={{ fontFamily:"var(--serif)",fontSize:"2rem",fontWeight:700,marginBottom:6 }}>{formatCurrency(account.balance || 0)}</div>
                      <div style={{ fontSize:".75rem",color:"var(--gold)" }}>
                        {account.status === 'active' ? 'Active' : account.status}
                        {account.is_primary && ' • Primary'}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          {/* Quick actions */}
          <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14,marginBottom:28 }}>
            {[["send","Send Money","transfer"],["download","Deposit","transfer"],["repeat","Pay Bills","transfer"]].map(([icon,label,page]) => (
              <button key={label} onClick={() => page==="transfer"?setActiveDb("transfer"):navigate(page)} style={{ background:"#fff",border:"1px solid #eee",borderRadius:12,padding:18,cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:10,transition:"all .2s",fontFamily:"var(--sans)" }}
                onMouseEnter={e=>{e.currentTarget.style.background="var(--ivory)";e.currentTarget.style.borderColor="var(--jade)"}}
                onMouseLeave={e=>{e.currentTarget.style.background="#fff";e.currentTarget.style.borderColor="#eee"}}>
                <div style={{ width:44,height:44,borderRadius:"50%",background:"rgba(30,122,86,.1)",display:"flex",alignItems:"center",justifyContent:"center" }}><Icon name={icon} size={20} color="var(--jade)"/></div>
                <span style={{ fontSize:".8rem",fontWeight:500,color:"var(--charcoal)" }}>{label}</span>
              </button>
            ))}
          </div>
          {/* Transactions */}
          {(activeDb==="overview"||activeDb==="transactions") && (
            <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
              <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20 }}>
                <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.1rem" }}>
                  {activeDb==="overview" ? "Recent Transactions" : "All Transactions"}
                </h3>
                <button style={{ background:"none",border:"1px solid #eee",borderRadius:6,cursor:"pointer",padding:"7px 14px",fontSize:".8rem",fontFamily:"var(--sans)",color:"var(--muted)" }}>
                  Download CSV
                </button>
              </div>
              {recentTransactions.length > 0 ? (
                recentTransactions.map(transaction => (
                  <div key={transaction.id} style={{ display:"flex",alignItems:"flex-start",gap:14,padding:"16px 0",borderBottom:"1px solid #f5f5f5" }}>
                    <div style={{ width:46,height:46,borderRadius:12,background:transaction.amount >= 0 ? "rgba(30,122,86,.1)" : "rgba(229,57,53,.07)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                      <Icon name={getTransactionIcon(transaction)} size={20} color={transaction.amount >= 0 ? "var(--jade)" : "#e53935"}/>
                    </div>
                    <div style={{ flex:1,minWidth:0 }}>
                      <div style={{ display:"flex",alignItems:"center",gap:8,marginBottom:4 }}>
                        <span style={{ fontWeight:600,fontSize:".92rem",color:"var(--charcoal)" }}>
                          {transaction.description || (transaction.type.charAt(0).toUpperCase() + transaction.type.slice(1))}
                        </span>
                        <span style={{ 
                          padding:"2px 8px",
                          borderRadius:10,
                          fontSize:".65rem",
                          fontWeight:600,
                          textTransform:"uppercase",
                          background: transaction.status === 'completed' ? "rgba(30,122,86,.1)" : transaction.status === 'pending' ? "rgba(201,168,76,.15)" : "rgba(229,57,53,.1)",
                          color: transaction.status === 'completed' ? "var(--jade)" : transaction.status === 'pending' ? "#b8860b" : "#e53935"
                        }}>
                          {transaction.status || 'completed'}
                        </span>
                      </div>
                      <div style={{ fontSize:".78rem",color:"var(--muted)",marginBottom:4 }}>
                        <span style={{ textTransform:"capitalize" }}>{transaction.category || transaction.type}</span>
                        <span style={{ margin:"0 6px" }}>•</span>
                        <span>{new Date(transaction.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                        <span style={{ margin:"0 6px" }}>•</span>
                        <span>{new Date(transaction.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>
                      </div>
                      <div style={{ display:"flex",flexWrap:"wrap",gap:12,fontSize:".72rem",color:"var(--muted)" }}>
                        {transaction.from_account_number && (
                          <span>From: <span style={{ fontFamily:"var(--mono)",color:"var(--charcoal)" }}>••{transaction.from_account_number?.slice(-4)}</span></span>
                        )}
                        {transaction.to_account_number && (
                          <span>To: <span style={{ fontFamily:"var(--mono)",color:"var(--charcoal)" }}>••{transaction.to_account_number?.slice(-4)}</span></span>
                        )}
                        {transaction.reference_number && (
                          <span>Ref: <span style={{ fontFamily:"var(--mono)",color:"var(--charcoal)" }}>{transaction.reference_number}</span></span>
                        )}
                      </div>
                    </div>
                    <div style={{ textAlign:"right",flexShrink:0 }}>
                      <div style={{ fontFamily:"var(--mono)",fontWeight:700,color:transaction.amount >= 0 ? "var(--jade)" : "#e53935",fontSize:".95rem",marginBottom:2 }}>
                        {transaction.amount >= 0 ? '+' : ''}{formatCurrency(Math.abs(transaction.amount))}
                      </div>
                      <div style={{ fontSize:".68rem",color:"var(--muted)" }}>
                        {transaction.currency || 'USD'}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ textAlign:"center",padding:"40px 0",color:"var(--muted)" }}>
                  <div style={{ fontSize:"1rem",marginBottom:8 }}>No transactions found</div>
                  <div style={{ fontSize:".85rem" }}>Your transaction history will appear here once you have activity</div>
                </div>
              )}
            </div>
          )}
          {/* Spending Section */}
          {activeDb==="spending" && (
            <DashboardSpendingSection accounts={data.accounts} formatCurrency={formatCurrency} />
          )}
          {/* Transfer Section */}
          {activeDb==="transfer" && (
            <DashboardTransferSection 
              accounts={data.accounts} 
              formatCurrency={formatCurrency} 
              onTransferComplete={() => { refreshAccounts(); refreshTransactions(); }}
              show={show}
            />
          )}
          {/* Cards Section */}
          {activeDb==="cards" && (
            <DashboardCardsSection 
              accounts={data.accounts}
              formatCurrency={formatCurrency}
              show={show}
            />
          )}
          {/* Settings Section */}
          {activeDb==="settings" && (
            <DashboardSettingsSection show={show} />
          )}
          {/* Bills Section */}
          {activeDb==="bills" && (
            <DashboardBillsSection 
              accounts={data.accounts}
              formatCurrency={formatCurrency}
              show={show}
            />
          )}
          {/* Loans Section */}
          {activeDb==="loans" && (
            <DashboardLoansSection 
              accounts={data.accounts}
              formatCurrency={formatCurrency}
              show={show}
            />
          )}
          {/* Investments Section */}
          {activeDb==="investments" && (
            <DashboardInvestmentsSection 
              formatCurrency={formatCurrency}
              show={show}
            />
          )}
          {/* Admin Sections */}
          {activeDb==="accountApprovals" && <AdminAccountApprovalsSection show={show} />}
          {activeDb==="disputes" && <AdminDisputesSection />}
          {activeDb==="documents" && <AdminDocumentsSection />}
          {activeDb==="externalAccounts" && <AdminExternalAccountsSection />}
          {activeDb==="interestRates" && <AdminInterestRatesSection />}
          {activeDb==="messages" && <AdminMessagesSection />}
          {activeDb==="offers" && <AdminOffersSection />}
          {activeDb==="productPages" && <AdminProductPagesSection />}
          {activeDb==="refreshTokens" && <AdminRefreshTokensSection />}
          {activeDb==="scheduledPayments" && <AdminScheduledPaymentsSection />}
          {activeDb==="sessions" && <AdminSessionsSection />}
          {activeDb==="siteConfig" && <AdminSiteConfigSection />}
          {activeDb==="statements" && <AdminStatementsSection />}
        </div>
      </div>
    </div>
  );
};

// ── ADMIN SECTION COMPONENTS ─────────────────────────────────────────────────────

// Admin Account Approvals Section
const AdminAccountApprovalsSection = ({ show }) => {
  const [accounts, setAccounts] = useState([]);
  const [summary, setSummary] = useState({ processing: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('processing');
  const [search, setSearch] = useState('');
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [actionNotes, setActionNotes] = useState('');
  const [processing, setProcessing] = useState(false);

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      const result = await apiService.getAccountRequests({ status: filter, search });
      setAccounts(result.data?.accounts || []);
      setSummary(result.data?.summary || { processing: 0, approved: 0, rejected: 0 });
    } catch (err) {
      console.error('Error fetching account requests:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAccounts(); }, [filter]);

  const handleApprove = async (account) => {
    if (!window.confirm(`Approve account "${account.nickname}" with initial balance $${account.requestedInitialBalance?.toFixed(2)}?`)) return;
    setProcessing(true);
    try {
      await apiService.approveAccountRequest(account.id, actionNotes);
      show('Account approved successfully!', 'check');
      setSelectedAccount(null);
      setActionNotes('');
      fetchAccounts();
    } catch (err) {
      show(err.message || 'Failed to approve account', 'alert');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async (account) => {
    if (!actionNotes.trim()) {
      show('Please provide a rejection reason', 'alert');
      return;
    }
    setProcessing(true);
    try {
      await apiService.rejectAccountRequest(account.id, actionNotes);
      show('Account rejected', 'check');
      setSelectedAccount(null);
      setActionNotes('');
      fetchAccounts();
    } catch (err) {
      show(err.message || 'Failed to reject account', 'alert');
    } finally {
      setProcessing(false);
    }
  };

  const formatCurrency = (amount) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount || 0);

  return (
    <div style={{ display:"flex",flexDirection:"column",gap:20 }}>
      {/* Summary Cards */}
      <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16 }}>
        <div onClick={() => setFilter('processing')} style={{ background:filter==='processing'?"linear-gradient(135deg,#f59e0b,#fbbf24)":"#fff",borderRadius:16,padding:20,cursor:"pointer",border:filter==='processing'?"none":"1px solid #eee",color:filter==='processing'?"#fff":"var(--charcoal)" }}>
          <div style={{ fontSize:".8rem",opacity:.7 }}>Pending Review</div>
          <div style={{ fontSize:"2rem",fontWeight:700,fontFamily:"var(--serif)" }}>{summary.processing}</div>
        </div>
        <div onClick={() => setFilter('approved')} style={{ background:filter==='approved'?"linear-gradient(135deg,var(--forest),var(--jade))":"#fff",borderRadius:16,padding:20,cursor:"pointer",border:filter==='approved'?"none":"1px solid #eee",color:filter==='approved'?"#fff":"var(--charcoal)" }}>
          <div style={{ fontSize:".8rem",opacity:.7 }}>Approved</div>
          <div style={{ fontSize:"2rem",fontWeight:700,fontFamily:"var(--serif)" }}>{summary.approved}</div>
        </div>
        <div onClick={() => setFilter('rejected')} style={{ background:filter==='rejected'?"linear-gradient(135deg,#dc2626,#ef4444)":"#fff",borderRadius:16,padding:20,cursor:"pointer",border:filter==='rejected'?"none":"1px solid #eee",color:filter==='rejected'?"#fff":"var(--charcoal)" }}>
          <div style={{ fontSize:".8rem",opacity:.7 }}>Rejected</div>
          <div style={{ fontSize:"2rem",fontWeight:700,fontFamily:"var(--serif)" }}>{summary.rejected}</div>
        </div>
      </div>

      {/* Search */}
      <div style={{ background:"#fff",borderRadius:12,padding:16,border:"1px solid #eee",display:"flex",gap:12,alignItems:"center" }}>
        <Icon name="search" size={18} color="var(--muted)" />
        <input 
          value={search} 
          onChange={e => setSearch(e.target.value)} 
          onKeyDown={e => e.key === 'Enter' && fetchAccounts()}
          placeholder="Search by user email, name, or account..." 
          style={{ flex:1,border:"none",outline:"none",fontSize:".9rem" }} 
        />
        <button onClick={fetchAccounts} className="btn-green" style={{ padding:"8px 16px" }}>Search</button>
      </div>

      {/* Accounts Table */}
      <div style={{ background:"#fff",borderRadius:16,padding:24,border:"1px solid #eee" }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.15rem",marginBottom:20 }}>
          {filter === 'processing' ? 'Pending Account Requests' : filter === 'approved' ? 'Approved Accounts' : 'Rejected Accounts'}
        </h3>

        {loading ? (
          <div style={{ textAlign:"center",padding:"40px 0",color:"var(--muted)" }}>Loading...</div>
        ) : accounts.length > 0 ? (
          <div style={{ overflowX:"auto" }}>
            <table style={{ width:"100%",borderCollapse:"collapse",fontSize:".88rem" }}>
              <thead>
                <tr style={{ borderBottom:"2px solid #eee" }}>
                  <th style={{ textAlign:"left",padding:"10px 8px",color:"var(--muted)",fontWeight:600,fontSize:".75rem",textTransform:"uppercase" }}>User</th>
                  <th style={{ textAlign:"left",padding:"10px 8px",color:"var(--muted)",fontWeight:600,fontSize:".75rem",textTransform:"uppercase" }}>Account</th>
                  <th style={{ textAlign:"right",padding:"10px 8px",color:"var(--muted)",fontWeight:600,fontSize:".75rem",textTransform:"uppercase" }}>Requested Balance</th>
                  <th style={{ textAlign:"left",padding:"10px 8px",color:"var(--muted)",fontWeight:600,fontSize:".75rem",textTransform:"uppercase" }}>Status</th>
                  <th style={{ textAlign:"left",padding:"10px 8px",color:"var(--muted)",fontWeight:600,fontSize:".75rem",textTransform:"uppercase" }}>Date</th>
                  <th style={{ textAlign:"center",padding:"10px 8px",color:"var(--muted)",fontWeight:600,fontSize:".75rem",textTransform:"uppercase" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map(acc => (
                  <tr key={acc.id} style={{ borderBottom:"1px solid #f5f5f5" }}>
                    <td style={{ padding:"12px 8px" }}>
                      <div style={{ fontWeight:600,color:"var(--charcoal)" }}>{acc.user?.fullName}</div>
                      <div style={{ fontSize:".75rem",color:"var(--muted)" }}>{acc.user?.email}</div>
                    </td>
                    <td style={{ padding:"12px 8px" }}>
                      <div style={{ fontWeight:500 }}>{acc.nickname}</div>
                      <div style={{ fontSize:".75rem",color:"var(--muted)" }}>{acc.accountType?.name} • {acc.accountNumber}</div>
                    </td>
                    <td style={{ textAlign:"right",padding:"12px 8px",fontFamily:"var(--mono)",fontWeight:600 }}>
                      {formatCurrency(acc.requestedInitialBalance)}
                    </td>
                    <td style={{ padding:"12px 8px" }}>
                      <span style={{ 
                        padding:"4px 10px",borderRadius:12,fontSize:".72rem",fontWeight:600,textTransform:"uppercase",
                        background: acc.approvalStatus === 'processing' ? "rgba(245,158,11,.1)" : acc.approvalStatus === 'approved' ? "rgba(30,122,86,.1)" : "rgba(220,38,38,.1)",
                        color: acc.approvalStatus === 'processing' ? "#d97706" : acc.approvalStatus === 'approved' ? "var(--jade)" : "#dc2626"
                      }}>
                        {acc.approvalStatus}
                      </span>
                    </td>
                    <td style={{ padding:"12px 8px",fontSize:".8rem",color:"var(--muted)" }}>
                      {new Date(acc.createdAt).toLocaleDateString()}
                    </td>
                    <td style={{ padding:"12px 8px",textAlign:"center" }}>
                      {acc.approvalStatus === 'processing' ? (
                        <div style={{ display:"flex",gap:6,justifyContent:"center" }}>
                          <button onClick={() => handleApprove(acc)} style={{ padding:"6px 12px",background:"var(--jade)",color:"#fff",border:"none",borderRadius:6,cursor:"pointer",fontSize:".78rem",fontWeight:500 }}>Approve</button>
                          <button onClick={() => setSelectedAccount(acc)} style={{ padding:"6px 12px",background:"#dc2626",color:"#fff",border:"none",borderRadius:6,cursor:"pointer",fontSize:".78rem",fontWeight:500 }}>Reject</button>
                        </div>
                      ) : (
                        <span style={{ fontSize:".75rem",color:"var(--muted)" }}>
                          {acc.approvedBy ? `By ${acc.approvedBy.fullName}` : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ textAlign:"center",padding:"40px 0",color:"var(--muted)" }}>
            No {filter} account requests found
          </div>
        )}
      </div>

      {/* Reject Modal */}
      {selectedAccount && (
        <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,.45)",zIndex:2000,display:"flex",alignItems:"center",justifyContent:"center" }} onClick={() => setSelectedAccount(null)}>
          <div style={{ background:"#fff",borderRadius:16,padding:28,width:"100%",maxWidth:450,boxShadow:"0 20px 60px rgba(0,0,0,.2)" }} onClick={e => e.stopPropagation()}>
            <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.2rem",color:"#dc2626",marginBottom:16 }}>Reject Account Request</h3>
            <div style={{ marginBottom:16,padding:16,background:"#fef2f2",borderRadius:8,border:"1px solid #fecaca" }}>
              <div style={{ fontWeight:600 }}>{selectedAccount.nickname}</div>
              <div style={{ fontSize:".85rem",color:"var(--muted)" }}>
                {selectedAccount.user?.fullName} • {formatCurrency(selectedAccount.requestedInitialBalance)}
              </div>
            </div>
            <div style={{ marginBottom:16 }}>
              <label style={{ fontSize:".82rem",fontWeight:600,display:"block",marginBottom:6 }}>Rejection Reason *</label>
              <textarea 
                value={actionNotes} 
                onChange={e => setActionNotes(e.target.value)} 
                placeholder="Provide a reason for rejection..."
                rows={3}
                style={{ width:"100%",padding:"10px 12px",border:"1px solid #ddd",borderRadius:8,resize:"vertical",boxSizing:"border-box" }}
              />
            </div>
            <div style={{ display:"flex",gap:10 }}>
              <button onClick={() => { setSelectedAccount(null); setActionNotes(''); }} style={{ flex:1,padding:"10px",border:"1px solid #ddd",borderRadius:8,background:"none",cursor:"pointer" }}>Cancel</button>
              <button onClick={() => handleReject(selectedAccount)} disabled={processing} style={{ flex:1,padding:"10px",background:"#dc2626",color:"#fff",border:"none",borderRadius:8,cursor:"pointer",fontWeight:500 }}>
                {processing ? 'Rejecting...' : 'Reject Account'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const AdminDisputesSection = () => {
  const disputes = [
    { id: "DS001", customer: "John Smith", transaction: "TXN-2026-001", amount: "$450.00", status: "Under Review", date: "2026-12-10", priority: "High" },
    { id: "DS002", customer: "Sarah Johnson", transaction: "TXN-2026-002", amount: "$1,200.00", status: "Pending", date: "2026-12-09", priority: "Medium" },
    { id: "DS003", customer: "Mike Davis", transaction: "TXN-2026-003", amount: "$75.50", status: "Resolved", date: "2026-12-08", priority: "Low" },
  ];
  return (
    <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24 }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem" }}>Transaction Disputes</h3>
        <button className="btn-green" style={{ display:"flex",alignItems:"center",gap:7 }}><Icon name="plus" size={16} color="#fff"/> New Dispute</button>
      </div>
      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%",borderCollapse:"collapse" }}>
          <thead>
            <tr style={{ borderBottom:"2px solid #f0f0f0" }}>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Dispute ID</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Customer</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Transaction</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Amount</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Status</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Priority</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Date</th>
            </tr>
          </thead>
          <tbody>
            {disputes.map(dispute => (
              <tr key={dispute.id} style={{ borderBottom:"1px solid #f5f5f5" }}>
                <td style={{ padding:"12px",fontFamily:"var(--mono)",fontSize:".85rem" }}>{dispute.id}</td>
                <td style={{ padding:"12px" }}>{dispute.customer}</td>
                <td style={{ padding:"12px",fontFamily:"var(--mono)",fontSize:".85rem" }}>{dispute.transaction}</td>
                <td style={{ padding:"12px",fontWeight:600 }}>{dispute.amount}</td>
                <td style={{ padding:"12px" }}>
                  <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".75rem",fontWeight:500,
                    background: dispute.status === "Resolved" ? "rgba(34,197,94,.1)" : dispute.status === "Under Review" ? "rgba(251,146,60,.1)" : "rgba(156,163,175,.1)",
                    color: dispute.status === "Resolved" ? "var(--jade)" : dispute.status === "Under Review" ? "#FB923C" : "var(--muted)" }}>
                    {dispute.status}
                  </span>
                </td>
                <td style={{ padding:"12px" }}>
                  <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".75rem",fontWeight:500,
                    background: dispute.priority === "High" ? "rgba(239,68,68,.1)" : dispute.priority === "Medium" ? "rgba(251,146,60,.1)" : "rgba(34,197,94,.1)",
                    color: dispute.priority === "High" ? "#EF4444" : dispute.priority === "Medium" ? "#FB923C" : "var(--jade)" }}>
                    {dispute.priority}
                  </span>
                </td>
                <td style={{ padding:"12px",color:"var(--muted)" }}>{dispute.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const AdminDocumentsSection = () => {
  const documents = [
    { id: "DOC001", name: "KYC Policy Update.pdf", type: "Policy", size: "2.4 MB", uploaded: "2026-12-10", status: "Active" },
    { id: "DOC002", name: "Terms of Service v2.pdf", type: "Legal", size: "1.8 MB", uploaded: "2026-12-09", status: "Draft" },
    { id: "DOC003", name: "User Guide.pdf", type: "Documentation", size: "5.2 MB", uploaded: "2026-12-08", status: "Active" },
  ];
  return (
    <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24 }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem" }}>Document Management</h3>
        <button className="btn-green" style={{ display:"flex",alignItems:"center",gap:7 }}><Icon name="upload" size={16} color="#fff"/> Upload Document</button>
      </div>
      <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:16 }}>
        {documents.map(doc => (
          <div key={doc.id} style={{ border:"1px solid #eee",borderRadius:12,padding:16 }}>
            <div style={{ display:"flex",alignItems:"center",gap:12,marginBottom:12 }}>
              <div style={{ width:40,height:40,borderRadius:8,background:"rgba(30,122,86,.1)",display:"flex",alignItems:"center",justifyContent:"center" }}>
                <Icon name="fileText" size={20} color="var(--jade)"/>
              </div>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:600,fontSize:".9rem",color:"var(--charcoal)" }}>{doc.name}</div>
                <div style={{ fontSize:".75rem",color:"var(--muted)" }}>{doc.type} • {doc.size}</div>
              </div>
            </div>
            <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center" }}>
              <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".7rem",fontWeight:500,
                background: doc.status === "Active" ? "rgba(34,197,94,.1)" : "rgba(156,163,175,.1)",
                color: doc.status === "Active" ? "var(--jade)" : "var(--muted)" }}>
                {doc.status}
              </span>
              <div style={{ fontSize:".7rem",color:"var(--muted)" }}>{doc.uploaded}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AdminExternalAccountsSection = () => {
  const externalAccounts = [
    { id: "EXT001", customer: "John Smith", bankName: "Chase Bank", accountType: "Checking", accountNumber: "****1234", status: "Connected", lastSync: "2026-12-10 14:30" },
    { id: "EXT002", customer: "Sarah Johnson", bankName: "Bank of America", accountType: "Savings", accountNumber: "****5678", status: "Connected", lastSync: "2026-12-10 13:15" },
    { id: "EXT003", customer: "Mike Davis", bankName: "Wells Fargo", accountType: "Checking", accountNumber: "****9012", status: "Error", lastSync: "2026-12-09 16:45" },
  ];
  return (
    <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24 }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem" }}>External Accounts</h3>
        <button className="btn-green" style={{ display:"flex",alignItems:"center",gap:7 }}><Icon name="refresh" size={16} color="#fff"/> Sync All</button>
      </div>
      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%",borderCollapse:"collapse" }}>
          <thead>
            <tr style={{ borderBottom:"2px solid #f0f0f0" }}>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Customer</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Bank</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Type</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Account</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Status</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Last Sync</th>
            </tr>
          </thead>
          <tbody>
            {externalAccounts.map(account => (
              <tr key={account.id} style={{ borderBottom:"1px solid #f5f5f5" }}>
                <td style={{ padding:"12px" }}>{account.customer}</td>
                <td style={{ padding:"12px" }}>{account.bankName}</td>
                <td style={{ padding:"12px" }}>{account.accountType}</td>
                <td style={{ padding:"12px",fontFamily:"var(--mono)",fontSize:".85rem" }}>{account.accountNumber}</td>
                <td style={{ padding:"12px" }}>
                  <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".75rem",fontWeight:500,
                    background: account.status === "Connected" ? "rgba(34,197,94,.1)" : "rgba(239,68,68,.1)",
                    color: account.status === "Connected" ? "var(--jade)" : "#EF4444" }}>
                    {account.status}
                  </span>
                </td>
                <td style={{ padding:"12px",color:"var(--muted)" }}>{account.lastSync}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const AdminInterestRatesSection = () => {
  const interestRates = [
    { product: "Savings Account", rate: "4.50%", apy: "4.59", effectiveDate: "2026-12-01", status: "Active" },
    { product: "Checking Account", rate: "0.10%", apy: "0.10", effectiveDate: "2026-12-01", status: "Active" },
    { product: "Money Market", rate: "3.75%", apy: "3.82", effectiveDate: "2026-12-01", status: "Active" },
    { product: "CD 12-Month", rate: "5.00%", apy: "5.12", effectiveDate: "2026-12-01", status: "Active" },
  ];
  return (
    <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24 }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem" }}>Interest Rates Management</h3>
        <button className="btn-green" style={{ display:"flex",alignItems:"center",gap:7 }}><Icon name="plus" size={16} color="#fff"/> Update Rates</button>
      </div>
      <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:16 }}>
        {interestRates.map((rate, index) => (
          <div key={index} style={{ border:"1px solid #eee",borderRadius:12,padding:20 }}>
            <div style={{ display:"flex",justifyContent:"space-between",alignItems:"start",marginBottom:16 }}>
              <h4 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.1rem" }}>{rate.product}</h4>
              <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".7rem",fontWeight:500,background:"rgba(34,197,94,.1)",color:"var(--jade)" }}>
                {rate.status}
              </span>
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:16 }}>
              <div>
                <div style={{ fontSize:".75rem",color:"var(--muted)",marginBottom:4 }}>Interest Rate</div>
                <div style={{ fontSize:"1.5rem",fontWeight:700,color:"var(--forest)" }}>{rate.rate}</div>
              </div>
              <div>
                <div style={{ fontSize:".75rem",color:"var(--muted)",marginBottom:4 }}>APY</div>
                <div style={{ fontSize:"1.5rem",fontWeight:700,color:"var(--gold)" }}>{rate.apy}%</div>
              </div>
            </div>
            <div style={{ fontSize:".75rem",color:"var(--muted)" }}>Effective: {rate.effectiveDate}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AdminMessagesSection = () => {
  const messages = [
    { id: "MSG001", subject: "System Maintenance Notice", type: "System", status: "Scheduled", sentDate: "2026-12-10", recipients: "All Users" },
    { id: "MSG002", subject: "New Features Released", type: "Marketing", status: "Sent", sentDate: "2026-12-09", recipients: "Active Users" },
    { id: "MSG003", subject: "Security Update Required", type: "Security", status: "Draft", sentDate: "-", recipients: "Premium Users" },
  ];
  return (
    <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24 }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem" }}>Message Center</h3>
        <button className="btn-green" style={{ display:"flex",alignItems:"center",gap:7 }}><Icon name="send" size={16} color="#fff"/> New Message</button>
      </div>
      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%",borderCollapse:"collapse" }}>
          <thead>
            <tr style={{ borderBottom:"2px solid #f0f0f0" }}>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Subject</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Type</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Status</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Recipients</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Sent Date</th>
            </tr>
          </thead>
          <tbody>
            {messages.map(message => (
              <tr key={message.id} style={{ borderBottom:"1px solid #f5f5f5" }}>
                <td style={{ padding:"12px",fontWeight:500 }}>{message.subject}</td>
                <td style={{ padding:"12px" }}>
                  <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".75rem",fontWeight:500,
                    background: message.type === "Security" ? "rgba(239,68,68,.1)" : message.type === "Marketing" ? "rgba(251,146,60,.1)" : "rgba(59,130,246,.1)",
                    color: message.type === "Security" ? "#EF4444" : message.type === "Marketing" ? "#FB923C" : "#3B82F6" }}>
                    {message.type}
                  </span>
                </td>
                <td style={{ padding:"12px" }}>
                  <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".75rem",fontWeight:500,
                    background: message.status === "Sent" ? "rgba(34,197,94,.1)" : message.status === "Scheduled" ? "rgba(251,146,60,.1)" : "rgba(156,163,175,.1)",
                    color: message.status === "Sent" ? "var(--jade)" : message.status === "Scheduled" ? "#FB923C" : "var(--muted)" }}>
                    {message.status}
                  </span>
                </td>
                <td style={{ padding:"12px" }}>{message.recipients}</td>
                <td style={{ padding:"12px",color:"var(--muted)" }}>{message.sentDate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const AdminOffersSection = () => {
  const offers = [
    { id: "OFFER001", name: "Welcome Bonus", type: "Sign-up", value: "$100", status: "Active", startDate: "2026-12-01", endDate: "2026-12-31" },
    { id: "OFFER002", name: "Referral Program", type: "Referral", value: "$50", status: "Active", startDate: "2026-11-15", endDate: "2025-01-31" },
    { id: "OFFER003", name: "Holiday Special", type: "Promotional", value: "2% Cashback", status: "Scheduled", startDate: "2026-12-15", endDate: "2026-12-25" },
  ];
  return (
    <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24 }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem" }}>Offers & Promotions</h3>
        <button className="btn-green" style={{ display:"flex",alignItems:"center",gap:7 }}><Icon name="tag" size={16} color="#fff"/> Create Offer</button>
      </div>
      <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:16 }}>
        {offers.map(offer => (
          <div key={offer.id} style={{ border:"1px solid #eee",borderRadius:12,padding:20,position:"relative",overflow:"hidden" }}>
            <div style={{ position:"absolute",top:0,right:0,background:"var(--gold)",color:"var(--forest)",padding:"4px 12px",fontSize:".7rem",fontWeight:600,borderBottomLeftRadius:8 }}>
              {offer.value}
            </div>
            <h4 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.1rem",marginBottom:8,paddingRight:60 }}>{offer.name}</h4>
            <div style={{ display:"flex",gap:8,marginBottom:12 }}>
              <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".7rem",fontWeight:500,background:"rgba(30,122,86,.1)",color:"var(--jade)" }}>
                {offer.type}
              </span>
              <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".7rem",fontWeight:500,
                background: offer.status === "Active" ? "rgba(34,197,94,.1)" : "rgba(251,146,60,.1)",
                color: offer.status === "Active" ? "var(--jade)" : "#FB923C" }}>
                {offer.status}
              </span>
            </div>
            <div style={{ fontSize:".8rem",color:"var(--muted)" }}>
              <div>Valid: {offer.startDate} - {offer.endDate}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AdminProductPagesSection = () => {
  const products = [
    { id: "PROD001", name: "Premium Checking", category: "Accounts", status: "Active", views: 15420, conversions: 892 },
    { id: "PROD002", name: "High-Yield Savings", category: "Accounts", status: "Active", views: 23150, conversions: 1245 },
    { id: "PROD003", name: "Business Loan", category: "Loans", status: "Draft", views: 8750, conversions: 234 },
  ];
  return (
    <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24 }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem" }}>Product Pages</h3>
        <button className="btn-green" style={{ display:"flex",alignItems:"center",gap:7 }}><Icon name="plus" size={16} color="#fff"/> New Product</button>
      </div>
      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%",borderCollapse:"collapse" }}>
          <thead>
            <tr style={{ borderBottom:"2px solid #f0f0f0" }}>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Product</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Category</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Status</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Views</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Conversions</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Conversion Rate</th>
            </tr>
          </thead>
          <tbody>
            {products.map(product => {
              const rate = ((product.conversions / product.views) * 100).toFixed(2);
              return (
                <tr key={product.id} style={{ borderBottom:"1px solid #f5f5f5" }}>
                  <td style={{ padding:"12px",fontWeight:500 }}>{product.name}</td>
                  <td style={{ padding:"12px" }}>{product.category}</td>
                  <td style={{ padding:"12px" }}>
                    <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".75rem",fontWeight:500,
                      background: product.status === "Active" ? "rgba(34,197,94,.1)" : "rgba(156,163,175,.1)",
                      color: product.status === "Active" ? "var(--jade)" : "var(--muted)" }}>
                      {product.status}
                    </span>
                  </td>
                  <td style={{ padding:"12px" }}>{product.views.toLocaleString()}</td>
                  <td style={{ padding:"12px" }}>{product.conversions.toLocaleString()}</td>
                  <td style={{ padding:"12px",fontWeight:600,color:"var(--gold)" }}>{rate}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const AdminRefreshTokensSection = () => {
  const tokens = [
    { id: "RT001", user: "John Smith", device: "Chrome on Windows", created: "2026-12-10 09:30", expires: "2026-12-17 09:30", status: "Active" },
    { id: "RT002", user: "Sarah Johnson", device: "Safari on iPhone", created: "2026-12-09 14:15", expires: "2026-12-16 14:15", status: "Active" },
    { id: "RT003", user: "Mike Davis", device: "Firefox on Mac", created: "2026-12-08 11:00", expires: "2026-12-15 11:00", status: "Expired" },
  ];
  return (
    <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24 }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem" }}>Refresh Tokens</h3>
        <button className="btn-green" style={{ display:"flex",alignItems:"center",gap:7 }}><Icon name="refresh" size={16} color="#fff"/> Revoke Expired</button>
      </div>
      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%",borderCollapse:"collapse" }}>
          <thead>
            <tr style={{ borderBottom:"2px solid #f0f0f0" }}>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Token ID</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>User</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Device</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Created</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Expires</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {tokens.map(token => (
              <tr key={token.id} style={{ borderBottom:"1px solid #f5f5f5" }}>
                <td style={{ padding:"12px",fontFamily:"var(--mono)",fontSize:".85rem" }}>{token.id}</td>
                <td style={{ padding:"12px" }}>{token.user}</td>
                <td style={{ padding:"12px" }}>{token.device}</td>
                <td style={{ padding:"12px",color:"var(--muted)" }}>{token.created}</td>
                <td style={{ padding:"12px",color:"var(--muted)" }}>{token.expires}</td>
                <td style={{ padding:"12px" }}>
                  <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".75rem",fontWeight:500,
                    background: token.status === "Active" ? "rgba(34,197,94,.1)" : "rgba(156,163,175,.1)",
                    color: token.status === "Active" ? "var(--jade)" : "var(--muted)" }}>
                    {token.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const AdminScheduledPaymentsSection = () => {
  const payments = [
    { id: "SCH001", user: "John Smith", payee: "Electric Company", amount: "$125.50", frequency: "Monthly", nextDate: "2026-12-15", status: "Active" },
    { id: "SCH002", user: "Sarah Johnson", payee: "Internet Provider", amount: "$85.00", frequency: "Monthly", nextDate: "2026-12-20", status: "Active" },
    { id: "SCH003", user: "Mike Davis", payee: "Insurance Co.", amount: "$250.00", frequency: "Quarterly", nextDate: "2025-01-01", status: "Paused" },
  ];
  return (
    <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24 }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem" }}>Scheduled Payments</h3>
        <button className="btn-green" style={{ display:"flex",alignItems:"center",gap:7 }}><Icon name="calendar" size={16} color="#fff"/> Schedule Payment</button>
      </div>
      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%",borderCollapse:"collapse" }}>
          <thead>
            <tr style={{ borderBottom:"2px solid #f0f0f0" }}>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>User</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Payee</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Amount</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Frequency</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Next Date</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {payments.map(payment => (
              <tr key={payment.id} style={{ borderBottom:"1px solid #f5f5f5" }}>
                <td style={{ padding:"12px" }}>{payment.user}</td>
                <td style={{ padding:"12px" }}>{payment.payee}</td>
                <td style={{ padding:"12px",fontWeight:600 }}>{payment.amount}</td>
                <td style={{ padding:"12px" }}>{payment.frequency}</td>
                <td style={{ padding:"12px",color:"var(--muted)" }}>{payment.nextDate}</td>
                <td style={{ padding:"12px" }}>
                  <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".75rem",fontWeight:500,
                    background: payment.status === "Active" ? "rgba(34,197,94,.1)" : "rgba(156,163,175,.1)",
                    color: payment.status === "Active" ? "var(--jade)" : "var(--muted)" }}>
                    {payment.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const AdminSessionsSection = () => {
  const sessions = [
    { id: "SES001", user: "John Smith", ip: "192.168.1.100", device: "Chrome on Windows", loginTime: "2026-12-10 09:30", lastActivity: "2026-12-10 14:25", status: "Active" },
    { id: "SES002", user: "Sarah Johnson", ip: "192.168.1.101", device: "Safari on iPhone", loginTime: "2026-12-09 14:15", lastActivity: "2026-12-10 13:45", status: "Active" },
    { id: "SES003", user: "Mike Davis", ip: "192.168.1.102", device: "Firefox on Mac", loginTime: "2026-12-08 11:00", lastActivity: "2026-12-09 16:30", status: "Inactive" },
  ];
  return (
    <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24 }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem" }}>Active Sessions</h3>
        <button className="btn-green" style={{ display:"flex",alignItems:"center",gap:7 }}><Icon name="refresh" size={16} color="#fff"/> Refresh</button>
      </div>
      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%",borderCollapse:"collapse" }}>
          <thead>
            <tr style={{ borderBottom:"2px solid #f0f0f0" }}>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>User</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>IP Address</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Device</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Login Time</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Last Activity</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map(session => (
              <tr key={session.id} style={{ borderBottom:"1px solid #f5f5f5" }}>
                <td style={{ padding:"12px" }}>{session.user}</td>
                <td style={{ padding:"12px",fontFamily:"var(--mono)",fontSize:".85rem" }}>{session.ip}</td>
                <td style={{ padding:"12px" }}>{session.device}</td>
                <td style={{ padding:"12px",color:"var(--muted)" }}>{session.loginTime}</td>
                <td style={{ padding:"12px",color:"var(--muted)" }}>{session.lastActivity}</td>
                <td style={{ padding:"12px" }}>
                  <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".75rem",fontWeight:500,
                    background: session.status === "Active" ? "rgba(34,197,94,.1)" : "rgba(156,163,175,.1)",
                    color: session.status === "Active" ? "var(--jade)" : "var(--muted)" }}>
                    {session.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const AdminSiteConfigSection = () => {
  return (
    <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24 }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem" }}>Site Configuration</h3>
        <button className="btn-green" style={{ display:"flex",alignItems:"center",gap:7 }}><Icon name="save" size={16} color="#fff"/> Save Changes</button>
      </div>
      <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(400px,1fr))",gap:24 }}>
        <div>
          <h4 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",marginBottom:16 }}>General Settings</h4>
          <div style={{ display:"flex",flexDirection:"column",gap:12 }}>
            <div>
              <label style={{ display:"block",fontSize:".85rem",color:"var(--muted)",marginBottom:4 }}>Site Name</label>
              <input type="text" defaultValue="Santuary" style={{ width:"100%",padding:"8px 12px",border:"1px solid #ddd",borderRadius:6,fontSize:".9rem" }} />
            </div>
            <div>
              <label style={{ display:"block",fontSize:".85rem",color:"var(--muted)",marginBottom:4 }}>Contact Email</label>
              <input type="email" defaultValue="support@Santuary.com" style={{ width:"100%",padding:"8px 12px",border:"1px solid #ddd",borderRadius:6,fontSize:".9rem" }} />
            </div>
            <div>
              <label style={{ display:"block",fontSize:".85rem",color:"var(--muted)",marginBottom:4 }}>Maintenance Mode</label>
              <select style={{ width:"100%",padding:"8px 12px",border:"1px solid #ddd",borderRadius:6,fontSize:".9rem" }}>
                <option>Disabled</option>
                <option>Enabled</option>
              </select>
            </div>
          </div>
        </div>
        <div>
          <h4 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",marginBottom:16 }}>Security Settings</h4>
          <div style={{ display:"flex",flexDirection:"column",gap:12 }}>
            <div>
              <label style={{ display:"block",fontSize:".85rem",color:"var(--muted)",marginBottom:4 }}>Session Timeout (minutes)</label>
              <input type="number" defaultValue="30" style={{ width:"100%",padding:"8px 12px",border:"1px solid #ddd",borderRadius:6,fontSize:".9rem" }} />
            </div>
            <div>
              <label style={{ display:"block",fontSize:".85rem",color:"var(--muted)",marginBottom:4 }}>Max Login Attempts</label>
              <input type="number" defaultValue="5" style={{ width:"100%",padding:"8px 12px",border:"1px solid #ddd",borderRadius:6,fontSize:".9rem" }} />
            </div>
            <div>
              <label style={{ display:"flex",alignItems:"center",gap:8,fontSize:".9rem",cursor:"pointer" }}>
                <input type="checkbox" defaultChecked />
                Enable Two-Factor Authentication
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const AdminStatementsSection = () => {
  const statements = [
    { id: "STMT001", user: "John Smith", type: "Monthly", period: "November 2026", generated: "2026-12-01", status: "Available" },
    { id: "STMT002", user: "Sarah Johnson", type: "Monthly", period: "November 2026", generated: "2026-12-01", status: "Available" },
    { id: "STMT003", user: "Mike Davis", type: "Quarterly", period: "Q4 2026", generated: "2026-12-01", status: "Processing" },
  ];
  return (
    <div style={{ background:"#fff",borderRadius:16,padding:28,border:"1px solid #eee" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24 }}>
        <h3 style={{ fontFamily:"var(--serif)",fontWeight:600,color:"var(--forest)",fontSize:"1.3rem" }}>Account Statements</h3>
        <button className="btn-green" style={{ display:"flex",alignItems:"center",gap:7 }}><Icon name="download" size={16} color="#fff"/> Generate All</button>
      </div>
      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%",borderCollapse:"collapse" }}>
          <thead>
            <tr style={{ borderBottom:"2px solid #f0f0f0" }}>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>User</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Type</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Period</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Generated</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Status</th>
              <th style={{ textAlign:"left",padding:"12px",fontWeight:600,color:"var(--charcoal)" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {statements.map(statement => (
              <tr key={statement.id} style={{ borderBottom:"1px solid #f5f5f5" }}>
                <td style={{ padding:"12px" }}>{statement.user}</td>
                <td style={{ padding:"12px" }}>
                  <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".75rem",fontWeight:500,background:"rgba(30,122,86,.1)",color:"var(--jade)" }}>
                    {statement.type}
                  </span>
                </td>
                <td style={{ padding:"12px" }}>{statement.period}</td>
                <td style={{ padding:"12px",color:"var(--muted)" }}>{statement.generated}</td>
                <td style={{ padding:"12px" }}>
                  <span style={{ padding:"4px 8px",borderRadius:"12px",fontSize:".75rem",fontWeight:500,
                    background: statement.status === "Available" ? "rgba(34,197,94,.1)" : "rgba(251,146,60,.1)",
                    color: statement.status === "Available" ? "var(--jade)" : "#FB923C" }}>
                    {statement.status}
                  </span>
                </td>
                <td style={{ padding:"12px" }}>
                  <div style={{ display:"flex",gap:8 }}>
                    <button style={{ padding:"4px 8px",border:"1px solid #ddd",borderRadius:4,fontSize:".75rem",cursor:"pointer",background:"#fff" }}>
                      <Icon name="download" size={14} />
                    </button>
                    <button style={{ padding:"4px 8px",border:"1px solid #ddd",borderRadius:4,fontSize:".75rem",cursor:"pointer",background:"#fff" }}>
                      <Icon name="send" size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ── MAIN APP COMPONENT ─────────────────────────────────────────────────────────
function App() {
  // Parse initial page from URL pathname
  const getInitialPage = () => {
    const path = window.location.pathname.replace(/^\//, '').split('/')[0];
    return path || 'home';
  };
  
  const [currentPage, setCurrentPage] = useState(getInitialPage);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [isFirstLogin, setIsFirstLogin] = useState(false);
  const { toast, show: showToast } = useToast();
  
  const navigate = (page) => {
    setCurrentPage(page);
    window.history.pushState(null, null, `/${page}`);
  };
  
  // Handle browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.replace(/^\//, '').split('/')[0];
      setCurrentPage(path || 'home');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Protected route wrapper
  const ProtectedRoute = ({ children }) => {
    if (!isAuthenticated) {
      return <Navigate to="/login" replace />;
    }
    return children;
  };

  // Admin guard — redirects to /login if not authenticated or not admin/manager role
  const AdminGuard = ({ children }) => {
    const storedUser = apiService.getStoredUser();
    if (!apiService.isAuthenticated() || !storedUser) {
      return <Navigate to="/login" replace />;
    }
    const adminRoles = ['admin', 'super_admin', 'manager'];
    if (!adminRoles.includes(storedUser.role)) {
      return (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: '#f3f4f6' }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 40, textAlign: 'center', maxWidth: 400, boxShadow: '0 4px 24px rgba(0,0,0,0.1)' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🚫</div>
            <h2 style={{ margin: '0 0 8px', color: '#1f2937' }}>Access Denied</h2>
            <p style={{ color: '#6b7280', marginBottom: 24 }}>You don't have permission to access the admin panel.</p>
            <button onClick={() => window.location.href = '/user/dashboard'} style={{ background: '#0b3d2e', color: '#c9a84c', border: 'none', padding: '10px 24px', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
              Back to Dashboard
            </button>
          </div>
        </div>
      );
    }
    return children;
  };

  // Admin sub-routes component
  const storedUser = apiService.getStoredUser();

  // Check authentication on component mount and page changes
  useEffect(() => {
    const checkAuth = () => {
      const token = localStorage.getItem('token');
      const userData = localStorage.getItem('user');
      
      if (token && userData) {
        setIsAuthenticated(true);
        setUser(JSON.parse(userData));
      } else {
        setIsAuthenticated(false);
        setUser(null);
        const protectedRoutes = ['dashboard'];
        if (protectedRoutes.includes(currentPage)) {
          navigate('login');
        }
      }
    };

    checkAuth();

    // Listen for auth:logout dispatched by apiService when a 401 is received,
    // so we update React state instead of doing a hard page reload.
    const handleAuthLogout = () => {
      setIsAuthenticated(false);
      setUser(null);
      navigate('login');
    };
    window.addEventListener('auth:logout', handleAuthLogout);
    return () => window.removeEventListener('auth:logout', handleAuthLogout);
  }, [currentPage]);

  // Login function
  const login = (userData, isNewUser = false) => {
    setIsAuthenticated(true);
    setUser(userData);
    
    // Show welcome modal for new users or returning users
    setIsFirstLogin(isNewUser);
    setShowWelcomeModal(true);
    
    // Navigate to dashboard (will happen after modal closes)
    navigate('dashboard');
  };

  // Logout function
  const logout = () => {
    setIsAuthenticated(false);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    navigate('home');
  };

  // Service page configurations
const servicePageConfigs = {
  "checking-accounts": {
    title: "Checking Accounts",
    description: "Everyday banking solutions with no monthly fees, mobile banking, and 24/7 access to your money.",
    features: [
      { icon: "wallet", title: "No Monthly Fees", description: "Enjoy checking with zero maintenance fees and no minimum balance requirements." },
      { icon: "mobile", title: "Mobile Banking", description: "Access your accounts anytime, anywhere with our award-winning mobile app." },
      { icon: "card", title: "Debit Card", description: "Get a contactless debit card with fraud protection and cashback rewards." }
    ],
    benefits: [
      { title: "Fee-Free Banking", description: "No hidden fees or maintenance charges on any of our checking accounts." },
      { title: "Early Direct Deposit", description: "Get your paycheck up to 2 days early with direct deposit." },
      { title: "Overdraft Protection", description: "Optional overdraft protection to help avoid declined transactions." }
    ]
  },
  "savings-accounts": {
    title: "High-Yield Savings",
    description: "Earn competitive APY on your savings with FDIC insurance and flexible access to your funds.",
    features: [
      { icon: "trending", title: "5.00% APY", description: "Earn one of the highest interest rates in the market on your savings." },
      { icon: "shield", title: "FDIC Insured", description: "Your deposits are insured up to $250,000 per depositor." },
      { icon: "refresh", title: "Compound Interest", description: "Watch your money grow with daily compounded interest." }
    ],
    benefits: [
      { title: "High-Yield Returns", description: "Earn significantly more than traditional savings accounts." },
      { title: "No Minimum Balance", description: "Start saving with any amount - no minimum balance required." },
      { title: "Easy Transfers", description: "Transfer money between accounts instantly with mobile banking." }
    ]
  },
  "credit-cards": {
    title: "Credit Cards",
    description: "Rewards credit cards with cashback, travel points, and competitive interest rates.",
    features: [
      { icon: "gift", title: "5% Cashback", description: "Earn 5% cashback on groceries, gas, and streaming services." },
      { icon: "shield", title: "Fraud Protection", description: "Zero liability protection against unauthorized charges." },
      { icon: "phone", title: "Mobile Wallet", description: "Add your card to Apple Pay, Google Pay, and Samsung Pay." }
    ],
    benefits: [
      { title: "Generous Rewards", description: "Earn unlimited rewards on every purchase with no caps." },
      { title: "No Annual Fee", description: "Premium benefits without the annual fee." },
      { title: "Travel Benefits", description: "Enjoy travel insurance, rental car coverage, and more." }
    ]
  },
  "auto-loans": {
    title: "Auto Loans",
    description: "Competitive auto loan rates with flexible terms and quick approval process.",
    features: [
      { icon: "percent", title: "3.99% APR", description: "Get competitive rates on new and used car loans." },
      { icon: "clock", title: "Quick Approval", description: "Get approved in as little as 24 hours with same-day funding." },
      { icon: "calculator", title: "Loan Calculator", description: "Calculate your monthly payment with our online tools." }
    ],
    benefits: [
      { title: "Low Rates", description: "Save money with some of the lowest auto loan rates available." },
      { title: "Flexible Terms", description: "Choose loan terms from 12 to 84 months to fit your budget." },
      { title: "No Prepayment Penalty", description: "Pay off your loan early without any additional fees." }
    ]
  },
  "student-loans": {
    title: "Student Loans",
    description: "Affordable student loan options with flexible repayment plans and competitive rates.",
    features: [
      { icon: "percent", title: "5.99% APR", description: "Low fixed and variable rates for undergraduate and graduate students." },
      { icon: "calendar", title: "Deferred Payments", description: "No payments required while enrolled in school at least half-time." },
      { icon: "gift", title: "Cash Rewards", description: "Earn 1% cash back on each loan disbursement." }
    ],
    benefits: [
      { title: "Lower Rates", description: "Save thousands compared to federal student loan rates." },
      { title: "Career Support", description: "Access career counseling and job placement services." },
      { title: "Cosigner Release", description: "Release your cosigner after 24 consecutive on-time payments." }
    ]
  },
  "business-checking": {
    title: "Business Checking",
    description: "Business banking solutions with integrated payroll, merchant services, and cash management.",
    features: [
      { icon: "wallet", title: "No Monthly Fees", description: "Free business checking with no minimum balance requirements." },
      { icon: "users", title: "Multiple Users", description: "Add unlimited authorized users with custom permissions." },
      { icon: "atm", title: "ATM Fee Refunds", description: "Get unlimited refunds for ATM fees nationwide." }
    ],
    benefits: [
      { title: "Business Tools", description: "Integrated invoicing, payroll, and expense management." },
      { title: "Mobile Banking", description: "Manage your business accounts from anywhere with our app." },
      { title: "Dedicated Support", description: "Get priority support from business banking specialists." }
    ]
  },
  "merchant-services": {
    title: "Merchant Services",
    description: "Accept payments online, in-store, and on-the-go with our comprehensive payment solutions.",
    features: [
      { icon: "card", title: "Credit Card Processing", description: "Accept all major credit cards with competitive rates." },
      { icon: "mobile", title: "Mobile Payments", description: "Take payments anywhere with our mobile card reader." },
      { icon: "globe", title: "Online Payments", description: "Integrate payment processing into your website or app." }
    ],
    benefits: [
      { title: "Low Processing Fees", description: "Save money with transparent, competitive processing rates." },
      { title: "Fast Funding", description: "Get your money in as little as 24 hours." },
      { title: "24/7 Support", description: "Round-the-clock support for all your payment processing needs." }
    ]
  },
  "sba-loans": {
    title: "SBA Loans",
    description: "Government-backed SBA loans with favorable terms and rates for small businesses.",
    features: [
      { icon: "percent", title: "Low Rates", description: "SBA-guaranteed loans with competitive interest rates." },
      { icon: "clock", title: "Long Terms", description: "Repayment terms up to 25 years for real estate loans." },
      { icon: "shield", title: "Government Backed", description: "SBA guarantee reduces lender risk and improves approval odds." }
    ],
    benefits: [
      { title: "Lower Down Payments", description: "SBA loans require as little as 10% down payment." },
      { title: "Flexible Use", description: "Use funds for working capital, equipment, or real estate." },
      { title: "Expert Guidance", description: "Work with SBA loan specialists throughout the process." }
    ]
  },
  "payroll": {
    title: "Payroll Services",
    description: "Complete payroll solution with direct deposit, tax filing, and HR management.",
    features: [
      { icon: "users", title: "Automated Payroll", description: "Run payroll in minutes with automatic tax calculations." },
      { icon: "fileText", title: "Tax Filing", description: "Automatic filing of federal, state, and local payroll taxes." },
      { icon: "mobile", title: "Employee Portal", description: "Employees can access pay stubs and W-2s online." }
    ],
    benefits: [
      { title: "Time Savings", description: "Reduce payroll processing time by up to 80%." },
      { title: "Tax Compliance", description: "Stay compliant with automatic tax updates and filings." },
      { title: "Employee Self-Service", description: "Empower employees with self-service access to their information." }
    ]
  },
  "business-credit": {
    title: "Business Credit",
    description: "Business credit cards and lines of credit to help manage cash flow and grow your business.",
    features: [
      { icon: "card", title: "Business Credit Cards", description: "Earn rewards on business purchases with no annual fee." },
      { icon: "trending", title: "Lines of Credit", description: "Access working capital when you need it with flexible credit lines." },
      { icon: "shield", title: "Fraud Protection", description: "Advanced security features to protect your business accounts." }
    ],
    benefits: [
      { title: "Build Business Credit", description: "Establish and strengthen your business credit profile." },
      { title: "Flexible Spending", description: "Set custom spending limits for employee cards." },
      { title: "Cash Management", description: "Tools to help manage cash flow and expenses effectively." }
    ]
  },
  "home-purchase": {
    title: "Home Purchase Loans",
    description: "Mortgage solutions for homebuyers with competitive rates and expert guidance.",
    features: [
      { icon: "home", title: "Fixed & ARM Rates", description: "Choose between fixed-rate and adjustable-rate mortgages." },
      { icon: "percent", title: "6.75% APR", description: "Competitive rates on 30-year fixed mortgages." },
      { icon: "calculator", title: "Pre-Approval", description: "Get pre-approved in minutes and shop with confidence." }
    ],
    benefits: [
      { title: "Expert Guidance", description: "Work with experienced mortgage loan officers." },
      { title: "Online Application", description: "Complete your mortgage application entirely online." },
      { title: "On-Time Closing", description: "We guarantee on-time closing or we'll credit you $1,000." }
    ]
  },
  "refinancing": {
    title: "Mortgage Refinancing",
    description: "Lower your monthly payment or access home equity with our refinancing options.",
    features: [
      { icon: "trending", title: "Lower Rates", description: "Refinance to take advantage of lower interest rates." },
      { icon: "home", title: "Cash-Out Option", description: "Access your home equity for renovations or other needs." },
      { icon: "clock", title: "Quick Process", description: "Refinance in as little as 30 days with our streamlined process." }
    ],
    benefits: [
      { title: "Lower Payments", description: "Reduce your monthly mortgage payment with better rates." },
      { title: "Access Equity", description: "Tap into your home's equity for major expenses." },
      { title: "No Hidden Fees", description: "Transparent pricing with no surprise closing costs." }
    ]
  },
  "heloc": {
    title: "Home Equity Lines of Credit",
    description: "Flexible borrowing against your home equity with competitive rates and terms.",
    features: [
      { icon: "trending", title: "Variable Rates", description: "Competitive variable rates tied to the prime rate." },
      { icon: "refresh", title: "Flexible Access", description: "Borrow as needed and pay interest only on what you use." },
      { icon: "calculator", title: "Credit Limits", description: "Access up to 85% of your home's equity." }
    ],
    benefits: [
      { title: "Tax Deductible", description: "Interest may be tax-deductible (consult your tax advisor)." },
      { title: "Flexible Repayment", description: "Choose interest-only or principal and interest payments." },
      { title: "No Closing Costs", description: "Pay no closing costs on lines of credit up to $250,000." }
    ]
  },
  "va-loans": {
    title: "VA Loans",
    description: "Exclusive benefits for veterans, active military, and eligible family members.",
    features: [
      { icon: "shield", title: "Zero Down Payment", description: "No down payment required for eligible veterans." },
      { icon: "percent", title: "No PMI", description: "No private mortgage insurance required." },
      { icon: "users", title: "Veteran Support", description: "Dedicated VA loan specialists to guide you." }
    ],
    benefits: [
      { title: "No Down Payment", description: "Finance 100% of your home's value." },
      { title: "Relaxed Credit", description: "More flexible credit requirements than conventional loans." },
      { title: "Assumable Loans", description: "Buyers can assume your VA loan if you sell your home." }
    ]
  },
  "fha-loans": {
    title: "FHA Loans",
    description: "Government-insured loans with low down payments and flexible credit requirements.",
    features: [
      { icon: "home", title: "3.5% Down Payment", description: "Buy a home with as little as 3.5% down." },
      { icon: "shield", title: "FHA Insured", description: "Government insurance protects lenders against default." },
      { icon: "users", title: "First-Time Buyer", description: "Perfect for first-time homebuyers with limited credit." }
    ],
    benefits: [
      { title: "Low Down Payment", description: "Minimal down payment requirement makes homeownership accessible." },
      { title: "Flexible Credit", description: "More lenient credit requirements than conventional loans." },
      { title: "Gift Funds Allowed", description: "Use gift funds for down payment and closing costs." }
    ]
  },
  "managed-portfolios": {
    title: "Managed Portfolios",
    description: "Professional investment management tailored to your financial goals and risk tolerance.",
    features: [
      { icon: "trending", title: "Expert Management", description: "Professional portfolio managers handle all investment decisions." },
      { icon: "shield", title: "Diversified", description: "Automatically diversified across thousands of securities." },
      { icon: "percent", title: "Low Fees", description: "Management fees as low as 0.25% annually." }
    ],
    benefits: [
      { title: "Professional Management", description: "Access institutional-quality investment strategies." },
      { title: "Automatic Rebalancing", description: "Portfolio automatically rebalanced to maintain target allocation." },
      { title: "Tax Optimization", description: "Tax-loss harvesting to minimize your tax burden." }
    ]
  },
  "roth-ira": {
    title: "Roth IRA",
    description: "Tax-free retirement savings with flexible contribution options and growth potential.",
    features: [
      { icon: "gift", title: "Tax-Free Growth", description: "Your money grows tax-free and withdrawals are tax-free in retirement." },
      { icon: "refresh", title: "Flexible Contributions", description: "Contribute anytime and withdraw contributions penalty-free." },
      { icon: "shield", title: "FDIC Insured", description: "FDIC insurance up to $250,000 for cash holdings." }
    ],
    benefits: [
      { title: "Tax-Free Retirement", description: "Pay no taxes on qualified withdrawals in retirement." },
      { title: "No RMDs", description: "No required minimum distributions during your lifetime." },
      { title: "Estate Planning", description: "Pass tax-free wealth to your heirs." }
    ]
  },
  "brokerage": {
    title: "Brokerage Account",
    description: "Self-directed investing with access to stocks, bonds, ETFs, and mutual funds.",
    features: [
      { icon: "globe", title: "Wide Selection", description: "Trade thousands of stocks, ETFs, mutual funds, and bonds." },
      { icon: "trending", title: "Real-Time Data", description: "Access real-time market data and research tools." },
      { icon: "mobile", title: "Mobile Trading", description: "Trade on the go with our advanced mobile trading app." }
    ],
    benefits: [
      { title: "$0 Commission Trades", description: "Trade stocks and ETFs online with no commission." },
      { title: "Advanced Tools", description: "Professional research and analysis tools at your fingertips." },
      { title: "Extended Hours", description: "Trade during pre-market and after-hours sessions." }
    ]
  },
  "crypto": {
    title: "Cryptocurrency",
    description: "Buy, sell, and hold Bitcoin, Ethereum, and other major cryptocurrencies.",
    features: [
      { icon: "trending", title: "Major Coins", description: "Trade Bitcoin, Ethereum, and 20+ other cryptocurrencies." },
      { icon: "shield", title: "Secure Storage", description: "Industry-leading security with cold storage for assets." },
      { icon: "mobile", title: "Mobile App", description: "Manage your crypto portfolio on the go." }
    ],
    benefits: [
      { title: "Low Fees", description: "Competitive trading fees with no hidden charges." },
      { title: "Instant Trades", description: "Buy and sell crypto instantly with market orders." },
      { title: "Educational Resources", description: "Learn about crypto with our comprehensive guides." }
    ]
  },
  "annuities": {
    title: "Annuities",
    description: "Guaranteed income for retirement with flexible payout options and death benefits.",
    features: [
      { icon: "shield", title: "Guaranteed Income", description: "Receive guaranteed payments for life or a set period." },
      { icon: "trending", title: "Tax-Deferred Growth", description: "Your money grows tax-deferred until withdrawal." },
      { icon: "users", title: "Death Benefit", description: "Protect your loved ones with guaranteed death benefits." }
    ],
    benefits: [
      { title: "Lifetime Income", description: "Never outlive your money with lifetime payment options." },
      { title: "Market Protection", description: "Protect your principal with fixed annuities." },
      { title: "Flexible Options", description: "Choose from immediate, deferred, or indexed annuities." }
    ]
  }
};

// ── PRIVACY POLICY PAGE ───────────────────────────────────────────────────────
const PrivacyPage = ({ navigate }) => {
  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"100px 24px 80px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Legal</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:20 }}>Privacy Policy</h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:600,margin:"0 auto",fontSize:"1.1rem",lineHeight:1.6 }}>
          Your privacy is important to us. Learn how we collect, use, and protect your information.
        </p>
      </div>

      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:800,margin:"0 auto" }}>
          <div style={{ background:"#fff",borderRadius:16,padding:40,boxShadow:"0 4px 20px rgba(0,0,0,.08)" }}>
            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Information We Collect</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7,marginBottom:24 }}>
                We collect information you provide directly to us, such as when you create an account, apply for a loan, or contact us.
              </p>
              <ul style={{ color:"var(--muted)",lineHeight:1.7,marginLeft:20 }}>
                <li>Name, address, email, phone number</li>
                <li>Social Security number and date of birth</li>
                <li>Financial information and account details</li>
                <li>Employment and income information</li>
                <li>Transaction history and account activity</li>
              </ul>
            </div>

            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>How We Use Your Information</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7,marginBottom:24 }}>
                We use your information to provide, maintain, and improve our services and to comply with legal obligations.
              </p>
              <ul style={{ color:"var(--muted)",lineHeight:1.7,marginLeft:20 }}>
                <li>Process transactions and manage your accounts</li>
                <li>Provide customer service and support</li>
                <li>Send important account notifications</li>
                <li>Analyze and improve our services</li>
                <li>Comply with banking regulations and laws</li>
              </ul>
            </div>

            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Information Sharing</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7,marginBottom:24 }}>
                We do not sell your personal information. We only share your information as described in this policy.
              </p>
              <ul style={{ color:"var(--muted)",lineHeight:1.7,marginLeft:20 }}>
                <li>With your consent</li>
                <li>To financial partners for service processing</li>
                <li>To comply with legal requirements</li>
                <li>To protect against fraud and security risks</li>
              </ul>
            </div>

            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Data Security</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7 }}>
                We implement industry-standard security measures including 256-bit encryption, multi-factor authentication, and regular security audits to protect your information.
              </p>
            </div>

            <div>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Contact Us</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7 }}>
                If you have questions about this Privacy Policy, please contact us at privacy@Santuary.com or call 1-800-Santuary.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

// ── TERMS OF SERVICE PAGE ─────────────────────────────────────────────────────
const TermsPage = ({ navigate }) => {
  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"100px 24px 80px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Legal</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:20 }}>Terms of Service</h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:600,margin:"0 auto",fontSize:"1.1rem",lineHeight:1.6 }}>
          Terms and conditions governing your use of Santuary services.
        </p>
      </div>

      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:800,margin:"0 auto" }}>
          <div style={{ background:"#fff",borderRadius:16,padding:40,boxShadow:"0 4px 20px rgba(0,0,0,.08)" }}>
            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Agreement to Terms</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7 }}>
                By using Santuary services, you agree to these terms and conditions. If you do not agree, please do not use our services.
              </p>
            </div>

            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Account Responsibilities</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7,marginBottom:24 }}>
                You are responsible for maintaining the confidentiality of your account information and for all activities under your account.
              </p>
              <ul style={{ color:"var(--muted)",lineHeight:1.7,marginLeft:20 }}>
                <li>Keep your login credentials secure</li>
                <li>Notify us immediately of unauthorized access</li>
                <li>Provide accurate and complete information</li>
                <li>Update your information promptly</li>
              </ul>
            </div>

            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Service Availability</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7 }}>
                We strive to provide reliable service but cannot guarantee 100% uptime. Services may be temporarily unavailable for maintenance or due to technical issues.
              </p>
            </div>

            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Prohibited Activities</h2>
              <ul style={{ color:"var(--muted)",lineHeight:1.7,marginLeft:20 }}>
                <li>Use of services for illegal activities</li>
                <li>Unauthorized access to others' accounts</li>
                <li>Interference with service operation</li>
                <li>Violation of applicable laws and regulations</li>
              </ul>
            </div>

            <div>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Termination</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7 }}>
                We may terminate or suspend your account for violation of these terms or for any reason with appropriate notice.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

// ── ACCESSIBILITY PAGE ───────────────────────────────────────────────────────
const AccessibilityPage = ({ navigate }) => {
  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"100px 24px 80px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Inclusion</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:20 }}>Accessibility</h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:600,margin:"0 auto",fontSize:"1.1rem",lineHeight:1.6 }}>
          Committed to making our banking services accessible to everyone.
        </p>
      </div>

      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:800,margin:"0 auto" }}>
          <div style={{ background:"#fff",borderRadius:16,padding:40,boxShadow:"0 4px 20px rgba(0,0,0,.08)" }}>
            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Our Commitment</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7 }}>
                Santuary is committed to ensuring digital accessibility for people with disabilities. We continually improve the user experience for everyone and apply relevant accessibility standards.
              </p>
            </div>

            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Accessibility Features</h2>
              <ul style={{ color:"var(--muted)",lineHeight:1.7,marginLeft:20 }}>
                <li>Screen reader compatible website and mobile app</li>
                <li>Keyboard navigation support</li>
                <li>High contrast mode compatibility</li>
                <li>Text resizing capabilities</li>
                <li>Alternative text for images</li>
                <li>Clear and consistent navigation</li>
              </ul>
            </div>

            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Physical Accessibility</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7,marginBottom:24 }}>
                Our branches are designed to be accessible to customers with disabilities:
              </p>
              <ul style={{ color:"var(--muted)",lineHeight:1.7,marginLeft:20 }}>
                <li>Wheelchair accessible entrances and facilities</li>
                <li>Accessible ATMs with audio capabilities</li>
                <li>Sign language interpreters available by appointment</li>
                <li>Large print and Braille materials available</li>
              </ul>
            </div>

            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Getting Assistance</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7 }}>
                If you need assistance accessing our services or have feedback about accessibility, please contact our Accessibility Coordinator at accessibility@Santuary.com or call 1-800-Santuary.
              </p>
            </div>

            <div>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Standards Compliance</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7 }}>
                We strive to conform to the Web Content Accessibility Guidelines (WCAG) 2.1 Level AA and comply with the Americans with Disabilities Act (ADA).
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

// ── SITEMAP PAGE ─────────────────────────────────────────────────────────────
const SitemapPage = ({ navigate }) => {
  const sitemapSections = [
    {
      title: "Personal Banking",
      links: [
        { label: "Checking Accounts", page: "checking-accounts" },
        { label: "High-Yield Savings", page: "savings-accounts" },
        { label: "Credit Cards", page: "credit-cards" },
        { label: "Auto Loans", page: "auto-loans" },
        { label: "Student Loans", page: "student-loans" }
      ]
    },
    {
      title: "Business Banking",
      links: [
        { label: "Business Checking", page: "business-checking" },
        { label: "Merchant Services", page: "merchant-services" },
        { label: "SBA Loans", page: "sba-loans" },
        { label: "Payroll Services", page: "payroll" },
        { label: "Business Credit", page: "business-credit" }
      ]
    },
    {
      title: "Mortgages",
      links: [
        { label: "Home Purchase Loans", page: "home-purchase" },
        { label: "Mortgage Refinancing", page: "refinancing" },
        { label: "Home Equity Lines", page: "heloc" },
        { label: "VA Loans", page: "va-loans" },
        { label: "FHA Loans", page: "fha-loans" }
      ]
    },
    {
      title: "Investments",
      links: [
        { label: "Managed Portfolios", page: "managed-portfolios" },
        { label: "Roth IRA", page: "roth-ira" },
        { label: "Brokerage Account", page: "brokerage" },
        { label: "Cryptocurrency", page: "crypto" },
        { label: "Annuities", page: "annuities" }
      ]
    },
    {
      title: "Company",
      links: [
        { label: "About Us", page: "about" },
        { label: "Careers", page: "careers" },
        { label: "Press Releases", page: "about" },
        { label: "Blog", page: "blog" },
        { label: "Contact Us", page: "contact" }
      ]
    },
    {
      title: "Support",
      links: [
        { label: "FAQ", page: "faq" },
        { label: "Customer Support", page: "contact" },
        { label: "Online Banking", page: "login" },
        { label: "Mobile Banking", page: "login" },
        { label: "Find a Branch", page: "contact" }
      ]
    }
  ];

  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"100px 24px 80px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Navigation</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:20 }}>Site Map</h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:600,margin:"0 auto",fontSize:"1.1rem",lineHeight:1.6 }}>
          Find your way around Santuary with our complete site map.
        </p>
      </div>

      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:1200,margin:"0 auto" }}>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:40 }}>
            {sitemapSections.map((section, index) => (
              <div key={index} style={{ background:"#fff",borderRadius:16,padding:32,boxShadow:"0 4px 20px rgba(0,0,0,.08)" }}>
                <h3 style={{ fontFamily:"var(--serif)",fontSize:"1.3rem",color:"var(--forest)",marginBottom:20 }}>{section.title}</h3>
                <div style={{ display:"flex",flexDirection:"column",gap:8 }}>
                  {section.links.map((link, linkIndex) => (
                    <button
                      key={linkIndex}
                      onClick={() => navigate(link.page)}
                      style={{
                        background:"none",
                        border:"none",
                        cursor:"pointer",
                        color:"var(--muted)",
                        fontSize:".95rem",
                        textAlign:"left",
                        padding:"8px 0",
                        transition:"all .2s",
                        borderBottom:"1px solid transparent"
                      }}
                      onMouseEnter={e => {
                        e.target.style.color="var(--jade)";
                        e.target.style.borderBottomColor="var(--jade)";
                      }}
                      onMouseLeave={e => {
                        e.target.style.color="var(--muted)";
                        e.target.style.borderBottomColor="transparent";
                      }}
                    >
                      {link.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop:48,textAlign:"center" }}>
            <p style={{ color:"var(--muted)",marginBottom:24 }}>
              Can't find what you're looking for? Our customer service team is here to help.
            </p>
            <button className="btn-green" onClick={() => navigate("contact")}>Contact Support</button>
          </div>
        </div>
      </section>
    </div>
  );
};

// ── SECURITY PAGE ─────────────────────────────────────────────────────────────
const SecurityPage = ({ navigate }) => {
  return (
    <div className="page">
      <div style={{ background:"linear-gradient(135deg,var(--forest),var(--emerald))",padding:"100px 24px 80px",textAlign:"center" }}>
        <div className="section-label" style={{ color:"var(--gold)",justifyContent:"center" }}>Protection</div>
        <h1 style={{ fontFamily:"var(--serif)",fontSize:"clamp(2.5rem,5vw,3.5rem)",color:"#fff",fontWeight:600,marginBottom:20 }}>Security Center</h1>
        <p style={{ color:"rgba(255,255,255,.7)",maxWidth:600,margin:"0 auto",fontSize:"1.1rem",lineHeight:1.6 }}>
          Learn how we protect your financial information and how you can stay safe online.
        </p>
      </div>

      <section style={{ padding:"80px 24px",background:"var(--ivory)" }}>
        <div style={{ maxWidth:800,margin:"0 auto" }}>
          <div style={{ background:"#fff",borderRadius:16,padding:40,boxShadow:"0 4px 20px rgba(0,0,0,.08)" }}>
            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Our Security Measures</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7,marginBottom:24 }}>
                We employ industry-leading security measures to protect your accounts and personal information:
              </p>
              <ul style={{ color:"var(--muted)",lineHeight:1.7,marginLeft:20 }}>
                <li>256-bit SSL encryption for all data transmissions</li>
                <li>Multi-factor authentication for account access</li>
                <li>24/7 fraud monitoring and detection systems</li>
                <li>Regular security audits and penetration testing</li>
                <li>Secure data centers with biometric access controls</li>
                <li>Employee background checks and security training</li>
              </ul>
            </div>

            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Protect Yourself</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7,marginBottom:24 }}>
                Help keep your accounts secure by following these best practices:
              </p>
              <ul style={{ color:"var(--muted)",lineHeight:1.7,marginLeft:20 }}>
                <li>Use strong, unique passwords for each account</li>
                <li>Enable two-factor authentication</li>
                <li>Never share your login credentials</li>
                <li>Monitor your accounts regularly</li>
                <li>Be cautious of phishing emails and texts</li>
                <li>Keep your contact information updated</li>
              </ul>
            </div>

            <div style={{ marginBottom:48 }}>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Fraud Protection</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7,marginBottom:24 }}>
                We guarantee you'll be reimbursed for any unauthorized transactions on your accounts, provided you notify us promptly.
              </p>
              <p style={{ color:"var(--muted)",lineHeight:1.7 }}>
                Report suspicious activity immediately to security@Santuary.com or call 1-800-Santuary.
              </p>
            </div>

            <div>
              <h2 style={{ fontFamily:"var(--serif)",fontSize:"1.8rem",color:"var(--forest)",marginBottom:16 }}>Security Alerts</h2>
              <p style={{ color:"var(--muted)",lineHeight:1.7 }}>
                Sign up for free security alerts to receive notifications about account activity, login attempts, and potential security issues.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

const renderPage = () => {
  switch(currentPage) {
    case "home": return <HomePage navigate={navigate} />;
    case "personal": return <PersonalPage navigate={navigate} />;
    case "business": return <BusinessPage navigate={navigate} />;
    case "mortgages": return <MortgagesPage navigate={navigate} />;
    case "investments": return <InvestmentsPage navigate={navigate} />;
    case "about": return <AboutPage navigate={navigate} />;
    case "careers": return <CareersPage navigate={navigate} />;
    case "faq": return <FaqPage navigate={navigate} />;
    case "contact": return <ContactPage navigate={navigate} />;
    case "blog": return <BlogPage navigate={navigate} />;
    case "login": return <LoginPage navigate={navigate} onLogin={login} />;
    case "signup": return <SignupPage navigate={navigate} onLogin={login} />;
    case "dashboard": return (
      <ProtectedRoute>
        <DashboardPage navigate={navigate} user={user} onLogout={logout} />
      </ProtectedRoute>
    );
    case "privacy": return <PrivacyPage navigate={navigate} />;
    case "terms": return <TermsPage navigate={navigate} />;
    case "accessibility": return <AccessibilityPage navigate={navigate} />;
    case "sitemap": return <SitemapPage navigate={navigate} />;
    case "security": return <SecurityPage navigate={navigate} />;
    default:
      // Check if it's a service page
      if (servicePageConfigs[currentPage]) {
        return <ServicePage navigate={navigate} pageType={currentPage} {...servicePageConfigs[currentPage]} />;
      }
      return <HomePage navigate={navigate} />;
  }
};

  return (
    <Router>
      <div style={{ minHeight: "100vh", background: "var(--ivory)" }}>
        <RatesTicker />
        <Navbar navigate={navigate} currentPage={currentPage} isAuthenticated={isAuthenticated} user={user} onLogout={logout} onShowToast={showToast} />
        
        <Routes>
          <Route path="/" element={renderPage()} />
          <Route path="/home" element={renderPage()} />
          <Route path="/personal" element={renderPage()} />
          <Route path="/business" element={renderPage()} />
          <Route path="/mortgages" element={renderPage()} />
          <Route path="/investments" element={renderPage()} />
          <Route path="/about" element={renderPage()} />
          <Route path="/careers" element={renderPage()} />
          <Route path="/faq" element={renderPage()} />
          <Route path="/contact" element={renderPage()} />
          <Route path="/blog" element={renderPage()} />
          <Route path="/login" element={renderPage()} />
          <Route path="/signup" element={renderPage()} />
          <Route path="/dashboard" element={renderPage()} />
          {/* Legal & Support Pages */}
          <Route path="/privacy" element={renderPage()} />
          <Route path="/terms" element={renderPage()} />
          <Route path="/accessibility" element={renderPage()} />
          <Route path="/sitemap" element={renderPage()} />
          <Route path="/security" element={renderPage()} />
          {/* Service Pages */}
          <Route path="/checking-accounts" element={renderPage()} />
          <Route path="/savings-accounts" element={renderPage()} />
          <Route path="/credit-cards" element={renderPage()} />
          <Route path="/auto-loans" element={renderPage()} />
          <Route path="/student-loans" element={renderPage()} />
          <Route path="/business-checking" element={renderPage()} />
          <Route path="/merchant-services" element={renderPage()} />
          <Route path="/sba-loans" element={renderPage()} />
          <Route path="/payroll" element={renderPage()} />
          <Route path="/business-credit" element={renderPage()} />
          <Route path="/home-purchase" element={renderPage()} />
          <Route path="/refinancing" element={renderPage()} />
          <Route path="/heloc" element={renderPage()} />
          <Route path="/va-loans" element={renderPage()} />
          <Route path="/fha-loans" element={renderPage()} />
          <Route path="/managed-portfolios" element={renderPage()} />
          <Route path="/roth-ira" element={renderPage()} />
          <Route path="/brokerage" element={renderPage()} />
          <Route path="/crypto" element={renderPage()} />
          <Route path="/annuities" element={renderPage()} />

          <Route path="/admin" element={<AdminGuard><AdminLayout user={storedUser} /></AdminGuard>}>
            <Route path="dashboard" element={<AdminDashboard user={storedUser} />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="accounts" element={<AdminAccounts />} />
            <Route path="transactions" element={<AdminTransactions />} />
            <Route path="loans" element={<AdminLoans />} />
            <Route path="audit" element={<AdminAudit />} />
            <Route path="sessions" element={<AdminSessions />} />
            <Route path="database" element={<AdminDatabase />} />
            <Route path="*" element={<AdminDashboard user={storedUser} />} />
          </Route>

          <Route path="/user" element={<UserLayout />}>
            <Route path="dashboard" element={<UserDashboard />} />
            <Route path="accounts" element={<UserDashboard />} />
            <Route path="profile" element={<UserProfile />} />
            <Route path="security" element={<UserSecurity />} />
            <Route path="notifications" element={<UserNotifications />} />
            <Route path="activity" element={<UserActivity />} />
            <Route path="settings" element={<UserSettings />} />
            <Route path="support" element={<UserDashboard />} />
            <Route path="transfer" element={<UserDashboard />} />
            <Route path="transactions" element={<UserDashboard />} />
          </Route>
        </Routes>
        
        <Footer navigate={navigate} />
        <ChatWidget />
        <CookieBanner navigate={navigate} />
        
        {/* Welcome Modal */}
        {showWelcomeModal && (
          <WelcomeModal 
            user={user}
            onClose={() => setShowWelcomeModal(false)}
            isFirstLogin={isFirstLogin}
            navigate={navigate}
          />
        )}
      </div>
    </Router>
  );
}

export default App;
