import React, { useState, useEffect, useCallback } from 'react';
import apiService from '../../services/api';

const Badge = ({ label, color }) => (
  <span style={{ background: color + '18', color, padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600 }}>{label}</span>
);

const statusColors = { pending: '#f59e0b', approved: '#3b82f6', active: '#10b981', paid_off: '#6b7280', defaulted: '#ef4444', rejected: '#dc2626' };
const fmtCurrency = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n || 0);
const fmtPct = n => `${(parseFloat(n || 0) * 100).toFixed(2)}%`;

export default function AdminLoans() {
  const [loans, setLoans]           = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [search, setSearch]         = useState('');
  const [statusFilter, setStatus]   = useState('');
  const [typeFilter, setType]       = useState('');
  const [selected, setSelected]     = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchLoans = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ search, status: statusFilter, type: typeFilter, page, limit: 20 });
      const res = await apiService.request(`/admin/loans?${params}`);
      if (res.success) {
        setLoans(res.data.loans);
        setPagination(res.data.pagination);
        setError('');
      }
    } catch (err) {
      setError('Failed to load loans.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, typeFilter]);

  useEffect(() => { fetchLoans(1); }, [fetchLoans]);

  const handleStatusChange = async (loanId, newStatus) => {
    setActionLoading(true);
    try {
      const res = await apiService.request(`/admin/loans/${loanId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.success) {
        setLoans(prev => prev.map(l => l.id === loanId ? { ...l, status: newStatus } : l));
        if (selected?.id === loanId) setSelected(s => ({ ...s, status: newStatus }));
      }
    } catch (err) {
      alert('Failed to update loan status.');
    } finally {
      setActionLoading(false);
    }
  };

  const pendingLoans = loans.filter(l => l.status === 'pending');
  const totalPortfolio = loans.filter(l => l.status === 'active').reduce((s, l) => s + l.balance, 0);

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: '#1f2937' }}>Loan Management</h1>
          <p style={{ margin: '4px 0 0', color: '#6b7280', fontSize: 14 }}>
            {pagination.total} total loans
            {pendingLoans.length > 0 && <span style={{ marginLeft: 8, background: '#fef3c7', color: '#b45309', padding: '2px 8px', borderRadius: 12, fontSize: 12, fontWeight: 600 }}>⚠️ {pendingLoans.length} pending approval</span>}
          </p>
        </div>
        <button onClick={() => fetchLoans(pagination.page)} style={{ background: '#0b3d2e', color: '#c9a84c', border: 'none', padding: '9px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
          ↻ Refresh
        </button>
      </div>

      {/* Summary cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16, marginBottom: 24 }}>
        {[
          { label: 'Pending Approval', value: pendingLoans.length, color: '#f59e0b' },
          { label: 'Active Loans', value: loans.filter(l => l.status === 'active').length, color: '#10b981' },
          { label: 'Active Portfolio', value: fmtCurrency(totalPortfolio), color: '#3b82f6' },
          { label: 'Defaulted', value: loans.filter(l => l.status === 'defaulted').length, color: '#ef4444' },
        ].map(c => (
          <div key={c.label} style={{ background: '#fff', borderRadius: 10, padding: '16px', border: '1px solid #e5e7eb', borderLeft: `4px solid ${c.color}` }}>
            <div style={{ color: '#6b7280', fontSize: 12, marginBottom: 6 }}>{c.label}</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#1f2937' }}>{c.value}</div>
          </div>
        ))}
      </div>

      {/* Pending approvals alert */}
      {pendingLoans.length > 0 && (
        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '16px 20px', marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ color: '#92400e', fontWeight: 600 }}>⚠️ {pendingLoans.length} loan application(s) awaiting your review</span>
          <button onClick={() => setStatus('pending')} style={{ background: '#f59e0b', color: '#fff', border: 'none', padding: '6px 16px', borderRadius: 6, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>View Pending</button>
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        <input placeholder="Search applicant name or email…" value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && fetchLoans(1)}
          style={{ flex: 2, minWidth: 200, padding: '9px 14px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }} />
        <select value={statusFilter} onChange={e => setStatus(e.target.value)}
          style={{ flex: 1, minWidth: 140, padding: '9px 14px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }}>
          <option value="">All Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="active">Active</option>
          <option value="paid_off">Paid Off</option>
          <option value="defaulted">Defaulted</option>
          <option value="rejected">Rejected</option>
        </select>
        <select value={typeFilter} onChange={e => setType(e.target.value)}
          style={{ flex: 1, minWidth: 140, padding: '9px 14px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 }}>
          <option value="">All Types</option>
          <option value="mortgage">Mortgage</option>
          <option value="auto">Auto</option>
          <option value="personal">Personal</option>
          <option value="business">Business</option>
          <option value="student">Student</option>
        </select>
        <button onClick={() => fetchLoans(1)} style={{ background: '#0b3d2e', color: '#c9a84c', border: 'none', padding: '9px 20px', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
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
                {['Applicant', 'Type', 'Amount', 'Balance', 'Rate', 'Term', 'Monthly', 'Status', 'Applied', 'Actions'].map(h => (
                  <th key={h} style={{ padding: '13px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e5e7eb', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10} style={{ padding: 40, textAlign: 'center', color: '#6b7280' }}>Loading loans…</td></tr>
              ) : loans.length === 0 ? (
                <tr><td colSpan={10} style={{ padding: 40, textAlign: 'center', color: '#6b7280' }}>No loans found.</td></tr>
              ) : loans.map(l => (
                <tr key={l.id} style={{ borderBottom: '1px solid #f3f4f6', background: l.status === 'pending' ? '#fffbeb' : '#fff' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                  onMouseLeave={e => e.currentTarget.style.background = l.status === 'pending' ? '#fffbeb' : '#fff'}
                >
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ fontWeight: 600, color: '#1f2937', fontSize: 14 }}>{l.user?.firstName} {l.user?.lastName}</div>
                    <div style={{ color: '#6b7280', fontSize: 12 }}>{l.user?.email}</div>
                  </td>
                  <td style={{ padding: '14px 16px', color: '#374151', fontSize: 13, textTransform: 'capitalize' }}>{l.loanType}</td>
                  <td style={{ padding: '14px 16px', fontWeight: 700, color: '#1f2937', fontSize: 14 }}>{fmtCurrency(l.amount)}</td>
                  <td style={{ padding: '14px 16px', color: '#374151', fontSize: 13 }}>{fmtCurrency(l.balance)}</td>
                  <td style={{ padding: '14px 16px', color: '#374151', fontSize: 13 }}>{fmtPct(l.interestRate)}</td>
                  <td style={{ padding: '14px 16px', color: '#374151', fontSize: 13 }}>{l.termMonths}mo</td>
                  <td style={{ padding: '14px 16px', color: '#374151', fontSize: 13 }}>{fmtCurrency(l.monthlyPayment)}</td>
                  <td style={{ padding: '14px 16px' }}>
                    <Badge label={l.status} color={statusColors[l.status] || '#6b7280'} />
                  </td>
                  <td style={{ padding: '14px 16px', color: '#6b7280', fontSize: 12, whiteSpace: 'nowrap' }}>
                    {l.applicationDate ? new Date(l.applicationDate).toLocaleDateString() : '—'}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button onClick={() => setSelected(l)} style={{ background: '#3b82f6', color: '#fff', border: 'none', padding: '5px 10px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>View</button>
                      {l.status === 'pending' && (
                        <>
                          <button onClick={() => handleStatusChange(l.id, 'approved')} disabled={actionLoading}
                            style={{ background: '#10b981', color: '#fff', border: 'none', padding: '5px 10px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>Approve</button>
                          <button onClick={() => handleStatusChange(l.id, 'rejected')} disabled={actionLoading}
                            style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '5px 10px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>Reject</button>
                        </>
                      )}
                      {l.status === 'approved' && (
                        <button onClick={() => handleStatusChange(l.id, 'active')} disabled={actionLoading}
                          style={{ background: '#10b981', color: '#fff', border: 'none', padding: '5px 10px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>Activate</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, padding: '16px', borderTop: '1px solid #e5e7eb' }}>
            <button onClick={() => fetchLoans(pagination.page - 1)} disabled={pagination.page <= 1} style={{ padding: '6px 14px', border: '1px solid #d1d5db', borderRadius: 6, cursor: pagination.page <= 1 ? 'not-allowed' : 'pointer', background: '#fff', color: '#374151' }}>← Prev</button>
            <span style={{ color: '#6b7280', fontSize: 13 }}>Page {pagination.page} of {pagination.totalPages}</span>
            <button onClick={() => fetchLoans(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages} style={{ padding: '6px 14px', border: '1px solid #d1d5db', borderRadius: 6, cursor: pagination.page >= pagination.totalPages ? 'not-allowed' : 'pointer', background: '#fff', color: '#374151' }}>Next →</button>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selected && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 560, maxHeight: '85vh', overflow: 'auto' }}>
            <div style={{ padding: '24px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Loan Details</h2>
                <Badge label={selected.status} color={statusColors[selected.status] || '#6b7280'} />
              </div>
              <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: '#6b7280' }}>×</button>
            </div>
            <div style={{ padding: 24 }}>
              {[
                { label: 'Applicant', value: `${selected.user?.firstName} ${selected.user?.lastName}` },
                { label: 'Email', value: selected.user?.email },
                { label: 'Loan Type', value: selected.loanType },
                { label: 'Principal Amount', value: fmtCurrency(selected.amount) },
                { label: 'Outstanding Balance', value: fmtCurrency(selected.balance) },
                { label: 'Interest Rate', value: fmtPct(selected.interestRate) },
                { label: 'Term', value: `${selected.termMonths} months` },
                { label: 'Monthly Payment', value: fmtCurrency(selected.monthlyPayment) },
                { label: 'Purpose', value: selected.purpose || '—' },
                { label: 'Applied', value: selected.applicationDate ? new Date(selected.applicationDate).toLocaleString() : '—' },
                { label: 'Approved', value: selected.approvedDate ? new Date(selected.approvedDate).toLocaleString() : '—' },
                { label: 'Matures', value: selected.maturityDate ? new Date(selected.maturityDate).toLocaleDateString() : '—' },
              ].map(row => (
                <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f3f4f6' }}>
                  <span style={{ color: '#6b7280', fontSize: 13 }}>{row.label}</span>
                  <span style={{ fontWeight: 600, color: '#1f2937', fontSize: 13 }}>{row.value}</span>
                </div>
              ))}

              {/* Action buttons based on status */}
              <div style={{ display: 'flex', gap: 8, marginTop: 20, flexWrap: 'wrap' }}>
                {selected.status === 'pending' && (
                  <>
                    <button onClick={() => handleStatusChange(selected.id, 'approved')} disabled={actionLoading}
                      style={{ flex: 1, background: '#10b981', color: '#fff', border: 'none', padding: '10px', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
                      ✓ Approve
                    </button>
                    <button onClick={() => handleStatusChange(selected.id, 'rejected')} disabled={actionLoading}
                      style={{ flex: 1, background: '#ef4444', color: '#fff', border: 'none', padding: '10px', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
                      ✗ Reject
                    </button>
                  </>
                )}
                {selected.status === 'approved' && (
                  <button onClick={() => handleStatusChange(selected.id, 'active')} disabled={actionLoading}
                    style={{ flex: 1, background: '#10b981', color: '#fff', border: 'none', padding: '10px', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
                    Activate Loan
                  </button>
                )}
                <button onClick={() => setSelected(null)}
                  style={{ flex: 1, background: '#f3f4f6', color: '#374151', border: 'none', padding: '10px', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
