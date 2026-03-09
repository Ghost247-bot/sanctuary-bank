import React, { useState, useEffect, useCallback, useRef } from 'react';
import apiService from '../../services/api';

const Badge = ({ label, color }) => (
  <span style={{ background: color + '18', color, padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600 }}>{label}</span>
);

const roleColors = { super_admin: '#ef4444', admin: '#f59e0b', manager: '#8b5cf6', employee: '#3b82f6', customer: '#6b7280' };
const kycColors  = { verified: '#10b981', pending: '#f59e0b', rejected: '#ef4444', not_started: '#9ca3af' };

const Field = ({ label, children }) => (
  <div style={{ marginBottom: 14 }}>
    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>{label}</label>
    {children}
  </div>
);

const inputStyle = {
  width: '100%', padding: '9px 12px', border: '1px solid #d1d5db',
  borderRadius: 8, fontSize: 14, boxSizing: 'border-box', outline: 'none',
};

const selectStyle = { ...inputStyle, background: '#fff' };

// ── Create / Edit Modal ────────────────────────────────────────────────────────
function UserFormModal({ user, onClose, onSaved }) {
  const isEdit = !!user;
  const [form, setForm] = useState({
    firstName:  user?.firstName  || '',
    lastName:   user?.lastName   || '',
    email:      user?.email      || '',
    phone:      user?.phone      || '',
    password:   '',
    role:       user?.role       || 'customer',
    kycStatus:  user?.kycStatus  || 'pending',
    isActive:   user?.isActive   !== undefined ? user.isActive : true,
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr]       = useState('');

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async e => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      const payload = { ...form };
      if (isEdit && !payload.password) delete payload.password;
      const res = isEdit
        ? await apiService.updateUser(user.id, payload)
        : await apiService.createUser(payload);
      if (res.success) { onSaved(); onClose(); }
      else setErr(res.message || 'Operation failed.');
    } catch (e) {
      setErr(e.message || 'Operation failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.55)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:2000,padding:20 }}>
      <div style={{ background:'#fff',borderRadius:16,width:'100%',maxWidth:520,maxHeight:'90vh',overflow:'auto',boxShadow:'0 20px 60px rgba(0,0,0,0.3)' }}>
        <div style={{ padding:'22px 24px',borderBottom:'1px solid #e5e7eb',display:'flex',justifyContent:'space-between',alignItems:'center',position:'sticky',top:0,background:'#fff',zIndex:1 }}>
          <div>
            <h2 style={{ margin:0,fontSize:18,fontWeight:700,color:'#1f2937' }}>{isEdit ? '✏️ Edit User' : '➕ Create User'}</h2>
            {isEdit && <div style={{ fontSize:12,color:'#6b7280',marginTop:2 }}>{user.email}</div>}
          </div>
          <button onClick={onClose} style={{ background:'none',border:'none',fontSize:22,cursor:'pointer',color:'#6b7280',lineHeight:1 }}>×</button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding:24 }}>
          {err && <div style={{ background:'#fef2f2',border:'1px solid #fecaca',borderRadius:8,padding:'10px 14px',color:'#dc2626',fontSize:13,marginBottom:16 }}>{err}</div>}

          <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:14 }}>
            <Field label="First Name *">
              <input style={inputStyle} value={form.firstName} onChange={e=>set('firstName',e.target.value)} required />
            </Field>
            <Field label="Last Name *">
              <input style={inputStyle} value={form.lastName} onChange={e=>set('lastName',e.target.value)} required />
            </Field>
          </div>

          <Field label="Email *">
            <input style={inputStyle} type="email" value={form.email} onChange={e=>set('email',e.target.value)} required />
          </Field>

          <Field label="Phone">
            <input style={inputStyle} value={form.phone} onChange={e=>set('phone',e.target.value)} placeholder="+1 555 000 0000" />
          </Field>

          <Field label={isEdit ? 'New Password (leave blank to keep current)' : 'Password *'}>
            <input style={inputStyle} type="password" value={form.password} onChange={e=>set('password',e.target.value)} required={!isEdit} autoComplete="new-password" />
          </Field>

          <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:14 }}>
            <Field label="Role">
              <select style={selectStyle} value={form.role} onChange={e=>set('role',e.target.value)}>
                <option value="customer">Customer</option>
                <option value="employee">Employee</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
              </select>
            </Field>
            <Field label="KYC Status">
              <select style={selectStyle} value={form.kycStatus} onChange={e=>set('kycStatus',e.target.value)}>
                <option value="pending">Pending</option>
                <option value="verified">Verified</option>
                <option value="rejected">Rejected</option>
                <option value="not_started">Not Started</option>
              </select>
            </Field>
          </div>

          <Field label="Account Status">
            <div style={{ display:'flex',gap:10 }}>
              {[{v:true,l:'Active',c:'#10b981'},{v:false,l:'Inactive',c:'#ef4444'}].map(opt=>(
                <button key={String(opt.v)} type="button"
                  onClick={()=>set('isActive',opt.v)}
                  style={{ flex:1,padding:'9px',border:`2px solid ${form.isActive===opt.v?opt.c:'#e5e7eb'}`,borderRadius:8,background:form.isActive===opt.v?opt.c+'15':'#fff',color:form.isActive===opt.v?opt.c:'#6b7280',fontWeight:600,fontSize:13,cursor:'pointer' }}>
                  {opt.l}
                </button>
              ))}
            </div>
          </Field>

          <div style={{ display:'flex',gap:10,marginTop:20 }}>
            <button type="submit" disabled={saving}
              style={{ flex:1,background:'#0b3d2e',color:'#c9a84c',border:'none',padding:'11px',borderRadius:8,cursor:'pointer',fontWeight:700,fontSize:14 }}>
              {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create User'}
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
function DeleteUserModal({ user, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false);
  const [err, setErr]           = useState('');

  const handleDelete = async () => {
    setDeleting(true);
    setErr('');
    try {
      const res = await apiService.deleteUser(user.id);
      if (res.success) { onDeleted(); onClose(); }
      else setErr(res.message || 'Delete failed.');
    } catch (e) {
      setErr(e.message || 'Delete failed.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.55)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:2000,padding:20 }}>
      <div style={{ background:'#fff',borderRadius:16,width:'100%',maxWidth:420,boxShadow:'0 20px 60px rgba(0,0,0,0.3)',padding:32,textAlign:'center' }}>
        <div style={{ fontSize:48,marginBottom:12 }}>🗑️</div>
        <h2 style={{ margin:'0 0 8px',color:'#1f2937' }}>Delete User?</h2>
        <p style={{ color:'#6b7280',fontSize:14,margin:'0 0 6px' }}>
          <strong>{user.firstName} {user.lastName}</strong>
        </p>
        <p style={{ color:'#6b7280',fontSize:13,margin:'0 0 24px' }}>
          {user.email}<br/>This action cannot be undone. All sessions will be terminated.
        </p>
        {err && <div style={{ background:'#fef2f2',border:'1px solid #fecaca',borderRadius:8,padding:'10px 14px',color:'#dc2626',fontSize:13,marginBottom:16 }}>{err}</div>}
        <div style={{ display:'flex',gap:10 }}>
          <button onClick={handleDelete} disabled={deleting}
            style={{ flex:1,background:'#ef4444',color:'#fff',border:'none',padding:'11px',borderRadius:8,cursor:'pointer',fontWeight:700,fontSize:14 }}>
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

export default function AdminUsers() {
  const [users, setUsers]           = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [search, setSearch]         = useState('');
  const [roleFilter, setRole]       = useState('');
  const [statusFilter, setStatus]   = useState('');

  const [showCreate, setShowCreate]   = useState(false);
  const [editUser, setEditUser]       = useState(null);
  const [deleteUser, setDeleteUser]   = useState(null);
  const [toast, setToast]             = useState('');

  const fmtCurrency = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n || 0);

  const showToast = msg => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // Stable refs so fetchUsers doesn't change identity on every keystroke
  const searchRef    = useRef(search);
  const roleRef      = useRef(roleFilter);
  const statusRef    = useRef(statusFilter);
  const fetchingRef  = useRef(false);
  searchRef.current  = search;
  roleRef.current    = roleFilter;
  statusRef.current  = statusFilter;

  const fetchUsers = useCallback(async (page = 1) => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    setLoading(true);
    try {
      const res = await apiService.request(
        `/admin/users?search=${encodeURIComponent(searchRef.current)}&role=${roleRef.current}&status=${statusRef.current}&page=${page}&limit=20`
      );
      if (res.success) { setUsers(res.data.users); setPagination(res.data.pagination); setError(''); }
    } catch (err) {
      if (err?.status !== 429) setError('Failed to load users.');
    } finally {
      setLoading(false);
      fetchingRef.current = false;
    }
  }, []); // stable — reads from refs at call time

  // Debounce: only re-fetch 400ms after the user stops typing
  useEffect(() => {
    const t = setTimeout(() => fetchUsers(1), 400);
    return () => clearTimeout(t);
  }, [search, roleFilter, statusFilter, fetchUsers]);

  // Initial load (no debounce)
  useEffect(() => { fetchUsers(1); }, []); // eslint-disable-line

  const handleStatusToggle = async (u) => {
    try {
      const res = await apiService.request(`/admin/users/${u.id}/status`, {
        method: 'PATCH', body: JSON.stringify({ isActive: !u.isActive }),
      });
      if (res.success) {
        setUsers(prev => prev.map(x => x.id === u.id ? { ...x, isActive: !u.isActive } : x));
        showToast(`User ${!u.isActive ? 'activated' : 'deactivated'} successfully.`);
      }
    } catch { alert('Failed to update user status.'); }
  };

  const btnSm = (bg, color, border) => ({
    background: bg, color, border: border || 'none',
    padding: '5px 11px', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap',
  });

  return (
    <div>
      {/* Toast */}
      {toast && (
        <div style={{ position:'fixed',top:24,right:24,background:'#0b3d2e',color:'#c9a84c',padding:'12px 20px',borderRadius:10,fontWeight:600,fontSize:14,zIndex:9999,boxShadow:'0 4px 20px rgba(0,0,0,0.2)',animation:'fadeIn 0.2s ease' }}>
          ✓ {toast}
        </div>
      )}

      {/* Header */}
      <div style={{ display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:24,flexWrap:'wrap',gap:12 }}>
        <div>
          <h1 style={{ margin:0,fontSize:24,fontWeight:700,color:'#1f2937' }}>User Management</h1>
          <p style={{ margin:'4px 0 0',color:'#6b7280',fontSize:14 }}>{pagination.total} total users</p>
        </div>
        <div style={{ display:'flex',gap:10 }}>
          <button onClick={() => fetchUsers(pagination.page)}
            style={{ background:'#f3f4f6',color:'#374151',border:'1px solid #e5e7eb',padding:'9px 16px',borderRadius:8,cursor:'pointer',fontWeight:600,fontSize:13 }}>
            ↻ Refresh
          </button>
          <button onClick={() => setShowCreate(true)}
            style={{ background:'#0b3d2e',color:'#c9a84c',border:'none',padding:'9px 20px',borderRadius:8,cursor:'pointer',fontWeight:700,fontSize:13 }}>
            ＋ New User
          </button>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display:'flex',gap:12,marginBottom:20,flexWrap:'wrap' }}>
        <input placeholder="Search name or email…" value={search} onChange={e => setSearch(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && fetchUsers(1)}
          style={{ flex:2,minWidth:200,padding:'9px 14px',border:'1px solid #d1d5db',borderRadius:8,fontSize:14 }} />
        <select value={roleFilter} onChange={e => setRole(e.target.value)}
          style={{ flex:1,minWidth:140,padding:'9px 14px',border:'1px solid #d1d5db',borderRadius:8,fontSize:14,background:'#fff' }}>
          <option value="">All Roles</option>
          <option value="super_admin">Super Admin</option>
          <option value="admin">Admin</option>
          <option value="manager">Manager</option>
          <option value="employee">Employee</option>
          <option value="customer">Customer</option>
        </select>
        <select value={statusFilter} onChange={e => setStatus(e.target.value)}
          style={{ flex:1,minWidth:130,padding:'9px 14px',border:'1px solid #d1d5db',borderRadius:8,fontSize:14,background:'#fff' }}>
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <button onClick={() => fetchUsers(1)}
          style={{ background:'#0b3d2e',color:'#c9a84c',border:'none',padding:'9px 20px',borderRadius:8,cursor:'pointer',fontWeight:600 }}>
          Search
        </button>
      </div>

      {error && <div style={{ background:'#fef2f2',border:'1px solid #fecaca',borderRadius:8,padding:14,color:'#dc2626',marginBottom:16 }}>{error}</div>}

      {/* Table */}
      <div style={{ background:'#fff',borderRadius:12,border:'1px solid #e5e7eb',overflow:'hidden',boxShadow:'0 1px 3px rgba(0,0,0,0.06)' }}>
        <div style={{ overflowX:'auto' }}>
          <table style={{ width:'100%',borderCollapse:'collapse' }}>
            <thead>
              <tr style={{ background:'#f9fafb' }}>
                {['User','Role','Status','KYC','Accounts','Balance','Joined','Actions'].map(h => (
                  <th key={h} style={{ padding:'13px 16px',textAlign:'left',fontSize:12,fontWeight:600,color:'#6b7280',textTransform:'uppercase',letterSpacing:0.5,borderBottom:'1px solid #e5e7eb',whiteSpace:'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ padding:40,textAlign:'center',color:'#6b7280' }}>Loading users…</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={8} style={{ padding:40,textAlign:'center',color:'#6b7280' }}>No users found.</td></tr>
              ) : users.map(u => (
                <tr key={u.id} style={{ borderBottom:'1px solid #f3f4f6' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                  onMouseLeave={e => e.currentTarget.style.background = '#fff'}>
                  <td style={{ padding:'14px 16px' }}>
                    <div style={{ display:'flex',alignItems:'center',gap:10 }}>
                      <div style={{ width:36,height:36,background:'#c9a84c',borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,color:'#0b3d2e',fontSize:13,flexShrink:0 }}>
                        {u.firstName?.[0]}{u.lastName?.[0]}
                      </div>
                      <div>
                        <div style={{ fontWeight:600,color:'#1f2937',fontSize:14 }}>{u.firstName} {u.lastName}</div>
                        <div style={{ color:'#6b7280',fontSize:12 }}>{u.email}</div>
                        {u.phone && <div style={{ color:'#9ca3af',fontSize:11 }}>{u.phone}</div>}
                      </div>
                    </div>
                  </td>
                  <td style={{ padding:'14px 16px' }}><Badge label={u.role} color={roleColors[u.role]||'#6b7280'} /></td>
                  <td style={{ padding:'14px 16px' }}><Badge label={u.isActive?'Active':'Inactive'} color={u.isActive?'#10b981':'#ef4444'} /></td>
                  <td style={{ padding:'14px 16px' }}><Badge label={u.kycStatus||'pending'} color={kycColors[u.kycStatus]||'#f59e0b'} /></td>
                  <td style={{ padding:'14px 16px',color:'#374151',fontSize:14 }}>{u.accountCount}</td>
                  <td style={{ padding:'14px 16px',color:'#374151',fontSize:14,fontWeight:600 }}>{fmtCurrency(u.totalBalance)}</td>
                  <td style={{ padding:'14px 16px',color:'#6b7280',fontSize:13 }}>{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}</td>
                  <td style={{ padding:'14px 16px' }}>
                    <div style={{ display:'flex',gap:5,flexWrap:'wrap' }}>
                      <button onClick={() => setEditUser(u)} style={btnSm('#3b82f6','#fff')}>✏️ Edit</button>
                      <button onClick={() => handleStatusToggle(u)}
                        style={btnSm(u.isActive?'#fef2f2':'#f0fdf4', u.isActive?'#ef4444':'#10b981', `1px solid ${u.isActive?'#fecaca':'#bbf7d0'}`)}>
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                      <button onClick={() => setDeleteUser(u)} style={btnSm('#fef2f2','#ef4444','1px solid #fecaca')}>🗑️</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (
          <div style={{ display:'flex',justifyContent:'center',alignItems:'center',gap:8,padding:16,borderTop:'1px solid #e5e7eb' }}>
            <button onClick={() => fetchUsers(pagination.page-1)} disabled={pagination.page<=1}
              style={{ padding:'6px 14px',border:'1px solid #d1d5db',borderRadius:6,cursor:pagination.page<=1?'not-allowed':'pointer',background:'#fff',color:'#374151' }}>← Prev</button>
            <span style={{ color:'#6b7280',fontSize:13 }}>Page {pagination.page} of {pagination.totalPages}</span>
            <button onClick={() => fetchUsers(pagination.page+1)} disabled={pagination.page>=pagination.totalPages}
              style={{ padding:'6px 14px',border:'1px solid #d1d5db',borderRadius:6,cursor:pagination.page>=pagination.totalPages?'not-allowed':'pointer',background:'#fff',color:'#374151' }}>Next →</button>
          </div>
        )}
      </div>

      {/* Modals */}
      {showCreate && (
        <UserFormModal
          user={null}
          onClose={() => setShowCreate(false)}
          onSaved={() => { fetchUsers(1); showToast('User created successfully.'); }}
        />
      )}
      {editUser && (
        <UserFormModal
          user={editUser}
          onClose={() => setEditUser(null)}
          onSaved={() => { fetchUsers(pagination.page); showToast('User updated successfully.'); }}
        />
      )}
      {deleteUser && (
        <DeleteUserModal
          user={deleteUser}
          onClose={() => setDeleteUser(null)}
          onDeleted={() => { fetchUsers(1); showToast('User deleted.'); }}
        />
      )}
    </div>
  );
}
