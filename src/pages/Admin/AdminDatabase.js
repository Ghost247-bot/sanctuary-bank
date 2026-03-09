import React, { useState, useEffect, useCallback } from 'react';
import apiService from '../../services/api';

// ── helpers ───────────────────────────────────────────────────────────────────
const fmt = v => {
  if (v === null || v === undefined) return <span style={{ color: '#d1d5db', fontStyle: 'italic' }}>null</span>;
  if (typeof v === 'boolean') return <span style={{ color: v ? '#10b981' : '#ef4444', fontWeight: 600 }}>{String(v)}</span>;
  const s = String(v);
  if (s.length > 60) return <span title={s}>{s.slice(0, 60)}…</span>;
  return s;
};

const dataTypeIcon = t => {
  if (!t) return '?';
  if (t.includes('int') || t.includes('numeric') || t.includes('float') || t.includes('double')) return '#';
  if (t.includes('bool')) return '✓';
  if (t.includes('time') || t.includes('date')) return '📅';
  if (t.includes('json')) return '{}';
  return 'T';
};

const SENSITIVE_COLS = new Set(['password_hash', 'password', 'secret', 'token', 'pin']);

// ── Edit Row Modal ─────────────────────────────────────────────────────────────
function EditRowModal({ table, row, columns, onClose, onSaved }) {
  const editableCols = columns.filter(c => c.column_name !== 'id' && !SENSITIVE_COLS.has(c.column_name));
  const [form, setForm]   = useState(() => {
    const init = {};
    editableCols.forEach(c => { init[c.column_name] = row[c.column_name] ?? ''; });
    return init;
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr]       = useState('');

  const handleSubmit = async e => {
    e.preventDefault();
    setSaving(true); setErr('');
    try {
      const res = await apiService.request(`/admin/db/tables/${table}/${row.id}`, {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      if (res.success) { onSaved(res.data); onClose(); }
      else setErr(res.message || 'Update failed.');
    } catch (ex) { setErr(ex.message || 'Update failed.'); }
    finally { setSaving(false); }
  };

  const inputStyle = {
    width: '100%', padding: '7px 10px', border: '1px solid #d1d5db',
    borderRadius: 6, fontSize: 13, boxSizing: 'border-box', fontFamily: 'monospace',
  };

  return (
    <div style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.6)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:3000,padding:20 }}>
      <div style={{ background:'#fff',borderRadius:14,width:'100%',maxWidth:600,maxHeight:'88vh',overflow:'auto',boxShadow:'0 24px 64px rgba(0,0,0,0.35)' }}>
        <div style={{ padding:'18px 22px',borderBottom:'1px solid #e5e7eb',display:'flex',justifyContent:'space-between',alignItems:'center',position:'sticky',top:0,background:'#fff',zIndex:1 }}>
          <div>
            <h2 style={{ margin:0,fontSize:16,fontWeight:700,color:'#1f2937' }}>✏️ Edit Row</h2>
            <div style={{ fontSize:11,color:'#6b7280',marginTop:2 }}>
              <span style={{ background:'#f3f4f6',padding:'1px 8px',borderRadius:4,fontFamily:'monospace' }}>{table}</span>
              {' '}id = <span style={{ fontFamily:'monospace',color:'#374151' }}>{String(row.id).slice(0,24)}</span>
            </div>
          </div>
          <button onClick={onClose} style={{ background:'none',border:'none',fontSize:22,cursor:'pointer',color:'#6b7280' }}>×</button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding:22 }}>
          {err && <div style={{ background:'#fef2f2',border:'1px solid #fecaca',borderRadius:7,padding:'9px 13px',color:'#dc2626',fontSize:13,marginBottom:14 }}>{err}</div>}

          <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:12 }}>
            {editableCols.map(col => (
              <div key={col.column_name} style={{ marginBottom:4 }}>
                <label style={{ display:'block',fontSize:11,fontWeight:600,color:'#374151',marginBottom:4,fontFamily:'monospace' }}>
                  {col.column_name}
                  <span style={{ color:'#9ca3af',fontWeight:400,marginLeft:4 }}>{col.data_type}</span>
                </label>
                {col.data_type === 'boolean' ? (
                  <select style={inputStyle} value={String(form[col.column_name])}
                    onChange={e => setForm(f => ({ ...f, [col.column_name]: e.target.value === 'true' }))}>
                    <option value="true">true</option>
                    <option value="false">false</option>
                    <option value="">null</option>
                  </select>
                ) : col.data_type.includes('text') || col.column_name.includes('description') || col.column_name.includes('notes') ? (
                  <textarea rows={2} style={{ ...inputStyle, resize:'vertical' }}
                    value={form[col.column_name] ?? ''}
                    onChange={e => setForm(f => ({ ...f, [col.column_name]: e.target.value }))} />
                ) : (
                  <input style={inputStyle}
                    value={form[col.column_name] ?? ''}
                    onChange={e => setForm(f => ({ ...f, [col.column_name]: e.target.value }))} />
                )}
              </div>
            ))}
          </div>

          {SENSITIVE_COLS.has(...(columns.map(c => c.column_name).filter(n => SENSITIVE_COLS.has(n)))) && (
            <div style={{ background:'#fef3c7',border:'1px solid #fde68a',borderRadius:7,padding:'8px 12px',fontSize:12,color:'#92400e',marginTop:8 }}>
              ⚠️ Sensitive columns (passwords/tokens) are hidden and cannot be edited here.
            </div>
          )}

          <div style={{ display:'flex',gap:10,marginTop:18 }}>
            <button type="submit" disabled={saving}
              style={{ flex:1,background:'#0b3d2e',color:'#c9a84c',border:'none',padding:'10px',borderRadius:8,cursor:'pointer',fontWeight:700,fontSize:14 }}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
            <button type="button" onClick={onClose}
              style={{ flex:1,background:'#f3f4f6',color:'#374151',border:'none',padding:'10px',borderRadius:8,cursor:'pointer',fontWeight:600,fontSize:14 }}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Delete Confirm Modal ───────────────────────────────────────────────────────
function DeleteRowModal({ table, row, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false);
  const [err, setErr]           = useState('');

  const handle = async () => {
    setDeleting(true); setErr('');
    try {
      const res = await apiService.request(`/admin/db/tables/${table}/${row.id}`, { method: 'DELETE' });
      if (res.success) { onDeleted(); onClose(); }
      else setErr(res.message || 'Delete failed.');
    } catch (ex) { setErr(ex.message || 'Delete failed.'); }
    finally { setDeleting(false); }
  };

  return (
    <div style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.6)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:3000,padding:20 }}>
      <div style={{ background:'#fff',borderRadius:14,width:'100%',maxWidth:420,boxShadow:'0 24px 64px rgba(0,0,0,0.35)',padding:30,textAlign:'center' }}>
        <div style={{ fontSize:46,marginBottom:10 }}>🗑️</div>
        <h2 style={{ margin:'0 0 8px',color:'#1f2937',fontSize:17 }}>Delete Row?</h2>
        <p style={{ color:'#6b7280',fontSize:13,margin:'0 0 6px' }}>
          Table: <strong style={{ fontFamily:'monospace' }}>{table}</strong>
        </p>
        <p style={{ color:'#6b7280',fontSize:12,margin:'0 0 22px',fontFamily:'monospace',wordBreak:'break-all' }}>
          id = {String(row.id)}
        </p>
        {err && <div style={{ background:'#fef2f2',border:'1px solid #fecaca',borderRadius:7,padding:'9px 13px',color:'#dc2626',fontSize:13,marginBottom:14 }}>{err}</div>}
        <div style={{ display:'flex',gap:10 }}>
          <button onClick={handle} disabled={deleting}
            style={{ flex:1,background:'#ef4444',color:'#fff',border:'none',padding:'10px',borderRadius:8,cursor:'pointer',fontWeight:700,fontSize:14 }}>
            {deleting ? 'Deleting…' : 'Yes, Delete'}
          </button>
          <button onClick={onClose}
            style={{ flex:1,background:'#f3f4f6',color:'#374151',border:'none',padding:'10px',borderRadius:8,cursor:'pointer',fontWeight:600,fontSize:14 }}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Row Detail / View Modal ────────────────────────────────────────────────────
function ViewRowModal({ table, row, columns, onClose, onEdit, onDelete }) {
  return (
    <div style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.6)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:3000,padding:20 }}>
      <div style={{ background:'#fff',borderRadius:14,width:'100%',maxWidth:600,maxHeight:'88vh',overflow:'auto',boxShadow:'0 24px 64px rgba(0,0,0,0.35)' }}>
        <div style={{ padding:'18px 22px',borderBottom:'1px solid #e5e7eb',display:'flex',justifyContent:'space-between',alignItems:'center',position:'sticky',top:0,background:'#fff',zIndex:1 }}>
          <div>
            <h2 style={{ margin:0,fontSize:16,fontWeight:700,color:'#1f2937' }}>Row Details</h2>
            <div style={{ fontSize:11,color:'#6b7280',marginTop:2 }}>
              <span style={{ background:'#f3f4f6',padding:'1px 8px',borderRadius:4,fontFamily:'monospace' }}>{table}</span>
            </div>
          </div>
          <button onClick={onClose} style={{ background:'none',border:'none',fontSize:22,cursor:'pointer',color:'#6b7280' }}>×</button>
        </div>
        <div style={{ padding:22 }}>
          {columns.map(col => {
            const isSensitive = SENSITIVE_COLS.has(col.column_name);
            const val = row[col.column_name];
            return (
              <div key={col.column_name} style={{ display:'flex',justifyContent:'space-between',padding:'8px 0',borderBottom:'1px solid #f3f4f6',gap:12 }}>
                <div style={{ color:'#6b7280',fontSize:12,fontFamily:'monospace',flexShrink:0,minWidth:140 }}>
                  {col.column_name}
                </div>
                <div style={{ fontSize:13,color:'#1f2937',textAlign:'right',wordBreak:'break-all',flex:1,fontFamily:'monospace' }}>
                  {isSensitive ? <span style={{ color:'#d1d5db',fontStyle:'italic' }}>••••••••</span> : fmt(val)}
                </div>
              </div>
            );
          })}
          <div style={{ display:'flex',gap:10,marginTop:20 }}>
            <button onClick={onEdit}
              style={{ flex:1,background:'#3b82f6',color:'#fff',border:'none',padding:'10px',borderRadius:8,cursor:'pointer',fontWeight:600,fontSize:13 }}>
              ✏️ Edit
            </button>
            <button onClick={onDelete}
              style={{ flex:1,background:'#fef2f2',color:'#ef4444',border:'1px solid #fecaca',padding:'10px',borderRadius:8,cursor:'pointer',fontWeight:600,fontSize:13 }}>
              🗑️ Delete
            </button>
            <button onClick={onClose}
              style={{ flex:1,background:'#f3f4f6',color:'#374151',border:'none',padding:'10px',borderRadius:8,cursor:'pointer',fontWeight:600,fontSize:13 }}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function AdminDatabase() {
  const [tables, setTables]           = useState([]);
  const [activeTable, setActiveTable] = useState(null);
  const [columns, setColumns]         = useState([]);
  const [rows, setRows]               = useState([]);
  const [pagination, setPagination]   = useState({ total:0, page:1, totalPages:1 });
  const [loadingTables, setLoadingTables] = useState(true);
  const [loadingRows, setLoadingRows]     = useState(false);
  const [error, setError]             = useState('');
  const [search, setSearch]           = useState('');
  const [searchCol, setSearchCol]     = useState('');

  const [viewRow, setViewRow]     = useState(null);
  const [editRow, setEditRow]     = useState(null);
  const [deleteRow, setDeleteRow] = useState(null);
  const [toast, setToast]         = useState('');

  const showToast = msg => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  // Load table list
  useEffect(() => {
    (async () => {
      setLoadingTables(true);
      try {
        const res = await apiService.request('/admin/db/tables');
        if (res.success) setTables(res.data.tables);
      } catch { setError('Failed to load tables.'); }
      finally { setLoadingTables(false); }
    })();
  }, []);

  // Load rows when active table / search / page changes
  const fetchRows = useCallback(async (table, page = 1) => {
    if (!table) return;
    setLoadingRows(true); setError('');
    try {
      const params = new URLSearchParams({ page, limit: 50 });
      if (search)    params.set('search', search);
      if (searchCol) params.set('searchCol', searchCol);
      const res = await apiService.request(`/admin/db/tables/${table}?${params}`);
      if (res.success) {
        setColumns(res.data.columns);
        setRows(res.data.rows);
        setPagination(res.data.pagination);
        if (!searchCol && res.data.columns.length) setSearchCol(res.data.columns[0].column_name);
      } else {
        setError(res.message || 'Failed to load table data.');
      }
    } catch (ex) { setError(ex.message || 'Failed to load table data.'); }
    finally { setLoadingRows(false); }
  }, [search, searchCol]);

  const selectTable = t => {
    setActiveTable(t);
    setSearch('');
    setSearchCol('');
    setRows([]);
    setColumns([]);
    fetchRows(t, 1);
  };

  // Refresh rows after edit/delete
  const refreshRows = () => fetchRows(activeTable, pagination.page);

  const tableRowCount = t => tables.find(x => x.name === t)?.approxRows ?? '—';

  const btnSm = (bg, color, border) => ({
    background: bg, color, border: border || 'none',
    padding: '4px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap',
  });

  return (
    <div style={{ fontFamily: 'Inter, sans-serif' }}>
      {/* Toast */}
      {toast && (
        <div style={{ position:'fixed',top:24,right:24,background:'#0b3d2e',color:'#c9a84c',padding:'12px 20px',borderRadius:10,fontWeight:600,fontSize:14,zIndex:9999,boxShadow:'0 4px 20px rgba(0,0,0,0.2)' }}>
          ✓ {toast}
        </div>
      )}

      {/* Header */}
      <div style={{ marginBottom:24 }}>
        <h1 style={{ margin:0,fontSize:24,fontWeight:700,color:'#1f2937' }}>🗄️ Database Explorer</h1>
        <p style={{ margin:'4px 0 0',color:'#6b7280',fontSize:14 }}>Browse, edit and delete rows directly in the database. All changes are audit-logged.</p>
      </div>

      <div style={{ display:'flex',gap:20,alignItems:'flex-start' }}>

        {/* Table list sidebar */}
        <div style={{ width:220,flexShrink:0,background:'#fff',borderRadius:12,border:'1px solid #e5e7eb',overflow:'hidden',boxShadow:'0 1px 3px rgba(0,0,0,0.06)' }}>
          <div style={{ padding:'12px 16px',borderBottom:'1px solid #e5e7eb',background:'#f9fafb' }}>
            <div style={{ fontSize:11,fontWeight:700,color:'#6b7280',textTransform:'uppercase',letterSpacing:0.8 }}>Tables</div>
          </div>
          {loadingTables ? (
            <div style={{ padding:20,textAlign:'center',color:'#9ca3af',fontSize:13 }}>Loading…</div>
          ) : tables.map(t => (
            <button key={t.name} onClick={() => selectTable(t.name)}
              style={{
                display:'block',width:'100%',padding:'10px 16px',border:'none',
                background: activeTable === t.name ? '#0b3d2e' : 'transparent',
                borderLeft: activeTable === t.name ? '3px solid #c9a84c' : '3px solid transparent',
                color: activeTable === t.name ? '#c9a84c' : '#374151',
                cursor:'pointer',textAlign:'left',fontSize:13,
                fontWeight: activeTable === t.name ? 600 : 400,
                transition:'all 0.12s',
              }}>
              <div style={{ fontFamily:'monospace' }}>{t.name}</div>
              <div style={{ fontSize:10,color: activeTable===t.name?'rgba(201,168,76,0.7)':'#9ca3af',marginTop:1 }}>
                ~{t.approxRows.toLocaleString()} rows
              </div>
            </button>
          ))}
        </div>

        {/* Main content */}
        <div style={{ flex:1,minWidth:0 }}>
          {!activeTable ? (
            <div style={{ background:'#fff',borderRadius:12,border:'1px solid #e5e7eb',padding:60,textAlign:'center' }}>
              <div style={{ fontSize:48,marginBottom:12 }}>🗄️</div>
              <div style={{ color:'#6b7280',fontSize:15 }}>Select a table from the sidebar to browse its data.</div>
            </div>
          ) : (
            <>
              {/* Table header + search */}
              <div style={{ background:'#fff',borderRadius:12,border:'1px solid #e5e7eb',padding:'16px 20px',marginBottom:16,display:'flex',gap:12,alignItems:'center',flexWrap:'wrap' }}>
                <div style={{ flex:1,minWidth:0 }}>
                  <div style={{ fontWeight:700,color:'#1f2937',fontSize:16,fontFamily:'monospace' }}>{activeTable}</div>
                  <div style={{ color:'#9ca3af',fontSize:12 }}>~{tableRowCount(activeTable).toLocaleString()} rows · {columns.length} columns</div>
                </div>

                <select value={searchCol} onChange={e => setSearchCol(e.target.value)}
                  style={{ padding:'7px 10px',border:'1px solid #d1d5db',borderRadius:7,fontSize:12,background:'#fff',maxWidth:160,fontFamily:'monospace' }}>
                  {columns.map(c => <option key={c.column_name} value={c.column_name}>{c.column_name}</option>)}
                </select>
                <input value={search} onChange={e => setSearch(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && fetchRows(activeTable, 1)}
                  placeholder="Search value…"
                  style={{ padding:'7px 12px',border:'1px solid #d1d5db',borderRadius:7,fontSize:13,width:180 }} />
                <button onClick={() => fetchRows(activeTable, 1)}
                  style={{ background:'#0b3d2e',color:'#c9a84c',border:'none',padding:'7px 16px',borderRadius:7,cursor:'pointer',fontWeight:600,fontSize:13 }}>
                  Search
                </button>
                <button onClick={() => { setSearch(''); fetchRows(activeTable, 1); }}
                  style={{ background:'#f3f4f6',color:'#374151',border:'1px solid #e5e7eb',padding:'7px 12px',borderRadius:7,cursor:'pointer',fontSize:12 }}>
                  Clear
                </button>
              </div>

              {error && <div style={{ background:'#fef2f2',border:'1px solid #fecaca',borderRadius:8,padding:12,color:'#dc2626',marginBottom:14,fontSize:13 }}>{error}</div>}

              {/* Schema strip */}
              <div style={{ background:'#fff',borderRadius:12,border:'1px solid #e5e7eb',overflow:'hidden',marginBottom:16 }}>
                <div style={{ padding:'10px 16px',background:'#f9fafb',borderBottom:'1px solid #e5e7eb',display:'flex',gap:6,flexWrap:'wrap' }}>
                  {columns.map(c => (
                    <span key={c.column_name} title={`${c.data_type} · nullable: ${c.is_nullable}`}
                      style={{ background: SENSITIVE_COLS.has(c.column_name)?'#fef2f2':'#f3f4f6', color: SENSITIVE_COLS.has(c.column_name)?'#ef4444':'#374151', padding:'3px 8px',borderRadius:4,fontSize:11,fontFamily:'monospace',border:'1px solid #e5e7eb' }}>
                      <span style={{ color:'#9ca3af',marginRight:3 }}>{dataTypeIcon(c.data_type)}</span>
                      {c.column_name}
                    </span>
                  ))}
                </div>

                {/* Data table */}
                <div style={{ overflowX:'auto' }}>
                  <table style={{ width:'100%',borderCollapse:'collapse',fontSize:12 }}>
                    <thead>
                      <tr style={{ background:'#f9fafb' }}>
                        {columns.slice(0, 8).map(c => (
                          <th key={c.column_name} style={{ padding:'9px 12px',textAlign:'left',fontWeight:600,color:'#6b7280',borderBottom:'1px solid #e5e7eb',whiteSpace:'nowrap',fontFamily:'monospace',fontSize:11 }}>
                            {c.column_name}
                          </th>
                        ))}
                        {columns.length > 8 && (
                          <th style={{ padding:'9px 12px',textAlign:'left',fontWeight:600,color:'#9ca3af',borderBottom:'1px solid #e5e7eb',fontSize:11 }}>
                            +{columns.length - 8} more
                          </th>
                        )}
                        <th style={{ padding:'9px 12px',textAlign:'left',fontWeight:600,color:'#6b7280',borderBottom:'1px solid #e5e7eb',fontSize:11 }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loadingRows ? (
                        <tr><td colSpan={10} style={{ padding:32,textAlign:'center',color:'#9ca3af' }}>Loading…</td></tr>
                      ) : rows.length === 0 ? (
                        <tr><td colSpan={10} style={{ padding:32,textAlign:'center',color:'#9ca3af' }}>No rows found.</td></tr>
                      ) : rows.map((row, ri) => (
                        <tr key={ri} style={{ borderBottom:'1px solid #f3f4f6' }}
                          onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                          onMouseLeave={e => e.currentTarget.style.background = '#fff'}>
                          {columns.slice(0, 8).map(c => (
                            <td key={c.column_name} style={{ padding:'9px 12px',color:'#374151',maxWidth:160,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontFamily:'monospace' }}>
                              {SENSITIVE_COLS.has(c.column_name)
                                ? <span style={{ color:'#d1d5db',fontStyle:'italic' }}>••••••</span>
                                : fmt(row[c.column_name])
                              }
                            </td>
                          ))}
                          {columns.length > 8 && <td style={{ padding:'9px 12px',color:'#9ca3af',fontSize:11 }}>…</td>}
                          <td style={{ padding:'9px 12px' }}>
                            <div style={{ display:'flex',gap:4 }}>
                              <button onClick={() => setViewRow(row)}   style={btnSm('#eff6ff','#3b82f6','1px solid #bfdbfe')}>👁 View</button>
                              <button onClick={() => setEditRow(row)}   style={btnSm('#f0fdf4','#15803d','1px solid #bbf7d0')}>✏️</button>
                              <button onClick={() => setDeleteRow(row)} style={btnSm('#fef2f2','#ef4444','1px solid #fecaca')}>🗑️</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',padding:'12px 16px',borderTop:'1px solid #e5e7eb',background:'#f9fafb' }}>
                    <span style={{ color:'#6b7280',fontSize:12 }}>
                      {((pagination.page-1)*50)+1}–{Math.min(pagination.page*50, pagination.total)} of {pagination.total.toLocaleString()} rows
                    </span>
                    <div style={{ display:'flex',gap:6 }}>
                      <button onClick={() => fetchRows(activeTable, pagination.page-1)} disabled={pagination.page<=1}
                        style={{ padding:'5px 12px',border:'1px solid #d1d5db',borderRadius:6,cursor:pagination.page<=1?'not-allowed':'pointer',background:'#fff',color:'#374151',fontSize:12 }}>← Prev</button>
                      <span style={{ padding:'5px 12px',fontSize:12,color:'#374151' }}>Page {pagination.page}/{pagination.totalPages}</span>
                      <button onClick={() => fetchRows(activeTable, pagination.page+1)} disabled={pagination.page>=pagination.totalPages}
                        style={{ padding:'5px 12px',border:'1px solid #d1d5db',borderRadius:6,cursor:pagination.page>=pagination.totalPages?'not-allowed':'pointer',background:'#fff',color:'#374151',fontSize:12 }}>Next →</button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modals */}
      {viewRow && (
        <ViewRowModal
          table={activeTable} row={viewRow} columns={columns}
          onClose={() => setViewRow(null)}
          onEdit={() => { setEditRow(viewRow); setViewRow(null); }}
          onDelete={() => { setDeleteRow(viewRow); setViewRow(null); }}
        />
      )}
      {editRow && (
        <EditRowModal
          table={activeTable} row={editRow} columns={columns}
          onClose={() => setEditRow(null)}
          onSaved={updated => {
            setRows(prev => prev.map(r => r.id === updated.id ? updated : r));
            showToast('Row updated successfully.');
          }}
        />
      )}
      {deleteRow && (
        <DeleteRowModal
          table={activeTable} row={deleteRow}
          onClose={() => setDeleteRow(null)}
          onDeleted={() => { refreshRows(); showToast('Row deleted.'); }}
        />
      )}
    </div>
  );
}
