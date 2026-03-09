import React, { useState, useEffect, useCallback } from 'react';
import apiService from '../../services/api';

const Badge = ({ label, color }) => (
  <span style={{ background: color + '18', color, padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600 }}>{label}</span>
);

const actionColor = (action = '') => {
  if (action.includes('DELETE') || action.includes('REJECTED') || action.includes('DEFAULTED')) return '#ef4444';
  if (action.includes('APPROVED') || action.includes('ACTIVATED') || action.includes('CREATED')) return '#10b981';
  if (action.includes('CHANGED') || action.includes('UPDATED') || action.includes('STATUS')) return '#f59e0b';
  if (action.includes('LOGIN') || action.includes('SESSION')) return '#3b82f6';
  return '#6b7280';
};

export default function AdminAudit() {
  const [logs, setLogs]             = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [actionFilter, setAction]   = useState('');
  const [dateFrom, setDateFrom]     = useState('');
  const [dateTo, setDateTo]         = useState('');
  const [selected, setSelected]     = useState(null);

  const fetchLogs = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ action: actionFilter, dateFrom, dateTo, page, limit: 50 });
      const res = await apiService.request(`/admin/audit?${params}`);
      if (res.success) {
        setLogs(res.data.logs);
        setPagination(res.data.pagination);
        setError('');
      }
    } catch (err) {
      setError('Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [actionFilter, dateFrom, dateTo]);

  useEffect(() => { fetchLogs(1); }, [fetchLogs]);

  const exportCSV = () => {
    const headers = ['Timestamp', 'User', 'Role', 'Action', 'Resource', 'IP Address'];
    const rows = logs.map(l => [
      new Date(l.createdAt).toLocaleString(),
      l.user ? `${l.user.firstName} ${l.user.lastName} (${l.user.email})` : 'System',
      l.user?.role || '—',
      l.action,
      l.resourceType || '—',
      l.ipAddress || '—'
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `audit-logs-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  // Unique action types in current page for quick filter hints
  const uniqueActions = [...new Set(logs.map(l => l.action))].slice(0, 8);

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: '#1f2937' }}>Audit Logs</h1>
          <p style={{ margin: '4px 0 0', color: '#6b7280', fontSize: 14 }}>{pagination.total} total log entries</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={exportCSV} style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db', padding: '9px 16px', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
            📥 Export CSV
          </button>
          <button onClick={() => fetchLogs(pagination.page)} style={{ background: '#0b3d2e', color: '#c9a84c', border: 'none', padding: '9px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={actionFilter} onChange={e => setAction(e.target.value)}
          style={{ flex: 2, minWidth: 200, padding: '9px 14px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }}>
          <option value="">All Actions</option>
          <option value="USER_STATUS_CHANGED">User Status Changed</option>
          <option value="USER_ROLE_CHANGED">User Role Changed</option>
          <option value="ACCOUNT_STATUS_CHANGED">Account Status Changed</option>
          <option value="LOAN_STATUS_CHANGED">Loan Status Changed</option>
        </select>
        <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
          style={{ padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }} />
        <span style={{ color: '#9ca3af' }}>to</span>
        <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
          style={{ padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }} />
        <button onClick={() => fetchLogs(1)} style={{ background: '#0b3d2e', color: '#c9a84c', border: 'none', padding: '9px 20px', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
          Filter
        </button>
        {(actionFilter || dateFrom || dateTo) && (
          <button onClick={() => { setAction(''); setDateFrom(''); setDateTo(''); }} style={{ background: '#f3f4f6', color: '#6b7280', border: '1px solid #d1d5db', padding: '9px 14px', borderRadius: 8, cursor: 'pointer', fontSize: 13 }}>
            Clear
          </button>
        )}
      </div>

      {/* Quick action filters */}
      {uniqueActions.length > 0 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
          <span style={{ color: '#9ca3af', fontSize: 12, alignSelf: 'center' }}>Quick filter:</span>
          {uniqueActions.map(a => (
            <button key={a} onClick={() => setAction(a === actionFilter ? '' : a)}
              style={{ background: a === actionFilter ? actionColor(a) : actionColor(a) + '15', color: actionColor(a), border: `1px solid ${actionColor(a)}30`, padding: '4px 10px', borderRadius: 6, cursor: 'pointer', fontSize: 11, fontWeight: 600 }}>
              {a.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      )}

      {error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 14, color: '#dc2626', marginBottom: 16 }}>{error}</div>}

      {/* Table */}
      <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                {['Timestamp', 'User', 'Action', 'Resource', 'IP Address', 'Details'].map(h => (
                  <th key={h} style={{ padding: '13px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e5e7eb', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ padding: 40, textAlign: 'center', color: '#6b7280' }}>Loading audit logs…</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={6} style={{ padding: 40, textAlign: 'center', color: '#6b7280' }}>No audit logs found.</td></tr>
              ) : logs.map(l => (
                <tr key={l.id} style={{ borderBottom: '1px solid #f3f4f6' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                  onMouseLeave={e => e.currentTarget.style.background = '#fff'}
                >
                  <td style={{ padding: '12px 16px', color: '#6b7280', fontSize: 12, whiteSpace: 'nowrap' }}>
                    {l.createdAt ? new Date(l.createdAt).toLocaleString() : '—'}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    {l.user ? (
                      <div>
                        <div style={{ fontWeight: 600, color: '#1f2937', fontSize: 13 }}>{l.user.firstName} {l.user.lastName}</div>
                        <div style={{ color: '#6b7280', fontSize: 11 }}>{l.user.email}</div>
                        <span style={{ background: '#f3f4f6', color: '#6b7280', padding: '1px 6px', borderRadius: 4, fontSize: 10, fontWeight: 600 }}>{l.user.role}</span>
                      </div>
                    ) : (
                      <span style={{ color: '#9ca3af', fontSize: 12, fontStyle: 'italic' }}>System</span>
                    )}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <Badge label={l.action.replace(/_/g, ' ')} color={actionColor(l.action)} />
                  </td>
                  <td style={{ padding: '12px 16px', color: '#374151', fontSize: 12 }}>
                    {l.resourceType ? (
                      <div>
                        <div style={{ textTransform: 'uppercase', fontWeight: 600, fontSize: 11 }}>{l.resourceType}</div>
                        {l.resourceId && <div style={{ fontFamily: 'monospace', fontSize: 10, color: '#9ca3af' }}>{l.resourceId.substring(0, 12)}…</div>}
                      </div>
                    ) : '—'}
                  </td>
                  <td style={{ padding: '12px 16px', fontFamily: 'monospace', color: '#6b7280', fontSize: 12 }}>
                    {l.ipAddress || '—'}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    {(l.newValues || l.oldValues) && (
                      <button onClick={() => setSelected(l)} style={{ background: '#3b82f6', color: '#fff', border: 'none', padding: '4px 10px', borderRadius: 6, cursor: 'pointer', fontSize: 11, fontWeight: 600 }}>
                        View
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, padding: '16px', borderTop: '1px solid #e5e7eb' }}>
            <button onClick={() => fetchLogs(pagination.page - 1)} disabled={pagination.page <= 1} style={{ padding: '6px 14px', border: '1px solid #d1d5db', borderRadius: 6, cursor: pagination.page <= 1 ? 'not-allowed' : 'pointer', background: '#fff', color: '#374151' }}>← Prev</button>
            <span style={{ color: '#6b7280', fontSize: 13 }}>Page {pagination.page} of {pagination.totalPages}</span>
            <button onClick={() => fetchLogs(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages} style={{ padding: '6px 14px', border: '1px solid #d1d5db', borderRadius: 6, cursor: pagination.page >= pagination.totalPages ? 'not-allowed' : 'pointer', background: '#fff', color: '#374151' }}>Next →</button>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selected && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 560, maxHeight: '85vh', overflow: 'auto' }}>
            <div style={{ padding: '24px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Log Entry Details</h2>
              <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: '#6b7280' }}>×</button>
            </div>
            <div style={{ padding: 24 }}>
              <Badge label={selected.action.replace(/_/g, ' ')} color={actionColor(selected.action)} />
              <div style={{ marginTop: 16 }}>
                {[
                  { label: 'Timestamp', value: selected.createdAt ? new Date(selected.createdAt).toLocaleString() : '—' },
                  { label: 'User', value: selected.user ? `${selected.user.firstName} ${selected.user.lastName}` : 'System' },
                  { label: 'Email', value: selected.user?.email || '—' },
                  { label: 'Role', value: selected.user?.role || '—' },
                  { label: 'Resource Type', value: selected.resourceType || '—' },
                  { label: 'Resource ID', value: selected.resourceId || '—' },
                  { label: 'IP Address', value: selected.ipAddress || '—' },
                ].map(row => (
                  <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f3f4f6' }}>
                    <span style={{ color: '#6b7280', fontSize: 13 }}>{row.label}</span>
                    <span style={{ fontWeight: 600, color: '#1f2937', fontSize: 13, fontFamily: row.label.includes('ID') ? 'monospace' : 'inherit' }}>{row.value}</span>
                  </div>
                ))}
              </div>
              {selected.newValues && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ fontWeight: 600, fontSize: 13, color: '#374151', marginBottom: 8 }}>Changes Made</div>
                  <pre style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: 14, fontSize: 12, overflow: 'auto', color: '#1f2937', margin: 0 }}>
                    {JSON.stringify(selected.newValues, null, 2)}
                  </pre>
                </div>
              )}
              {selected.oldValues && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontWeight: 600, fontSize: 13, color: '#374151', marginBottom: 8 }}>Previous Values</div>
                  <pre style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 14, fontSize: 12, overflow: 'auto', color: '#1f2937', margin: 0 }}>
                    {JSON.stringify(selected.oldValues, null, 2)}
                  </pre>
                </div>
              )}
              <button onClick={() => setSelected(null)} style={{ width: '100%', marginTop: 20, background: '#f3f4f6', color: '#374151', border: 'none', padding: '10px', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
