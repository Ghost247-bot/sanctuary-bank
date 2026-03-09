import React, { useState, useEffect, useCallback } from 'react';
import apiService from '../../services/api';

const fmtDate = d => d ? new Date(d).toLocaleString() : '—';

export default function AdminSessions() {
  const [sessions, setSessions]     = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [terminating, setTerminating] = useState(null);

  const fetchSessions = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const res = await apiService.request(`/admin/sessions?page=${page}&limit=20`);
      if (res.success) {
        setSessions(res.data.sessions);
        setPagination(res.data.pagination);
        setError('');
      }
    } catch (err) {
      setError('Failed to load sessions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSessions(1); }, [fetchSessions]);

  const handleTerminate = async (sessionId) => {
    if (!window.confirm('Terminate this session? The user will be logged out.')) return;
    setTerminating(sessionId);
    try {
      const res = await apiService.request(`/admin/sessions/${sessionId}`, { method: 'DELETE' });
      if (res.success) {
        setSessions(prev => prev.filter(s => s.id !== sessionId));
        setPagination(p => ({ ...p, total: p.total - 1 }));
      }
    } catch (err) {
      alert('Failed to terminate session.');
    } finally {
      setTerminating(null);
    }
  };

  const handleTerminateAll = async () => {
    if (!window.confirm(`Terminate ALL ${pagination.total} active sessions? All users will be logged out.`)) return;
    setLoading(true);
    try {
      await Promise.all(sessions.map(s => apiService.request(`/admin/sessions/${s.id}`, { method: 'DELETE' })));
      fetchSessions(1);
    } catch (err) {
      setError('Failed to terminate all sessions.');
      setLoading(false);
    }
  };

  // Parse user-agent for a friendly browser name
  const parseUA = (ua = '') => {
    if (!ua) return 'Unknown';
    if (ua.includes('Chrome'))  return 'Chrome';
    if (ua.includes('Firefox')) return 'Firefox';
    if (ua.includes('Safari'))  return 'Safari';
    if (ua.includes('Edge'))    return 'Edge';
    return ua.substring(0, 30) + '…';
  };

  // Group sessions by role
  const adminSessions    = sessions.filter(s => ['admin', 'super_admin', 'manager'].includes(s.user?.role));
  const customerSessions = sessions.filter(s => !['admin', 'super_admin', 'manager'].includes(s.user?.role));

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: '#1f2937' }}>Active Sessions</h1>
          <p style={{ margin: '4px 0 0', color: '#6b7280', fontSize: 14 }}>
            {pagination.total} active session{pagination.total !== 1 ? 's' : ''} right now
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {sessions.length > 0 && (
            <button onClick={handleTerminateAll} style={{ background: '#fef2f2', color: '#ef4444', border: '1px solid #fecaca', padding: '9px 16px', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
              ⚡ Terminate All
            </button>
          )}
          <button onClick={() => fetchSessions(pagination.page)} style={{ background: '#0b3d2e', color: '#c9a84c', border: 'none', padding: '9px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16, marginBottom: 24 }}>
        {[
          { label: 'Total Active', value: pagination.total, color: '#10b981' },
          { label: 'Admin Sessions', value: adminSessions.length, color: '#ef4444' },
          { label: 'Customer Sessions', value: customerSessions.length, color: '#3b82f6' },
        ].map(c => (
          <div key={c.label} style={{ background: '#fff', borderRadius: 10, padding: '16px', border: '1px solid #e5e7eb', borderLeft: `4px solid ${c.color}` }}>
            <div style={{ color: '#6b7280', fontSize: 12, marginBottom: 6 }}>{c.label}</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#1f2937' }}>{c.value}</div>
          </div>
        ))}
      </div>

      {/* Security notice for admin sessions */}
      {adminSessions.length > 0 && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '14px 20px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 20 }}>🔐</span>
          <span style={{ color: '#b91c1c', fontSize: 14 }}>
            <strong>{adminSessions.length}</strong> admin/privileged session{adminSessions.length > 1 ? 's' : ''} currently active. Monitor for unauthorized access.
          </span>
        </div>
      )}

      {error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 14, color: '#dc2626', marginBottom: 16 }}>{error}</div>}

      {/* Table */}
      <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                {['User', 'Role', 'Browser', 'IP Address', 'Started', 'Last Active', 'Expires', 'Action'].map(h => (
                  <th key={h} style={{ padding: '13px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e5e7eb', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: '#6b7280' }}>Loading sessions…</td></tr>
              ) : sessions.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: 40, textAlign: 'center' }}>
                    <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
                    <div style={{ color: '#6b7280' }}>No active sessions found.</div>
                  </td>
                </tr>
              ) : sessions.map(s => {
                const isAdmin = ['admin', 'super_admin', 'manager'].includes(s.user?.role);
                return (
                  <tr key={s.id} style={{ borderBottom: '1px solid #f3f4f6', background: isAdmin ? '#fff7f7' : '#fff' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                    onMouseLeave={e => e.currentTarget.style.background = isAdmin ? '#fff7f7' : '#fff'}
                  >
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 34, height: 34, background: isAdmin ? '#fecaca' : '#dbeafe', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: isAdmin ? '#b91c1c' : '#1d4ed8', fontSize: 12, flexShrink: 0 }}>
                          {s.user?.firstName?.[0]}{s.user?.lastName?.[0]}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, color: '#1f2937', fontSize: 13 }}>{s.user?.firstName} {s.user?.lastName}</div>
                          <div style={{ color: '#6b7280', fontSize: 11 }}>{s.user?.email}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      <span style={{ background: isAdmin ? '#fecaca' : '#dbeafe', color: isAdmin ? '#b91c1c' : '#1d4ed8', padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600 }}>
                        {s.user?.role}
                      </span>
                    </td>
                    <td style={{ padding: '14px 16px', color: '#374151', fontSize: 13 }}>
                      {parseUA(s.userAgent)}
                    </td>
                    <td style={{ padding: '14px 16px', fontFamily: 'monospace', color: '#374151', fontSize: 12 }}>
                      {s.ipAddress || '—'}
                    </td>
                    <td style={{ padding: '14px 16px', color: '#6b7280', fontSize: 12, whiteSpace: 'nowrap' }}>
                      {fmtDate(s.createdAt)}
                    </td>
                    <td style={{ padding: '14px 16px', color: '#374151', fontSize: 12, whiteSpace: 'nowrap' }}>
                      {fmtDate(s.lastAccessedAt)}
                    </td>
                    <td style={{ padding: '14px 16px', color: '#6b7280', fontSize: 12, whiteSpace: 'nowrap' }}>
                      {fmtDate(s.expiresAt)}
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      <button
                        onClick={() => handleTerminate(s.id)}
                        disabled={terminating === s.id}
                        style={{ background: '#fef2f2', color: '#ef4444', border: '1px solid #fecaca', padding: '5px 12px', borderRadius: 6, cursor: terminating === s.id ? 'not-allowed' : 'pointer', fontSize: 12, fontWeight: 600 }}
                      >
                        {terminating === s.id ? '…' : 'Terminate'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, padding: '16px', borderTop: '1px solid #e5e7eb' }}>
            <button onClick={() => fetchSessions(pagination.page - 1)} disabled={pagination.page <= 1} style={{ padding: '6px 14px', border: '1px solid #d1d5db', borderRadius: 6, cursor: pagination.page <= 1 ? 'not-allowed' : 'pointer', background: '#fff', color: '#374151' }}>← Prev</button>
            <span style={{ color: '#6b7280', fontSize: 13 }}>Page {pagination.page} of {pagination.totalPages}</span>
            <button onClick={() => fetchSessions(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages} style={{ padding: '6px 14px', border: '1px solid #d1d5db', borderRadius: 6, cursor: pagination.page >= pagination.totalPages ? 'not-allowed' : 'pointer', background: '#fff', color: '#374151' }}>Next →</button>
          </div>
        )}
      </div>
    </div>
  );
}
