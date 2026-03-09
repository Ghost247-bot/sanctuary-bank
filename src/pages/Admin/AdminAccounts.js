import React, { useState, useEffect, useCallback, useRef } from 'react';
import apiService from '../../services/api';

const Badge = ({ label, color }) => (
  <span style={{ background: color + '18', color, padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600 }}>{label}</span>
);

const statusColors = { active: '#10b981', frozen: '#f59e0b', closed: '#ef4444' };
const fmtCurrency  = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n || 0);

const inputStyle = {
  width: '100%', padding: '9px 12px', border: '1px solid #d1d5db',
  borderRadius: 8, fontSize: 14, boxSizing: 'border-box', outline: 'none',
};
const selectStyle = { ...inputStyle, background: '#fff' };

const Field = ({ label, children }) => (
  <div style={{ marginBottom: 14 }}>
    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>{label}</label>
    {children}
  </div>
);

// ── Create Account Modal ───────────────────────────────────────────────────────
function CreateAccountModal({ onClose, onSaved }) {
  const [accountTypes, setAccountTypes] = useState([]);
  const [users, setUsers]               = useState([]);
  const [userSearch, setUserSearch]     = useState('');
  const [form, setForm] = useState({
    userId: '', accountTypeCode: '', nickname: '',
    initialBalance: '0', status: 'active', isPrimary: false,
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr]       = useState('');

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    apiService.getAccountTypes().then(r => { if (r.success) setAccountTypes(r.data.accountTypes || []); });
  }, []);

  useEffect(() => {
    if (userSearch.length < 2) { setUsers([]); return; }
    const t = setTimeout(async () => {
      const r = await apiService.request(`/admin/users?search=${encodeURIComponent(userSearch)}&limit=8`);
      if (r.success) setUsers(r.data.users || []);
    }, 300);
    return () => clearTimeout(t);
  }, [userSearch]);

  const handleSubmit = async e => {
    e.preventDefault();
    if (!form.userId) { setErr('Please select a user.'); return; }
    if (!form.accountTypeCode) { setErr('Please select an account type.'); return; }
    setSaving(true); setErr('');
    try {
      const res = await apiService.createAccount({
        ...form,
        initialBalance: parseFloat(form.initialBalance) || 0,
      });
      if (res.success) { onSaved(); onClose(); }
      else setErr(res.message || 'Failed to create account.');
    } catch (e) { setErr(e.message || 'Failed to create account.'); }
    finally { setSaving(false); }
  };

  return (
    <div style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.55)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:2000,padding:20 }}>
      <div style={{ background:'#fff',borderRadius:16,width:'100%',maxWidth:500,maxHeight:'90vh',overflow:'auto',boxShadow:'0 20px 60px rgba(0,0,0,0.3)' }}>
        <div style={{ padding:'22px 24px',borderBottom:'1px solid #e5e7eb',display:'flex',justifyContent:'space-between',alignItems:'center',position:'sticky',top:0,background:'#fff',zIndex:1 }}>
          <h2 style={{ margin:0,fontSize:18,fontWeight:700,color:'#1f2937' }}>➕ Create Account</h2>
          <button onClick={onClose} style={{ background:'none',border:'none',fontSize:22,cursor:'pointer',color:'#6b7280' }}>×</button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding:24 }}>
          {err && <div style={{ background:'#fef2f2',border:'1px solid #fecaca',borderRadius:8,padding:'10px 14px',color:'#dc2626',fontSize:13,marginBottom:16 }}>{err}</div>}

          <Field label="Search & Select User *">
            <input style={inputStyle} placeholder="Type name or email…" value={userSearch} onChange={e => setUserSearch(e.target.value)} />
            {users.length > 0 && (
              <div style={{ border:'1px solid #e5e7eb',borderRadius:8,marginTop:4,overflow:'hidden',boxShadow:'0 4px 12px rgba(0,0,0,0.08)' }}>
                {users.map(u => (
                  <div key={u.id} onClick={() => { set('userId', u.id); setUserSearch(`${u.firstName} ${u.lastName} (${u.email})`); setUsers([]); }}
                    style={{ padding:'10px 14px',cursor:'pointer',borderBottom:'1px solid #f3f4f6',fontSize:13 }}
                    onMouseEnter={e=>e.currentTarget.style.background='#f9fafb'}
                    onMouseLeave={e=>e.currentTarget.style.background='#fff'}>
                    <span style={{ fontWeight:600 }}>{u.firstName} {u.lastName}</span>
                    <span style={{ color:'#6b7280',marginLeft:8 }}>{u.email}</span>
                  </div>
                ))}
              </div>
            )}
            {form.userId && <div style={{ fontSize:11,color:'#10b981',marginTop:4 }}>✓ User selected</div>}
          </Field>

          <Field label="Account Type *">
            <select style={selectStyle} value={form.accountTypeCode} onChange={e => set('accountTypeCode', e.target.value)} required>
              <option value="">— Select type —</option>
              {accountTypes.map(t => (
                <option key={t.code} value={t.code}>{t.name}</option>
              ))}
            </select>
          </Field>

          <Field label="Nickname (optional)">
            <input style={inputStyle} value={form.nickname} onChange={e => set('nickname', e.target.value)} placeholder="e.g. My Savings" />
          </Field>

          <Field label="Initial Balance ($)">
            <input style={inputStyle} type="number" min="0" step="0.01" value={form.initialBalance} onChange={e => set('initialBalance', e.target.value)} />
          </Field>

          <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:14 }}>
            <Field label="Status">
              <select style={selectStyle} value={form.status} onChange={e => set('status', e.target.value)}>
                <option value="active">Active</option>
                <option value="frozen">Frozen</option>
                <option value="closed">Closed</option>
              </select>
            </Field>
            <Field label="Primary Account">
              <div style={{ display:'flex',gap:8,marginTop:2 }}>
                {[{v:true,l:'Yes'},{v:false,l:'No'}].map(o=>(
                  <button key={String(o.v)} type="button" onClick={()=>set('isPrimary',o.v)}
                    style={{ flex:1,padding:'8px',border:`2px solid ${form.isPrimary===o.v?'#3b82f6':'#e5e7eb'}`,borderRadius:8,background:form.isPrimary===o.v?'#eff6ff':'#fff',color:form.isPrimary===o.v?'#3b82f6':'#6b7280',fontWeight:600,fontSize:13,cursor:'pointer' }}>
                    {o.l}
                  </button>
                ))}
              </div>
            </Field>
          </div>

          <div style={{ display:'flex',gap:10,marginTop:20 }}>
            <button type="submit" disabled={saving}
              style={{ flex:1,background:'#0b3d2e',color:'#c9a84c',border:'none',padding:'11px',borderRadius:8,cursor:'pointer',fontWeight:700,fontSize:14 }}>
              {saving ? 'Creating…' : 'Create Account'}
            </button>
            <button type="button" onClick={onClose}
              style={{ flex:1,background:'#f3f4f6',color:'#374151',border:'none',padding:'11px',borderRadius:8,cursor:'pointer',fontWeight:600,fontSize:14 }}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Edit Account Modal ─────────────────────────────────────────────────────────
function EditAccountModal({ account, onClose, onSaved }) {
  const [form, setForm] = useState({
    nickname:         account.nickname         || '',
    balance:          account.balance          ?? '',
    availableBalance: account.availableBalance ?? '',
    status:           account.status           || 'active',
    isPrimary:        account.isPrimary        || false,
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr]       = useState('');

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async e => {
    e.preventDefault();
    setSaving(true); setErr('');
    try {
      const res = await apiService.updateAccount(account.id, {
        ...form,
        balance:          parseFloat(form.balance),
        availableBalance: parseFloat(form.availableBalance),
      });
      if (res.success) { onSaved(); onClose(); }
      else setErr(res.message || 'Update failed.');
    } catch (e) { setErr(e.message || 'Update failed.'); }
    finally { setSaving(false); }
  };

  return (
    <div style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.55)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:2000,padding:20 }}>
      <div style={{ background:'#fff',borderRadius:16,width:'100%',maxWidth:480,maxHeight:'90vh',overflow:'auto',boxShadow:'0 20px 60px rgba(0,0,0,0.3)' }}>
        <div style={{ padding:'22px 24px',borderBottom:'1px solid #e5e7eb',display:'flex',justifyContent:'space-between',alignItems:'center',position:'sticky',top:0,background:'#fff',zIndex:1 }}>
          <div>
            <h2 style={{ margin:0,fontSize:18,fontWeight:700,color:'#1f2937' }}>✏️ Edit Account</h2>
            <div style={{ fontSize:12,color:'#6b7280',marginTop:2,fontFamily:'monospace' }}>{account.accountNumber}</div>
          </div>
          <button onClick={onClose} style={{ background:'none',border:'none',fontSize:22,cursor:'pointer',color:'#6b7280' }}>×</button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding:24 }}>
          {err && <div style={{ background:'#fef2f2',border:'1px solid #fecaca',borderRadius:8,padding:'10px 14px',color:'#dc2626',fontSize:13,marginBottom:16 }}>{err}</div>}

          <div style={{ background:'#f9fafb',borderRadius:8,padding:'12px 16px',marginBottom:18,fontSize:13 }}>
            <div style={{ fontWeight:600,color:'#1f2937' }}>{account.user?.firstName} {account.user?.lastName}</div>
            <div style={{ color:'#6b7280' }}>{account.user?.email} · {account.accountType}</div>
          </div>

          <Field label="Nickname">
            <input style={inputStyle} value={form.nickname} onChange={e=>set('nickname',e.target.value)} placeholder="e.g. My Savings" />
          </Field>

          <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:14 }}>
            <Field label="Balance ($)">
              <input style={inputStyle} type="number" step="0.01" value={form.balance} onChange={e=>set('balance',e.target.value)} />
            </Field>
            <Field label="Available Balance ($)">
              <input style={inputStyle} type="number" step="0.01" value={form.availableBalance} onChange={e=>set('availableBalance',e.target.value)} />
            </Field>
          </div>

          <Field label="Status">
            <div style={{ display:'flex',gap:8 }}>
              {['active','frozen','closed'].map(s=>(
                <button key={s} type="button" onClick={()=>set('status',s)}
                  style={{ flex:1,padding:'9px',border:`2px solid ${form.status===s?statusColors[s]:'#e5e7eb'}`,borderRadius:8,background:form.status===s?statusColors[s]+'15':'#fff',color:form.status===s?statusColors[s]:'#6b7280',fontWeight:600,fontSize:13,cursor:'pointer',textTransform:'capitalize' }}>
                  {s}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Primary Account">
            <div style={{ display:'flex',gap:8 }}>
              {[{v:true,l:'Yes'},{v:false,l:'No'}].map(o=>(
                <button key={String(o.v)} type="button" onClick={()=>set('isPrimary',o.v)}
                  style={{ flex:1,padding:'8px',border:`2px solid ${form.isPrimary===o.v?'#3b82f6':'#e5e7eb'}`,borderRadius:8,background:form.isPrimary===o.v?'#eff6ff':'#fff',color:form.isPrimary===o.v?'#3b82f6':'#6b7280',fontWeight:600,fontSize:13,cursor:'pointer' }}>
                  {o.l}
                </button>
              ))}
            </div>
          </Field>

          <div style={{ display:'flex',gap:10,marginTop:20 }}>
            <button type="submit" disabled={saving}
              style={{ flex:1,background:'#0b3d2e',color:'#c9a84c',border:'none',padding:'11px',borderRadius:8,cursor:'pointer',fontWeight:700,fontSize:14 }}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
            <button type="button" onClick={onClose}
              style={{ flex:1,background:'#f3f4f6',color:'#374151',border:'none',padding:'11px',borderRadius:8,cursor:'pointer',fontWeight:600,fontSize:14 }}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Delete Confirmation Modal ──────────────────────────────────────────────────
function DeleteAccountModal({ account, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false);
  const [err, setErr]           = useState('');

  const handleDelete = async () => {
    setDeleting(true); setErr('');
    try {
      const res = await apiService.deleteAccount(account.id);
      if (res.success) { onDeleted(); onClose(); }
      else setErr(res.message || 'Delete failed.');
    } catch (e) { setErr(e.message || 'Delete failed.'); }
    finally { setDeleting(false); }
  };

  return (
    <div style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.55)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:2000,padding:20 }}>
      <div style={{ background:'#fff',borderRadius:16,width:'100%',maxWidth:420,boxShadow:'0 20px 60px rgba(0,0,0,0.3)',padding:32,textAlign:'center' }}>
        <div style={{ fontSize:48,marginBottom:12 }}>🗑️</div>
        <h2 style={{ margin:'0 0 8px',color:'#1f2937' }}>Delete Account?</h2>
        <p style={{ color:'#6b7280',fontSize:14,margin:'0 0 4px' }}>
          <strong style={{ fontFamily:'monospace' }}>{account.accountNumber}</strong>
        </p>
        <p style={{ color:'#6b7280',fontSize:13,margin:'0 0 4px' }}>
          {account.user?.firstName} {account.user?.lastName}
        </p>
        {parseFloat(account.balance) !== 0 && (
          <div style={{ background:'#fef3c7',border:'1px solid #fde68a',borderRadius:8,padding:'10px 14px',color:'#92400e',fontSize:13,margin:'12px 0',textAlign:'left' }}>
            ⚠️ This account has a balance of <strong>{fmtCurrency(account.balance)}</strong>. Zero it out before deleting.
          </div>
        )}
        <p style={{ color:'#9ca3af',fontSize:12,margin:'0 0 24px' }}>This action cannot be undone.</p>
        {err && <div style={{ background:'#fef2f2',border:'1px solid #fecaca',borderRadius:8,padding:'10px 14px',color:'#dc2626',fontSize:13,marginBottom:16 }}>{err}</div>}
        <div style={{ display:'flex',gap:10 }}>
          <button onClick={handleDelete} disabled={deleting || parseFloat(account.balance) !== 0}
            style={{ flex:1,background: parseFloat(account.balance)!==0?'#d1d5db':'#ef4444',color:'#fff',border:'none',padding:'11px',borderRadius:8,cursor:parseFloat(account.balance)!==0?'not-allowed':'pointer',fontWeight:700,fontSize:14 }}>
            {deleting ? 'Deleting…' : 'Yes, Delete'}
          </button>
          <button onClick={onClose}
            style={{ flex:1,background:'#f3f4f6',color:'#374151',border:'none',padding:'11px',borderRadius:8,cursor:'pointer',fontWeight:600,fontSize:14 }}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminAccounts() {
  const [accounts, setAccounts]     = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [search, setSearch]         = useState('');
  const [statusFilter, setStatus]   = useState('');

  const [showCreate, setShowCreate]       = useState(false);
  const [editAccount, setEditAccount]     = useState(null);
  const [deleteAccount, setDeleteAccount] = useState(null);
  const [toast, setToast]                 = useState('');

  const showToast = msg => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const searchRef   = useRef(search);
  const statusRef   = useRef(statusFilter);
  const fetchingRef = useRef(false);
  searchRef.current  = search;
  statusRef.current  = statusFilter;

  const fetchAccounts = useCallback(async (page = 1) => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    setLoading(true);
    try {
      const res = await apiService.request(
        `/admin/accounts?search=${encodeURIComponent(searchRef.current)}&status=${statusRef.current}&page=${page}&limit=20`
      );
      if (res.success) { setAccounts(res.data.accounts); setPagination(res.data.pagination); setError(''); }
    } catch (err) {
      if (err?.status !== 429) setError('Failed to load accounts.');
    } finally {
      setLoading(false);
      fetchingRef.current = false;
    }
  }, []); // stable — reads from refs

  // Debounce filter/search changes
  useEffect(() => {
    const t = setTimeout(() => fetchAccounts(1), 400);
    return () => clearTimeout(t);
  }, [search, statusFilter, fetchAccounts]);

  // Initial load
  useEffect(() => { fetchAccounts(1); }, []); // eslint-disable-line

  const handleStatusChange = async (accountId, newStatus) => {
    try {
      const res = await apiService.request(`/admin/accounts/${accountId}/status`, {
        method: 'PATCH', body: JSON.stringify({ status: newStatus }),
      });
      if (res.success) {
        setAccounts(prev => prev.map(a => a.id === accountId ? { ...a, status: newStatus } : a));
        showToast(`Account ${newStatus} successfully.`);
      }
    } catch { alert('Failed to update account status.'); }
  };

  const totalBalance = accounts.reduce((s, a) => s + (a.balance || 0), 0);
  const activeCount  = accounts.filter(a => a.status === 'active').length;
  const frozenCount  = accounts.filter(a => a.status === 'frozen').length;

  const btnSm = (bg, color, border) => ({
    background: bg, color, border: border || 'none',
    padding: '5px 11px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap',
  });

  return (
    <div>
      {/* Toast */}
      {toast && (
        <div style={{ position:'fixed',top:24,right:24,background:'#0b3d2e',color:'#c9a84c',padding:'12px 20px',borderRadius:10,fontWeight:600,fontSize:14,zIndex:9999,boxShadow:'0 4px 20px rgba(0,0,0,0.2)' }}>
          ✓ {toast}
        </div>
      )}

      {/* Header */}
      <div style={{ display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:24,flexWrap:'wrap',gap:12 }}>
        <div>
          <h1 style={{ margin:0,fontSize:24,fontWeight:700,color:'#1f2937' }}>Account Management</h1>
          <p style={{ margin:'4px 0 0',color:'#6b7280',fontSize:14 }}>{pagination.total} total accounts</p>
        </div>
        <div style={{ display:'flex',gap:10 }}>
          <button onClick={() => fetchAccounts(pagination.page)}
            style={{ background:'#f3f4f6',color:'#374151',border:'1px solid #e5e7eb',padding:'9px 16px',borderRadius:8,cursor:'pointer',fontWeight:600,fontSize:13 }}>
            ↻ Refresh
          </button>
          <button onClick={() => setShowCreate(true)}
            style={{ background:'#0b3d2e',color:'#c9a84c',border:'none',padding:'9px 20px',borderRadius:8,cursor:'pointer',fontWeight:700,fontSize:13 }}>
            ＋ New Account
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:16,marginBottom:24 }}>
        {[
          { label:'Total Accounts', value: pagination.total,        color:'#3b82f6' },
          { label:'Active',         value: activeCount,             color:'#10b981' },
          { label:'Frozen',         value: frozenCount,             color:'#f59e0b' },
          { label:'Total Balance',  value: fmtCurrency(totalBalance), color:'#8b5cf6' },
        ].map(c => (
          <div key={c.label} style={{ background:'#fff',borderRadius:10,padding:18,border:'1px solid #e5e7eb',borderLeft:`4px solid ${c.color}` }}>
            <div style={{ color:'#6b7280',fontSize:12,marginBottom:6 }}>{c.label}</div>
            <div style={{ fontSize:22,fontWeight:700,color:'#1f2937' }}>{c.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display:'flex',gap:12,marginBottom:20,flexWrap:'wrap' }}>
        <input placeholder="Search account number or owner…" value={search}
          onChange={e => setSearch(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && fetchAccounts(1)}
          style={{ flex:2,minWidth:200,padding:'9px 14px',border:'1px solid #d1d5db',borderRadius:8,fontSize:14 }} />
        <select value={statusFilter} onChange={e => setStatus(e.target.value)}
          style={{ flex:1,minWidth:140,padding:'9px 14px',border:'1px solid #d1d5db',borderRadius:8,fontSize:14,background:'#fff' }}>
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="frozen">Frozen</option>
          <option value="closed">Closed</option>
        </select>
        <button onClick={() => fetchAccounts(1)}
          style={{ background:'#0b3d2e',color:'#c9a84c',border:'none',padding:'9px 20px',borderRadius:8,cursor:'pointer',fontWeight:600 }}>
          Search
        </button>
      </div>

      {error && <div style={{ background:'#fef2f2',border:'1px solid #fecaca',borderRadius:8,padding:14,color:'#dc2626',marginBottom:16 }}>{error}</div>}

      {/* Table */}
      <div style={{ background:'#fff',borderRadius:12,border:'1px solid #e5e7eb',overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          <table style={{ width:'100%',borderCollapse:'collapse' }}>
            <thead>
              <tr style={{ background:'#f9fafb' }}>
                {['Account','Owner','Type','Balance','Available','Status','Txns','Opened','Actions'].map(h => (
                  <th key={h} style={{ padding:'13px 16px',textAlign:'left',fontSize:12,fontWeight:600,color:'#6b7280',textTransform:'uppercase',letterSpacing:0.5,borderBottom:'1px solid #e5e7eb',whiteSpace:'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} style={{ padding:40,textAlign:'center',color:'#6b7280' }}>Loading accounts…</td></tr>
              ) : accounts.length === 0 ? (
                <tr><td colSpan={9} style={{ padding:40,textAlign:'center',color:'#6b7280' }}>No accounts found.</td></tr>
              ) : accounts.map(a => (
                <tr key={a.id} style={{ borderBottom:'1px solid #f3f4f6' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                  onMouseLeave={e => e.currentTarget.style.background = '#fff'}>
                  <td style={{ padding:'14px 16px' }}>
                    <div style={{ fontFamily:'monospace',fontWeight:600,color:'#1f2937',fontSize:13 }}>{a.accountNumber}</div>
                    {a.nickname && <div style={{ color:'#6b7280',fontSize:12 }}>{a.nickname}</div>}
                    {a.isPrimary && <span style={{ background:'#fef3c7',color:'#b45309',fontSize:10,padding:'2px 6px',borderRadius:4,fontWeight:600 }}>PRIMARY</span>}
                  </td>
                  <td style={{ padding:'14px 16px' }}>
                    <div style={{ fontWeight:600,color:'#1f2937',fontSize:14 }}>{a.user?.firstName} {a.user?.lastName}</div>
                    <div style={{ color:'#6b7280',fontSize:12 }}>{a.user?.email}</div>
                  </td>
                  <td style={{ padding:'14px 16px',color:'#374151',fontSize:13 }}>{a.accountType}</td>
                  <td style={{ padding:'14px 16px',fontWeight:700,color:'#1f2937',fontSize:14 }}>{fmtCurrency(a.balance)}</td>
                  <td style={{ padding:'14px 16px',color:'#374151',fontSize:13 }}>{fmtCurrency(a.availableBalance)}</td>
                  <td style={{ padding:'14px 16px' }}><Badge label={a.status} color={statusColors[a.status]||'#6b7280'} /></td>
                  <td style={{ padding:'14px 16px',color:'#374151',fontSize:13 }}>{a.transactionCount}</td>
                  <td style={{ padding:'14px 16px',color:'#6b7280',fontSize:12 }}>{a.createdAt ? new Date(a.createdAt).toLocaleDateString() : '—'}</td>
                  <td style={{ padding:'14px 16px' }}>
                    <div style={{ display:'flex',gap:5,flexWrap:'wrap' }}>
                      <button onClick={() => setEditAccount(a)} style={btnSm('#3b82f6','#fff')}>✏️ Edit</button>
                      {a.status === 'active' && (
                        <button onClick={() => handleStatusChange(a.id,'frozen')} style={btnSm('#fef3c7','#b45309','1px solid #fde68a')}>Freeze</button>
                      )}
                      {a.status === 'frozen' && (
                        <button onClick={() => handleStatusChange(a.id,'active')} style={btnSm('#f0fdf4','#15803d','1px solid #bbf7d0')}>Unfreeze</button>
                      )}
                      <button onClick={() => setDeleteAccount(a)} style={btnSm('#fef2f2','#ef4444','1px solid #fecaca')}>🗑️</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (
          <div style={{ display:'flex',justifyContent:'center',alignItems:'center',gap:8,padding:16,borderTop:'1px solid #e5e7eb' }}>
            <button onClick={() => fetchAccounts(pagination.page-1)} disabled={pagination.page<=1}
              style={{ padding:'6px 14px',border:'1px solid #d1d5db',borderRadius:6,cursor:pagination.page<=1?'not-allowed':'pointer',background:'#fff',color:'#374151' }}>← Prev</button>
            <span style={{ color:'#6b7280',fontSize:13 }}>Page {pagination.page} of {pagination.totalPages}</span>
            <button onClick={() => fetchAccounts(pagination.page+1)} disabled={pagination.page>=pagination.totalPages}
              style={{ padding:'6px 14px',border:'1px solid #d1d5db',borderRadius:6,cursor:pagination.page>=pagination.totalPages?'not-allowed':'pointer',background:'#fff',color:'#374151' }}>Next →</button>
          </div>
        )}
      </div>

      {/* Modals */}
      {showCreate && (
        <CreateAccountModal
          onClose={() => setShowCreate(false)}
          onSaved={() => { fetchAccounts(1); showToast('Account created successfully.'); }}
        />
      )}
      {editAccount && (
        <EditAccountModal
          account={editAccount}
          onClose={() => setEditAccount(null)}
          onSaved={() => { fetchAccounts(pagination.page); showToast('Account updated successfully.'); }}
        />
      )}
      {deleteAccount && (
        <DeleteAccountModal
          account={deleteAccount}
          onClose={() => setDeleteAccount(null)}
          onDeleted={() => { fetchAccounts(1); showToast('Account deleted.'); }}
        />
      )}
    </div>
  );
}
