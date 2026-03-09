import React, { useState, useEffect, useCallback } from 'react';
import apiService from '../../services/api';

const Badge = ({ label, color }) => (
  <span style={{ background: color + '18', color, padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600 }}>{label}</span>
);

const typeColors  = { deposit: '#10b981', withdrawal: '#ef4444', transfer: '#3b82f6', payment: '#f59e0b', fee: '#8b5cf6' };
const statusColors = { completed: '#10b981', pending: '#f59e0b', failed: '#ef4444', cancelled: '#6b7280' };
const fmtCurrency = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n || 0);

export default function AdminTransactions() {
  const [txs, setTxs]             = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [search, setSearch]       = useState('');
  const [statusFilter, setStatus] = useState('');
  const [typeFilter, setType]     = useState('');
  const [dateFrom, setDateFrom]   = useState('');
  const [dateTo, setDateTo]       = useState('');
  const [selected, setSelected]   = useState(null);

  const fetchTxs = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        search, status: statusFilter, type: typeFilter,
        dateFrom, dateTo, page, limit: 20
      });
      const res = await apiService.request(`/admin/transactions?${params}`);
      if (res.success) {
        setTxs(res.data.transactions);
        setPagination(res.data.pagination);
        setError('');
      }
    } catch (err) {
      setError('Failed to load transactions.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, typeFilter, dateFrom, dateTo]);

  useEffect(() => { fetchTxs(1); }, [fetchTxs]);

  const exportCSV = () => {
    const headers = ['Reference', 'Type', 'Amount', 'Status', 'From', 'To', 'Date'];
    const rows = txs.map(t => [
      t.referenceNumber || t.id,
      t.type, t.amount,
      t.status,
      t.fromAccount ? `${t.fromAccount.user?.email} (${t.fromAccount.accountNumber})` : '—',
      t.toAccount   ? `${t.toAccount.user?.email} (${t.toAccount.accountNumber})`   : '—',
      new Date(t.createdAt).toLocaleString()
    ]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `transactions-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  // Summary stats from current page
  const totalVolume = txs.reduce((s, t) => s + t.amount, 0);
  const completedCount = txs.filter(t => t.status === 'completed').length;
  const pendingCount   = txs.filter(t => t.status === 'pending').length;

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: '#1f2937' }}>Transaction Management</h1>
          <p style={{ margin: '4px 0 0', color: '#6b7280', fontSize: 14 }}>{pagination.total} total transactions</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={exportCSV} style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db', padding: '9px 16px', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
            📥 Export CSV
          </button>
          <button onClick={() => fetchTxs(pagination.page)} style={{ background: '#0b3d2e', color: '#c9a84c', border: 'none', padding: '9px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16, marginBottom: 24 }}>
        {[
          { label: 'Total (this page)', value: fmtCurrency(totalVolume), color: '#3b82f6' },
          { label: 'Completed', value: completedCount, color: '#10b981' },
          { label: 'Pending', value: pendingCount, color: '#f59e0b' },
          { label: 'Failed', value: txs.filter(t => t.status === 'failed').length, color: '#ef4444' },
        ].map(c => (
          <div key={c.label} style={{ background: '#fff', borderRadius: 10, padding: '16px', border: '1px solid #e5e7eb', borderLeft: `4px solid ${c.color}` }}>
            <div style={{ color: '#6b7280', fontSize: 12, marginBottom: 6 }}>{c.label}</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#1f2937' }}>{c.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center' }}>
        <input placeholder="Search reference or email…" value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && fetchTxs(1)}
          style={{ flex: 2, minWidth: 180, padding: '9px 14px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }} />
        <select value={statusFilter} onChange={e => setStatus(e.target.value)}
          style={{ flex: 1, minWidth: 130, padding: '9px 14px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }}>
          <option value="">All Status</option>
          <option value="completed">Completed</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select value={typeFilter} onChange={e => setType(e.target.value)}
          style={{ flex: 1, minWidth: 130, padding: '9px 14px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }}>
          <option value="">All Types</option>
          <option value="deposit">Deposit</option>
          <option value="withdrawal">Withdrawal</option>
          <option value="transfer">Transfer</option>
          <option value="payment">Payment</option>
          <option value="fee">Fee</option>
        </select>
        <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
          style={{ padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }} />
        <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
          style={{ padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }} />
        <button onClick={() => fetchTxs(1)} style={{ background: '#0b3d2e', color: '#c9a84c', border: 'none', padding: '9px 20px', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
          Search
        </button>
      </div>

      {error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 14, color: '#dc2626', marginBottom: 16 }}>{error}</div>}

      {/* Table */}
      <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                {['Reference', 'Type', 'Amount', 'From', 'To', 'Status', 'Date', 'Actions'].map(h => (
                  <th key={h} style={{ padding: '13px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e5e7eb', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: '#6b7280' }}>Loading transactions…</td></tr>
              ) : txs.length === 0 ? (
                <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: '#6b7280' }}>No transactions found.</td></tr>
              ) : txs.map(t => (
                <tr key={t.id} style={{ borderBottom: '1px solid #f3f4f6' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                  onMouseLeave={e => e.currentTarget.style.background = '#fff'}
                >
                  <td style={{ padding: '14px 16px', fontFamily: 'monospace', fontSize: 12, color: '#6b7280' }}>
                    {(t.referenceNumber || t.id || '').substring(0, 16)}…
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <Badge label={t.type} color={typeColors[t.type] || '#6b7280'} />
                  </td>
                  <td style={{ padding: '14px 16px', fontWeight: 700, color: t.type === 'deposit' ? '#10b981' : '#1f2937', fontSize: 14 }}>
                    {t.type === 'deposit' ? '+' : t.type === 'withdrawal' ? '-' : ''}{fmtCurrency(t.amount)}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    {t.fromAccount ? (
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#1f2937' }}>{t.fromAccount.user?.firstName} {t.fromAccount.user?.lastName}</div>
                        <div style={{ fontSize: 11, color: '#6b7280', fontFamily: 'monospace' }}>{t.fromAccount.accountNumber}</div>
                      </div>
                    ) : <span style={{ color: '#9ca3af', fontSize: 12 }}>—</span>}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    {t.toAccount ? (
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#1f2937' }}>{t.toAccount.user?.firstName} {t.toAccount.user?.lastName}</div>
                        <div style={{ fontSize: 11, color: '#6b7280', fontFamily: 'monospace' }}>{t.toAccount.accountNumber}</div>
                      </div>
                    ) : <span style={{ color: '#9ca3af', fontSize: 12 }}>—</span>}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <Badge label={t.status} color={statusColors[t.status] || '#6b7280'} />
                  </td>
                  <td style={{ padding: '14px 16px', color: '#6b7280', fontSize: 12, whiteSpace: 'nowrap' }}>
                    {t.createdAt ? new Date(t.createdAt).toLocaleString() : '—'}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <button onClick={() => setSelected(t)} style={{ background: '#3b82f6', color: '#fff', border: 'none', padding: '5px 12px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>View</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, padding: '16px', borderTop: '1px solid #e5e7eb' }}>
            <button onClick={() => fetchTxs(pagination.page - 1)} disabled={pagination.page <= 1} style={{ padding: '6px 14px', border: '1px solid #d1d5db', borderRadius: 6, cursor: pagination.page <= 1 ? 'not-allowed' : 'pointer', background: '#fff', color: '#374151' }}>← Prev</button>
            <span style={{ color: '#6b7280', fontSize: 13 }}>Page {pagination.page} of {pagination.totalPages}</span>
            <button onClick={() => fetchTxs(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages} style={{ padding: '6px 14px', border: '1px solid #d1d5db', borderRadius: 6, cursor: pagination.page >= pagination.totalPages ? 'not-allowed' : 'pointer', background: '#fff', color: '#374151' }}>Next →</button>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selected && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 560, maxHeight: '85vh', overflow: 'auto' }}>
            <div style={{ padding: '24px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Transaction Details</h2>
              <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: '#6b7280' }}>×</button>
            </div>
            <div style={{ padding: 24 }}>
              <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
                <Badge label={selected.type} color={typeColors[selected.type] || '#6b7280'} />
                <Badge label={selected.status} color={statusColors[selected.status] || '#6b7280'} />
              </div>
              {[
                { label: 'Reference', value: selected.referenceNumber || selected.id },
                { label: 'Amount', value: fmtCurrency(selected.amount) },
                { label: 'Currency', value: selected.currency || 'USD' },
                { label: 'Category', value: selected.category || '—' },
                { label: 'Description', value: selected.description || '—' },
                { label: 'From Account', value: selected.fromAccount ? `${selected.fromAccount.accountNumber} (${selected.fromAccount.user?.email})` : '—' },
                { label: 'To Account', value: selected.toAccount ? `${selected.toAccount.accountNumber} (${selected.toAccount.user?.email})` : '—' },
                { label: 'Created', value: selected.createdAt ? new Date(selected.createdAt).toLocaleString() : '—' },
                { label: 'Completed', value: selected.completedAt ? new Date(selected.completedAt).toLocaleString() : '—' },
              ].map(row => (
                <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f3f4f6' }}>
                  <span style={{ color: '#6b7280', fontSize: 13 }}>{row.label}</span>
                  <span style={{ fontWeight: 600, color: '#1f2937', fontSize: 13, maxWidth: '60%', textAlign: 'right', wordBreak: 'break-all' }}>{row.value}</span>
                </div>
              ))}
              <button onClick={() => setSelected(null)} style={{ width: '100%', marginTop: 20, background: '#f3f4f6', color: '#374151', border: 'none', padding: '10px', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
