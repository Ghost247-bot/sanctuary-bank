import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import apiService from '../../services/api';

// ── Helpers ────────────────────────────────────────────────────────────────────
const fmt = n => n >= 1e6 ? (n/1e6).toFixed(1)+'M' : n >= 1e3 ? (n/1e3).toFixed(1)+'K' : (n||0).toString();
const fmtC = n => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n||0);
const fmtFull = n => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n||0);
const timeAgo = d => {
  if (!d) return '—';
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60)    return `${s}s ago`;
  if (s < 3600)  return `${Math.floor(s/60)}m ago`;
  if (s < 86400) return `${Math.floor(s/3600)}h ago`;
  return new Date(d).toLocaleDateString();
};
const typeColors   = {deposit:'#10b981',withdrawal:'#ef4444',transfer:'#3b82f6',payment:'#f59e0b',fee:'#8b5cf6'};
const statusColors = {completed:'#10b981',pending:'#f59e0b',failed:'#ef4444',cancelled:'#6b7280'};
const roleColors   = {super_admin:'#ef4444',admin:'#f59e0b',manager:'#8b5cf6',employee:'#3b82f6',customer:'#6b7280'};
const actionColor  = (a='') => {
  if (a.includes('DELETE')||a.includes('REJECTED')) return '#ef4444';
  if (a.includes('APPROVED')||a.includes('CREATED')) return '#10b981';
  if (a.includes('CHANGED')||a.includes('UPDATED'))  return '#f59e0b';
  if (a.includes('LOGIN'))  return '#3b82f6';
  return '#6b7280';
};

// ── Sub-components ─────────────────────────────────────────────────────────────
const Badge = ({ label, color }) => (
  <span style={{background:color+'18',color,padding:'2px 8px',borderRadius:20,fontSize:11,fontWeight:600,whiteSpace:'nowrap'}}>{label}</span>
);

const StatCard = ({ label, value, sub, color, icon, onClick, alert }) => (
  <div onClick={onClick} style={{
    background:'#fff', borderRadius:12, padding:'22px', border:'1px solid #e5e7eb',
    borderLeft:`4px solid ${color}`, cursor:onClick?'pointer':'default',
    transition:'box-shadow 0.2s,transform 0.15s', boxShadow:'0 1px 3px rgba(0,0,0,0.06)',
    position:'relative', overflow:'hidden'
  }}
    onMouseEnter={e=>{ if(onClick){ e.currentTarget.style.boxShadow='0 6px 20px rgba(0,0,0,0.12)'; e.currentTarget.style.transform='translateY(-2px)'; }}}
    onMouseLeave={e=>{ e.currentTarget.style.boxShadow='0 1px 3px rgba(0,0,0,0.06)'; e.currentTarget.style.transform='translateY(0)'; }}
  >
    {alert > 0 && <div style={{position:'absolute',top:10,right:10,background:'#ef4444',color:'#fff',borderRadius:'50%',width:20,height:20,display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700}}>{alert}</div>}
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}>
      <div>
        <div style={{color:'#6b7280',fontSize:12,marginBottom:8,fontWeight:500,textTransform:'uppercase',letterSpacing:0.5}}>{label}</div>
        <div style={{fontSize:30,fontWeight:800,color:'#1f2937',lineHeight:1}}>{value}</div>
        {sub && <div style={{color,fontSize:12,marginTop:8,fontWeight:600}}>{sub}</div>}
      </div>
      <div style={{width:44,height:44,background:color+'18',borderRadius:10,display:'flex',alignItems:'center',justifyContent:'center',fontSize:22,flexShrink:0}}>{icon}</div>
    </div>
  </div>
);

const ProgressBar = ({ label, value, total, color }) => {
  const pct = total ? Math.round((value/total)*100) : 0;
  return (
    <div style={{marginBottom:14}}>
      <div style={{display:'flex',justifyContent:'space-between',marginBottom:5}}>
        <span style={{fontSize:13,color:'#374151'}}>{label}</span>
        <span style={{fontSize:13,fontWeight:700,color:'#1f2937'}}>{fmt(value)} <span style={{fontWeight:400,color:'#9ca3af'}}>({pct}%)</span></span>
      </div>
      <div style={{height:8,background:'#f3f4f6',borderRadius:4,overflow:'hidden'}}>
        <div style={{height:'100%',width:`${pct}%`,background:color,borderRadius:4,transition:'width 0.8s ease'}}/>
      </div>
    </div>
  );
};

const BarChart = ({ data, valueKey, labelKey, color='#3b82f6', height=110 }) => {
  const max = Math.max(...data.map(d => d[valueKey]||0), 1);
  return (
    <div style={{display:'flex',alignItems:'flex-end',gap:5,height,paddingTop:4}}>
      {data.map((d,i) => (
        <div key={i} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'flex-end',height:'100%',gap:3}}>
          <div style={{fontSize:8,color:'#9ca3af',textAlign:'center',whiteSpace:'nowrap'}}>
            {fmtC(d[valueKey]).replace(/\$|,/g,'')}
          </div>
          <div
            title={`${new Date(d[labelKey]).toLocaleDateString()}: ${fmtC(d[valueKey])}`}
            style={{width:'100%',background:color,borderRadius:'3px 3px 0 0',
              height:`${Math.max(3,(d[valueKey]/max)*75)}%`,transition:'height 0.7s ease'}}
          />
          <div style={{fontSize:8,color:'#9ca3af',textAlign:'center',whiteSpace:'nowrap'}}>
            {d[labelKey] ? new Date(d[labelKey]).toLocaleDateString(undefined,{weekday:'short'}) : ''}
          </div>
        </div>
      ))}
    </div>
  );
};

const SectionHeader = ({ title, action, onAction }) => (
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
    <h2 style={{margin:0,fontSize:15,fontWeight:700,color:'#1f2937'}}>{title}</h2>
    {action && <button onClick={onAction} style={{background:'none',border:'none',color:'#3b82f6',cursor:'pointer',fontSize:13,fontWeight:600,padding:'4px 8px'}}>{action} →</button>}
  </div>
);

// ── Main Component ─────────────────────────────────────────────────────────────
export default function AdminDashboard({ user }) {
  const navigate = useNavigate();
  const [stats, setStats]         = useState(null);
  const [ext, setExt]             = useState(null);
  const [loading, setLoading]     = useState(true);
  const [extLoading, setExtLoading] = useState(true);
  const [error, setError]         = useState('');
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [activeTab, setActiveTab] = useState('transactions');
  const [approvingLoan, setApprovingLoan] = useState(null);

  // Guard: prevents concurrent or double-mount (StrictMode) fetch storms
  const fetchingRef = useRef(false);

  const fetchStats = useCallback(async () => {
    try {
      const res = await apiService.request('/admin/stats');
      if (res.success) { setStats(res.data); setLastRefresh(new Date()); setError(''); }
    } catch (err) {
      if (err?.status !== 429) setError('Failed to load stats — is the backend running?');
    } finally { setLoading(false); }
  }, []);

  const fetchExtended = useCallback(async () => {
    try {
      const res = await apiService.request('/admin/dashboard-extended');
      if (res.success) setExt(res.data);
    } catch { /* non-critical */ }
    finally { setExtLoading(false); }
  }, []);

  const fetchAll = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      await Promise.all([fetchStats(), fetchExtended()]);
    } finally {
      fetchingRef.current = false;
    }
  }, [fetchStats, fetchExtended]);

  useEffect(() => {
    fetchAll();
    // Poll every 2 minutes — safe well within 300 req/15min limit
    const t = setInterval(fetchAll, 120_000);
    return () => clearInterval(t);
  }, [fetchAll]);

  const handleApproveLoan = async (loanId, status) => {
    setApprovingLoan(loanId);
    try {
      await apiService.request(`/admin/loans/${loanId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      fetchExtended();
      fetchStats();
    } catch { alert('Action failed.'); }
    finally { setApprovingLoan(null); }
  };

  if (loading) return (
    <div style={{display:'flex',justifyContent:'center',alignItems:'center',height:320}}>
      <div style={{textAlign:'center'}}>
        <div style={{fontSize:40,marginBottom:12,animation:'spin 1s linear infinite'}}>⏳</div>
        <div style={{color:'#6b7280',fontSize:15}}>Loading dashboard…</div>
      </div>
    </div>
  );

  if (error) return (
    <div style={{background:'#fef2f2',border:'1px solid #fecaca',borderRadius:12,padding:24,color:'#dc2626'}}>
      <strong>⚠️ Error:</strong> {error}
      <button onClick={() => { fetchStats(); fetchExtended(); }} style={{marginLeft:16,background:'#dc2626',color:'#fff',border:'none',padding:'6px 14px',borderRadius:6,cursor:'pointer'}}>Retry</button>
    </div>
  );

  const d = stats || {};
  const e = ext || {};

  // Fill missing chart days
  const chartData = (() => {
    const days = [];
    for (let i=6; i>=0; i--) {
      const dt = new Date(); dt.setDate(dt.getDate()-i);
      const key = dt.toISOString().slice(0,10);
      const found = (e.volumeChart||[]).find(r => r.day && r.day.toString().slice(0,10) === key);
      days.push({ day: key, volume: found ? found.volume : 0, count: found ? found.count : 0 });
    }
    return days;
  })();

  return (
    <div style={{maxWidth:1400}}>

      {/* ── Top header ──────────────────────────────────────────────────── */}
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:28}}>
        <div>
          <h1 style={{margin:0,fontSize:26,fontWeight:800,color:'#1f2937'}}>Admin Dashboard</h1>
          <p style={{margin:'6px 0 0',color:'#6b7280',fontSize:14}}>
            Welcome back, <strong>{user?.firstName}</strong>. Here's what's happening right now.
          </p>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:12}}>
          <span style={{color:'#9ca3af',fontSize:12}}>Updated {lastRefresh.toLocaleTimeString()}</span>
          <button onClick={fetchAll}
            style={{background:'#0b3d2e',color:'#c9a84c',border:'none',padding:'9px 18px',borderRadius:8,cursor:'pointer',fontSize:13,fontWeight:700}}>
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* ── Admin Banner Section ─────────────────────────────────────────────── */}
      <div style={{
        background: 'linear-gradient(135deg, #0b3d2e 0%, #1a5f47 100%)',
        borderRadius: 16,
        padding: 24,
        marginBottom: 28,
        color: '#fff',
        position: 'relative',
        overflow: 'hidden',
        boxShadow: '0 4px 20px rgba(11, 61, 46, 0.15)'
      }}>
        {/* Background pattern */}
        <div style={{
          position: 'absolute',
          top: 0,
          right: 0,
          width: 200,
          height: 200,
          background: 'radial-gradient(circle, rgba(201, 168, 76, 0.1) 0%, transparent 70%)',
          borderRadius: '50%',
          transform: 'translate(50%, -50%)'
        }} />
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 1 }}>
          <div style={{ flex: 1 }}>
            <h2 style={{ margin: '0 0 8px 0', fontSize: 20, fontWeight: 700, color: '#c9a84c' }}>
              🏦 Banking Administration Center
            </h2>
            <p style={{ margin: 0, fontSize: 14, color: 'rgba(255, 255, 255, 0.9)', lineHeight: 1.5 }}>
              Manage users, monitor transactions, oversee loan applications, and maintain system security. 
              Your role: <strong style={{ color: '#c9a84c' }}>{user?.role || 'Admin'}</strong>
            </p>
            <div style={{ display: 'flex', gap: 16, marginTop: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981' }} />
                <span style={{ fontSize: 12, color: 'rgba(255, 255, 255, 0.8)' }}>System Operational</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#f59e0b' }} />
                <span style={{ fontSize: 12, color: 'rgba(255, 255, 255, 0.8)' }}>
                  {d.sessions?.active || 0} Active Sessions
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#3b82f6' }} />
                <span style={{ fontSize: 12, color: 'rgba(255, 255, 255, 0.8)' }}>
                  Last update: {lastRefresh.toLocaleTimeString()}
                </span>
              </div>
            </div>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
            <button
              onClick={() => navigate('/admin/users')}
              style={{
                background: 'rgba(255, 255, 255, 0.15)',
                color: '#fff',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                padding: '8px 16px',
                borderRadius: 8,
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
                transition: 'all 0.2s',
                backdropFilter: 'blur(10px)'
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.25)';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.15)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              👥 Manage Users
            </button>
            <button
              onClick={() => navigate('/admin/audit')}
              style={{
                background: 'rgba(201, 168, 76, 0.2)',
                color: '#c9a84c',
                border: '1px solid rgba(201, 168, 76, 0.3)',
                padding: '8px 16px',
                borderRadius: 8,
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
                transition: 'all 0.2s'
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = 'rgba(201, 168, 76, 0.3)';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = 'rgba(201, 168, 76, 0.2)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              📋 View Audit Log
            </button>
          </div>
        </div>
      </div>

      {/* ── Promotional Banner Button ─────────────────────────────────────────── */}
      <div style={{ marginBottom: 24 }}>
        <div
          onClick={() => alert('Banner clicked! Navigate to reports section.')}
          style={{
            background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
            borderRadius: 12,
            padding: 20,
            cursor: 'pointer',
            position: 'relative',
            overflow: 'hidden',
            boxShadow: '0 4px 15px rgba(59, 130, 246, 0.2)',
            transition: 'all 0.3s ease',
            border: '2px solid #3b82f6',
            minHeight: 100
          }}
          onMouseEnter={e => {
            e.currentTarget.style.transform = 'translateY(-2px)';
            e.currentTarget.style.boxShadow = '0 8px 25px rgba(59, 130, 246, 0.3)';
            e.currentTarget.style.borderColor = '#60a5fa';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 4px 15px rgba(59, 130, 246, 0.2)';
            e.currentTarget.style.borderColor = '#3b82f6';
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{
                  width: 48,
                  height: 48,
                  background: 'rgba(255, 255, 255, 0.2)',
                  borderRadius: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 24
                }}>
                  📊
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#fff' }}>
                    Advanced Analytics & Reports
                  </h3>
                  <p style={{ margin: 0, fontSize: 13, color: 'rgba(255, 255, 255, 0.8)', lineHeight: 1.4 }}>
                    Generate comprehensive reports, analyze trends, and export detailed insights
                  </p>
                  <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
                    <span style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.7)', background: 'rgba(255, 255, 255, 0.1)', padding: '2px 8px', borderRadius: 4 }}>
                      ✓ Real-time Data
                    </span>
                    <span style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.7)', background: 'rgba(255, 255, 255, 0.1)', padding: '2px 8px', borderRadius: 4 }}>
                      ✓ Export Options
                    </span>
                    <span style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.7)', background: 'rgba(255, 255, 255, 0.1)', padding: '2px 8px', borderRadius: 4 }}>
                      ✓ Custom Reports
                    </span>
                  </div>
                </div>
              </div>
            </div>
            
            <div style={{
              background: 'rgba(255, 255, 255, 0.15)',
              borderRadius: 8,
              padding: '12px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              border: '1px solid rgba(255, 255, 255, 0.2)'
            }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#fff' }}>Launch Analytics</span>
              <span style={{ fontSize: 16 }}>→</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Alert banner for pending actions ────────────────────────────── */}
      {((e.pendingLoans||[]).length > 0 || e.kycPending > 0 || (e.failedLast24h?.count||0) > 0) && (
        <div style={{display:'flex',gap:12,marginBottom:24,flexWrap:'wrap'}}>
          {(e.pendingLoans||[]).length > 0 && (
            <div onClick={() => navigate('/admin/loans')} style={{flex:1,minWidth:200,background:'#fffbeb',border:'1px solid #fde68a',borderRadius:10,padding:'12px 18px',cursor:'pointer',display:'flex',alignItems:'center',gap:10}}>
              <span style={{fontSize:20}}>⏳</span>
              <div><div style={{fontWeight:700,color:'#92400e',fontSize:13}}>{e.pendingLoans.length} Loan{e.pendingLoans.length>1?'s':''} Awaiting Approval</div><div style={{color:'#b45309',fontSize:12}}>Click to review</div></div>
            </div>
          )}
          {e.kycPending > 0 && (
            <div onClick={() => navigate('/admin/users')} style={{flex:1,minWidth:200,background:'#eff6ff',border:'1px solid #bfdbfe',borderRadius:10,padding:'12px 18px',cursor:'pointer',display:'flex',alignItems:'center',gap:10}}>
              <span style={{fontSize:20}}>🪪</span>
              <div><div style={{fontWeight:700,color:'#1e40af',fontSize:13}}>{e.kycPending} KYC Verifications Pending</div><div style={{color:'#3b82f6',fontSize:12}}>Click to review users</div></div>
            </div>
          )}
          {(e.failedLast24h?.count||0) > 0 && (
            <div onClick={() => navigate('/admin/transactions')} style={{flex:1,minWidth:200,background:'#fef2f2',border:'1px solid #fecaca',borderRadius:10,padding:'12px 18px',cursor:'pointer',display:'flex',alignItems:'center',gap:10}}>
              <span style={{fontSize:20}}>⚠️</span>
              <div><div style={{fontWeight:700,color:'#b91c1c',fontSize:13}}>{e.failedLast24h.count} Failed Transactions (24h)</div><div style={{color:'#ef4444',fontSize:12}}>{fmtFull(e.failedLast24h.volume)} affected volume</div></div>
            </div>
          )}
        </div>
      )}

      {/* ── KPI stat cards ───────────────────────────────────────────────── */}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:16,marginBottom:28}}>
        <StatCard label="Total Users"        value={fmt(d.users?.total)}         sub={`${fmt(d.users?.active)} active`}              color="#3b82f6" icon="👥" onClick={() => navigate('/admin/users')} />
        <StatCard label="Active Accounts"    value={fmt(d.accounts?.active)}      sub={`${fmt(d.accounts?.total)} total`}              color="#10b981" icon="🏦" onClick={() => navigate('/admin/accounts')} />
        <StatCard label="Transactions Today" value={fmt(d.transactions?.today)}   sub={`${fmt(d.transactions?.pending)} pending`}       color="#f59e0b" icon="💳" onClick={() => navigate('/admin/transactions')} />
        <StatCard label="Loans Pending"      value={fmt(d.loans?.pending)}        sub={`${fmt(d.loans?.active)} active`}               color="#8b5cf6" icon="🏠" onClick={() => navigate('/admin/loans')} alert={d.loans?.pending} />
        <StatCard label="Total Volume"       value={fmtC(d.volume?.total)}        sub={`${fmtC(d.volume?.today)} today`}               color="#ec4899" icon="💰" />
        <StatCard label="Active Sessions"    value={fmt(d.sessions?.active)}      sub="logged-in users"                                color="#06b6d4" icon="🔐" onClick={() => navigate('/admin/sessions')} />
        <StatCard label="New Users Today"    value={fmt(d.newUsersToday)}         sub="registrations"                                  color="#84cc16" icon="🆕" />
        <StatCard label="Failed Txns"        value={fmt(d.transactions?.failed)}  sub={`${fmt(d.transactions?.completed)} completed`}   color="#ef4444" icon="⛔" alert={d.transactions?.failed} />
      </div>

      {/* ── Row 2: Volume chart + Transaction breakdown ──────────────────── */}
      <div style={{display:'grid',gridTemplateColumns:'2fr 1fr',gap:20,marginBottom:20}}>

        {/* 7-day volume chart */}
        <div style={{background:'#fff',borderRadius:12,padding:24,border:'1px solid #e5e7eb',boxShadow:'0 1px 3px rgba(0,0,0,0.05)'}}>
          <SectionHeader title="7-Day Transaction Volume" />
          <div style={{display:'flex',gap:24,marginBottom:16}}>
            {[
              {label:'Total Volume',value:fmtC(chartData.reduce((s,r)=>s+r.volume,0)),color:'#3b82f6'},
              {label:'Total Transactions',value:fmt(chartData.reduce((s,r)=>s+r.count,0)),color:'#10b981'},
              {label:'Avg / Day',value:fmtC(chartData.reduce((s,r)=>s+r.volume,0)/Math.max(chartData.filter(r=>r.volume>0).length,1)),color:'#f59e0b'},
            ].map(s=>(
              <div key={s.label} style={{flex:1,background:s.color+'08',borderRadius:8,padding:'10px 14px',borderLeft:`3px solid ${s.color}`}}>
                <div style={{fontSize:11,color:'#6b7280',marginBottom:4,fontWeight:500}}>{s.label}</div>
                <div style={{fontSize:18,fontWeight:800,color:'#1f2937'}}>{s.value}</div>
              </div>
            ))}
          </div>
          {extLoading ? (
            <div style={{height:110,display:'flex',alignItems:'center',justifyContent:'center',color:'#9ca3af',fontSize:13}}>Loading chart…</div>
          ) : (
            <BarChart data={chartData} valueKey="volume" labelKey="day" color="#3b82f6" height={110} />
          )}
        </div>

        {/* Transaction status breakdown */}
        <div style={{background:'#fff',borderRadius:12,padding:24,border:'1px solid #e5e7eb'}}>
          <SectionHeader title="Transaction Breakdown" action="View All" onAction={() => navigate('/admin/transactions')} />
          <ProgressBar label="Completed" value={d.transactions?.completed||0} total={d.transactions?.total||1} color="#10b981" />
          <ProgressBar label="Pending"   value={d.transactions?.pending  ||0} total={d.transactions?.total||1} color="#f59e0b" />
          <ProgressBar label="Failed"    value={d.transactions?.failed   ||0} total={d.transactions?.total||1} color="#ef4444" />
          <div style={{marginTop:20,paddingTop:16,borderTop:'1px solid #f3f4f6'}}>
            <div style={{fontSize:12,color:'#6b7280',marginBottom:10,fontWeight:600,textTransform:'uppercase',letterSpacing:0.5}}>Loan Portfolio</div>
            {[
              {label:'Active',   value:d.loans?.active   ||0, color:'#10b981'},
              {label:'Pending',  value:d.loans?.pending  ||0, color:'#f59e0b'},
              {label:'Defaulted',value:d.loans?.defaulted||0, color:'#ef4444'},
            ].map(item=>(
              <div key={item.label} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'7px 0',borderBottom:'1px solid #f9fafb'}}>
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <div style={{width:8,height:8,borderRadius:'50%',background:item.color}}/>
                  <span style={{fontSize:13,color:'#374151'}}>{item.label}</span>
                </div>
                <span style={{fontSize:16,fontWeight:700,color:item.color}}>{fmt(item.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Row 3: Activity feed tabs + Pending loans ────────────────────── */}
      <div style={{display:'grid',gridTemplateColumns:'3fr 2fr',gap:20,marginBottom:20}}>

        {/* Tabbed activity feed */}
        <div style={{background:'#fff',borderRadius:12,border:'1px solid #e5e7eb',overflow:'hidden'}}>
          {/* Tabs */}
          <div style={{display:'flex',borderBottom:'1px solid #e5e7eb',padding:'0 24px'}}>
            {[
              {id:'transactions',label:'Recent Transactions'},
              {id:'users',label:'New Users'},
              {id:'audit',label:'Audit Events'},
            ].map(tab=>(
              <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
                padding:'14px 18px',background:'none',border:'none',cursor:'pointer',
                fontSize:13,fontWeight: activeTab===tab.id ? 700 : 500,
                color: activeTab===tab.id ? '#0b3d2e' : '#6b7280',
                borderBottom: activeTab===tab.id ? '2px solid #0b3d2e' : '2px solid transparent',
                marginBottom:-1,transition:'all 0.15s',whiteSpace:'nowrap'
              }}>{tab.label}</button>
            ))}
          </div>

          <div style={{padding:'0 0 4px'}}>
            {/* Recent Transactions tab */}
            {activeTab==='transactions' && (
              extLoading ? <div style={{padding:30,textAlign:'center',color:'#9ca3af'}}>Loading…</div> :
              (e.recentTransactions||[]).length === 0 ? <div style={{padding:30,textAlign:'center',color:'#9ca3af'}}>No transactions yet.</div> :
              (e.recentTransactions||[]).map((t,i) => (
                <div key={t.id} style={{display:'flex',alignItems:'center',gap:14,padding:'13px 24px',borderBottom:'1px solid #f9fafb',
                  background: i%2===0?'#fff':'#fafafa'}}>
                  <div style={{width:36,height:36,borderRadius:'50%',background:(typeColors[t.type]||'#6b7280')+'20',
                    display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,flexShrink:0}}>
                    {t.type==='deposit'?'⬇️':t.type==='withdrawal'?'⬆️':t.type==='transfer'?'↔️':t.type==='payment'?'💸':'💱'}
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontWeight:600,color:'#1f2937',fontSize:13}}>
                      {t.from?.name || 'External'} → {t.to?.name || 'External'}
                    </div>
                    <div style={{color:'#6b7280',fontSize:11,marginTop:2}}>
                      {t.description || t.type} · {timeAgo(t.createdAt)}
                    </div>
                  </div>
                  <div style={{textAlign:'right',flexShrink:0}}>
                    <div style={{fontWeight:700,fontSize:14,color:t.type==='deposit'?'#10b981':t.type==='withdrawal'?'#ef4444':'#1f2937'}}>
                      {t.type==='deposit'?'+':t.type==='withdrawal'?'-':''}{fmtFull(t.amount)}
                    </div>
                    <Badge label={t.status} color={statusColors[t.status]||'#6b7280'} />
                  </div>
                </div>
              ))
            )}

            {/* Recent Users tab */}
            {activeTab==='users' && (
              extLoading ? <div style={{padding:30,textAlign:'center',color:'#9ca3af'}}>Loading…</div> :
              (e.recentUsers||[]).length === 0 ? <div style={{padding:30,textAlign:'center',color:'#9ca3af'}}>No users yet.</div> :
              (e.recentUsers||[]).map((u,i)=>(
                <div key={u.id} style={{display:'flex',alignItems:'center',gap:14,padding:'13px 24px',borderBottom:'1px solid #f9fafb',
                  background:i%2===0?'#fff':'#fafafa'}}>
                  <div style={{width:36,height:36,background:'#c9a84c',borderRadius:'50%',display:'flex',alignItems:'center',
                    justifyContent:'center',fontWeight:700,color:'#0b3d2e',fontSize:13,flexShrink:0}}>
                    {u.firstName?.[0]}{u.lastName?.[0]}
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontWeight:600,color:'#1f2937',fontSize:13}}>{u.firstName} {u.lastName}</div>
                    <div style={{color:'#6b7280',fontSize:11,marginTop:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{u.email}</div>
                  </div>
                  <div style={{display:'flex',flexDirection:'column',alignItems:'flex-end',gap:4,flexShrink:0}}>
                    <Badge label={u.role} color={roleColors[u.role]||'#6b7280'} />
                    <Badge label={u.kycStatus||'pending'} color={u.kycStatus==='verified'?'#10b981':u.kycStatus==='rejected'?'#ef4444':'#f59e0b'} />
                  </div>
                  <div style={{color:'#9ca3af',fontSize:11,flexShrink:0}}>{timeAgo(u.createdAt)}</div>
                </div>
              ))
            )}

            {/* Audit events tab */}
            {activeTab==='audit' && (
              extLoading ? <div style={{padding:30,textAlign:'center',color:'#9ca3af'}}>Loading…</div> :
              (e.recentAudit||[]).length === 0 ? <div style={{padding:30,textAlign:'center',color:'#9ca3af'}}>No audit events.</div> :
              (e.recentAudit||[]).map((l,i)=>(
                <div key={l.id} style={{display:'flex',alignItems:'center',gap:14,padding:'12px 24px',borderBottom:'1px solid #f9fafb',
                  background:i%2===0?'#fff':'#fafafa'}}>
                  <div style={{width:8,height:8,borderRadius:'50%',background:actionColor(l.action),flexShrink:0}}/>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontWeight:600,color:'#1f2937',fontSize:13}}>{l.action.replace(/_/g,' ')}</div>
                    <div style={{color:'#6b7280',fontSize:11,marginTop:2}}>
                      {l.user ? `${l.user.name}` : 'System'} · {l.resourceType}
                    </div>
                  </div>
                  <div style={{textAlign:'right',flexShrink:0}}>
                    <div style={{fontFamily:'monospace',fontSize:11,color:'#9ca3af'}}>{l.ipAddress||'—'}</div>
                    <div style={{color:'#9ca3af',fontSize:11}}>{timeAgo(l.createdAt)}</div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div style={{padding:'12px 24px',borderTop:'1px solid #f3f4f6',background:'#fafafa'}}>
            <button onClick={() => navigate(activeTab==='transactions'?'/admin/transactions':activeTab==='users'?'/admin/users':'/admin/audit')}
              style={{background:'none',border:'none',color:'#3b82f6',cursor:'pointer',fontSize:13,fontWeight:600}}>
              View all {activeTab} →
            </button>
          </div>
        </div>

        {/* Pending loan approvals */}
        <div style={{background:'#fff',borderRadius:12,border:'1px solid #e5e7eb',overflow:'hidden'}}>
          <div style={{padding:'20px 20px 0'}}>
            <SectionHeader title="⏳ Pending Loan Approvals" action="View All" onAction={() => navigate('/admin/loans')} />
          </div>
          {extLoading ? (
            <div style={{padding:30,textAlign:'center',color:'#9ca3af'}}>Loading…</div>
          ) : (e.pendingLoans||[]).length === 0 ? (
            <div style={{padding:'20px 24px',textAlign:'center'}}>
              <div style={{fontSize:32,marginBottom:8}}>✅</div>
              <div style={{color:'#6b7280',fontSize:13}}>No pending loan applications.</div>
            </div>
          ) : (e.pendingLoans||[]).map((l,i)=>(
            <div key={l.id} style={{padding:'14px 20px',borderBottom:'1px solid #f3f4f6',background:i%2===0?'#fff':'#fafafa'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:8}}>
                <div>
                  <div style={{fontWeight:700,fontSize:13,color:'#1f2937'}}>{l.applicant?.name}</div>
                  <div style={{fontSize:11,color:'#6b7280'}}>{l.applicant?.email}</div>
                </div>
                <div style={{textAlign:'right'}}>
                  <div style={{fontWeight:800,fontSize:15,color:'#1f2937'}}>{fmtFull(l.amount)}</div>
                  <div style={{fontSize:11,color:'#6b7280',textTransform:'capitalize'}}>{l.loanType}</div>
                </div>
              </div>
              {l.purpose && <div style={{fontSize:11,color:'#6b7280',marginBottom:8,fontStyle:'italic'}}>"{l.purpose}"</div>}
              <div style={{display:'flex',gap:6}}>
                <button
                  onClick={() => handleApproveLoan(l.id,'approved')}
                  disabled={approvingLoan === l.id}
                  style={{flex:1,background:'#10b981',color:'#fff',border:'none',padding:'7px',borderRadius:6,cursor:'pointer',fontWeight:700,fontSize:12}}>
                  {approvingLoan===l.id ? '…' : '✓ Approve'}
                </button>
                <button
                  onClick={() => handleApproveLoan(l.id,'rejected')}
                  disabled={approvingLoan === l.id}
                  style={{flex:1,background:'#fef2f2',color:'#ef4444',border:'1px solid #fecaca',padding:'7px',borderRadius:6,cursor:'pointer',fontWeight:700,fontSize:12}}>
                  ✗ Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Row 4: User distribution + Account type breakdown ───────────── */}
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20,marginBottom:20}}>

        {/* User role + KYC distribution */}
        <div style={{background:'#fff',borderRadius:12,padding:24,border:'1px solid #e5e7eb'}}>
          <SectionHeader title="👥 User Distribution" action="Manage Users" onAction={() => navigate('/admin/users')} />
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20}}>
            {/* Role breakdown */}
            <div>
              <div style={{fontSize:11,fontWeight:700,color:'#6b7280',textTransform:'uppercase',letterSpacing:0.5,marginBottom:12}}>By Role</div>
              {extLoading ? <div style={{color:'#9ca3af',fontSize:13}}>Loading…</div> : (() => {
                const total = (e.roleDist||[]).reduce((s,r)=>s+r.total,0)||1;
                return (e.roleDist||[]).map(r => (
                  <div key={r.role} style={{marginBottom:10}}>
                    <div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}>
                      <div style={{display:'flex',alignItems:'center',gap:6}}>
                        <div style={{width:8,height:8,borderRadius:'50%',background:roleColors[r.role]||'#6b7280'}}/>
                        <span style={{fontSize:12,color:'#374151',textTransform:'capitalize'}}>{r.role}</span>
                      </div>
                      <span style={{fontSize:12,fontWeight:700,color:'#1f2937'}}>{r.total}</span>
                    </div>
                    <div style={{height:5,background:'#f3f4f6',borderRadius:3,overflow:'hidden'}}>
                      <div style={{height:'100%',width:`${Math.round(r.total/total*100)}%`,background:roleColors[r.role]||'#6b7280',borderRadius:3,transition:'width 0.8s'}}/>
                    </div>
                  </div>
                ));
              })()}
            </div>
            {/* KYC breakdown */}
            <div>
              <div style={{fontSize:11,fontWeight:700,color:'#6b7280',textTransform:'uppercase',letterSpacing:0.5,marginBottom:12}}>KYC Status</div>
              {extLoading ? <div style={{color:'#9ca3af',fontSize:13}}>Loading…</div> : (() => {
                const kycColors = {verified:'#10b981',pending:'#f59e0b',rejected:'#ef4444',not_started:'#9ca3af'};
                const total = (e.kycDist||[]).reduce((s,r)=>s+r.total,0)||1;
                return (e.kycDist||[]).map(r => (
                  <div key={r.status} style={{marginBottom:10}}>
                    <div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}>
                      <div style={{display:'flex',alignItems:'center',gap:6}}>
                        <div style={{width:8,height:8,borderRadius:'50%',background:kycColors[r.status]||'#6b7280'}}/>
                        <span style={{fontSize:12,color:'#374151',textTransform:'capitalize'}}>{r.status.replace('_',' ')}</span>
                      </div>
                      <span style={{fontSize:12,fontWeight:700,color:'#1f2937'}}>{r.total}</span>
                    </div>
                    <div style={{height:5,background:'#f3f4f6',borderRadius:3,overflow:'hidden'}}>
                      <div style={{height:'100%',width:`${Math.round(r.total/total*100)}%`,background:kycColors[r.status]||'#6b7280',borderRadius:3,transition:'width 0.8s'}}/>
                    </div>
                  </div>
                ));
              })()}
            </div>
          </div>
          {/* New users 14-day spark */}
          <div style={{marginTop:20,paddingTop:16,borderTop:'1px solid #f3f4f6'}}>
            <div style={{fontSize:11,fontWeight:700,color:'#6b7280',textTransform:'uppercase',letterSpacing:0.5,marginBottom:10}}>New Registrations — Last 14 Days</div>
            {extLoading ? <div style={{color:'#9ca3af',fontSize:13,height:50,display:'flex',alignItems:'center'}}>Loading…</div> : (() => {
              const trend = [];
              for (let i=13;i>=0;i--) {
                const dt=new Date(); dt.setDate(dt.getDate()-i);
                const key=dt.toISOString().slice(0,10);
                const found=(e.newUsersTrend||[]).find(r=>r.day&&r.day.toString().slice(0,10)===key);
                trend.push({day:key,count:found?found.count:0});
              }
              const max=Math.max(...trend.map(r=>r.count),1);
              return (
                <div style={{display:'flex',alignItems:'flex-end',gap:3,height:50}}>
                  {trend.map((r,i)=>(
                    <div key={i} title={`${r.day}: ${r.count} users`} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'flex-end',height:'100%',gap:2}}>
                      <div style={{width:'100%',background: r.count>0?'#84cc16':'#f3f4f6',borderRadius:'2px 2px 0 0',
                        height:`${Math.max(3,(r.count/max)*100)}%`,transition:'height 0.6s'}}/>
                      {i%7===0&&<div style={{fontSize:7,color:'#9ca3af',whiteSpace:'nowrap'}}>{new Date(r.day).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</div>}
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>

        {/* Account type balance distribution */}
        <div style={{background:'#fff',borderRadius:12,padding:24,border:'1px solid #e5e7eb'}}>
          <SectionHeader title="🏦 Account Type Breakdown" action="All Accounts" onAction={() => navigate('/admin/accounts')} />
          {extLoading ? <div style={{color:'#9ca3af',fontSize:13}}>Loading…</div> : (() => {
            const acctColors = ['#3b82f6','#10b981','#f59e0b','#8b5cf6','#ec4899','#06b6d4','#84cc16','#ef4444'];
            const totalBal = (e.accountTypeDist||[]).reduce((s,r)=>s+r.totalBalance,0)||1;
            return (e.accountTypeDist||[]).length === 0
              ? <div style={{textAlign:'center',color:'#9ca3af',padding:20}}>No account data.</div>
              : (e.accountTypeDist||[]).map((r,i) => (
                <div key={r.code} style={{marginBottom:14}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:5}}>
                    <div style={{display:'flex',alignItems:'center',gap:8}}>
                      <div style={{width:10,height:10,borderRadius:2,background:acctColors[i%acctColors.length],flexShrink:0}}/>
                      <span style={{fontSize:13,color:'#374151'}}>{r.accountType}</span>
                    </div>
                    <div style={{textAlign:'right'}}>
                      <span style={{fontSize:13,fontWeight:700,color:'#1f2937'}}>{fmtC(r.totalBalance)}</span>
                      <span style={{fontSize:11,color:'#9ca3af',marginLeft:6}}>({r.accountCount} accts)</span>
                    </div>
                  </div>
                  <div style={{height:7,background:'#f3f4f6',borderRadius:4,overflow:'hidden'}}>
                    <div style={{height:'100%',width:`${Math.round(r.totalBalance/totalBal*100)}%`,background:acctColors[i%acctColors.length],borderRadius:4,transition:'width 0.8s'}}/>
                  </div>
                  <div style={{fontSize:11,color:'#9ca3af',marginTop:3}}>Avg balance: {fmtFull(r.avgBalance)}</div>
                </div>
              ));
          })()}
        </div>
      </div>

      {/* ── Row 5: Revenue by type + Flagged activity ────────────────────── */}
      <div style={{display:'grid',gridTemplateColumns:'3fr 2fr',gap:20,marginBottom:20}}>

        {/* Transaction revenue breakdown by type — 30-day stacked summary */}
        <div style={{background:'#fff',borderRadius:12,padding:24,border:'1px solid #e5e7eb'}}>
          <SectionHeader title="💹 30-Day Transaction Revenue by Type" action="All Transactions" onAction={() => navigate('/admin/transactions')} />
          {extLoading ? <div style={{color:'#9ca3af',fontSize:13,textAlign:'center',padding:30}}>Loading…</div> : (() => {
            const typeList = ['deposit','withdrawal','transfer','payment','fee'];
            const typeIcons = {deposit:'⬇️',withdrawal:'⬆️',transfer:'↔️',payment:'💸',fee:'🔖'};
            const raw = e.revenueByType || [];
            const byType = typeList.map(type => {
              const rows = raw.filter(r=>r.type===type);
              return {
                type,
                count: rows.reduce((s,r)=>s+r.count,0),
                volume: rows.reduce((s,r)=>s+r.volume,0)
              };
            }).filter(r=>r.count>0);
            const maxVol = Math.max(...byType.map(r=>r.volume),1);
            const totalVol = byType.reduce((s,r)=>s+r.volume,0);

            return (
              <div>
                {/* Summary strip */}
                <div style={{display:'flex',gap:10,marginBottom:20,flexWrap:'wrap'}}>
                  {byType.map(r=>(
                    <div key={r.type} style={{flex:'1 1 100px',background:(typeColors[r.type]||'#6b7280')+'0d',borderRadius:8,padding:'10px 14px',borderLeft:`3px solid ${typeColors[r.type]||'#6b7280'}`}}>
                      <div style={{fontSize:11,color:'#6b7280',marginBottom:3}}>{typeIcons[r.type]} {r.type.charAt(0).toUpperCase()+r.type.slice(1)}</div>
                      <div style={{fontSize:16,fontWeight:800,color:'#1f2937'}}>{fmtC(r.volume)}</div>
                      <div style={{fontSize:11,color:'#9ca3af'}}>{fmt(r.count)} txns</div>
                    </div>
                  ))}
                </div>
                {/* Bar rows */}
                {byType.map(r=>(
                  <div key={r.type} style={{marginBottom:12}}>
                    <div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}>
                      <div style={{display:'flex',alignItems:'center',gap:7}}>
                        <span style={{fontSize:14}}>{typeIcons[r.type]}</span>
                        <span style={{fontSize:13,color:'#374151',textTransform:'capitalize'}}>{r.type}</span>
                        <Badge label={`${Math.round(r.volume/totalVol*100)}%`} color={typeColors[r.type]||'#6b7280'} />
                      </div>
                      <span style={{fontSize:13,fontWeight:700,color:'#1f2937'}}>{fmtFull(r.volume)}</span>
                    </div>
                    <div style={{height:9,background:'#f3f4f6',borderRadius:4,overflow:'hidden'}}>
                      <div style={{height:'100%',width:`${Math.round(r.volume/maxVol*100)}%`,background:typeColors[r.type]||'#6b7280',borderRadius:4,transition:'width 0.8s'}}/>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>

        {/* Flagged activity */}
        <div style={{background:'#fff',borderRadius:12,border:'1px solid #e5e7eb',overflow:'hidden'}}>
          <div style={{padding:'20px 20px 0'}}>
            <SectionHeader title="🚨 Flagged Activity (48h)" action="View Audit" onAction={() => navigate('/admin/audit')} />
          </div>
          {extLoading ? (
            <div style={{padding:30,textAlign:'center',color:'#9ca3af'}}>Loading…</div>
          ) : (e.flaggedActivity||[]).length === 0 ? (
            <div style={{padding:'20px 24px',textAlign:'center'}}>
              <div style={{fontSize:32,marginBottom:8}}>✅</div>
              <div style={{color:'#6b7280',fontSize:13}}>No flagged activity in the last 48 hours.</div>
            </div>
          ) : (e.flaggedActivity||[]).map((f,i) => {
            const isLarge = f.flagReason === 'large_transaction';
            return (
              <div key={f.id+'-'+i} style={{
                padding:'13px 20px',
                borderBottom:'1px solid #f3f4f6',
                background: i%2===0?'#fff':'#fafafa',
                borderLeft: `3px solid ${isLarge?'#f59e0b':'#ef4444'}`
              }}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:8}}>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:3}}>
                      <span style={{fontSize:13}}>{isLarge?'💰':'❌'}</span>
                      <Badge
                        label={isLarge?'Large Txn':'Failed'}
                        color={isLarge?'#f59e0b':'#ef4444'}
                      />
                      <Badge label={f.type} color={typeColors[f.type]||'#6b7280'} />
                    </div>
                    <div style={{fontSize:12,color:'#374151',fontWeight:600}}>{f.user?.name||'Unknown User'}</div>
                    <div style={{fontSize:11,color:'#9ca3af',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{f.user?.email||'—'}</div>
                  </div>
                  <div style={{textAlign:'right',flexShrink:0}}>
                    <div style={{fontSize:14,fontWeight:800,color:isLarge?'#92400e':'#b91c1c'}}>{fmtFull(f.amount)}</div>
                    <div style={{fontSize:11,color:'#9ca3af'}}>{timeAgo(f.createdAt)}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Row 6: Top accounts + System health ─────────────────────────── */}
      <div style={{display:'grid',gridTemplateColumns:'3fr 2fr',gap:20,marginBottom:20}}>

        {/* Top accounts by balance */}
        <div style={{background:'#fff',borderRadius:12,padding:24,border:'1px solid #e5e7eb'}}>
          <SectionHeader title="🏆 Top Accounts by Balance" action="All Accounts" onAction={() => navigate('/admin/accounts')} />
          {extLoading ? (
            <div style={{textAlign:'center',color:'#9ca3af',padding:20}}>Loading…</div>
          ) : (e.topAccounts||[]).length === 0 ? (
            <div style={{textAlign:'center',color:'#9ca3af',padding:20}}>No account data.</div>
          ) : (
            <table style={{width:'100%',borderCollapse:'collapse'}}>
              <thead>
                <tr style={{background:'#f9fafb'}}>
                  {['#','Account','Owner','Type','Balance'].map(h=>(
                    <th key={h} style={{padding:'9px 12px',textAlign:'left',fontSize:11,fontWeight:700,color:'#6b7280',textTransform:'uppercase',letterSpacing:0.4,borderBottom:'1px solid #e5e7eb'}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(e.topAccounts||[]).map((a,i)=>(
                  <tr key={a.id} style={{borderBottom:'1px solid #f9fafb'}}
                    onMouseEnter={e=>e.currentTarget.style.background='#f9fafb'}
                    onMouseLeave={e=>e.currentTarget.style.background='#fff'}
                  >
                    <td style={{padding:'10px 12px'}}>
                      <div style={{width:24,height:24,borderRadius:'50%',background:['#f59e0b','#9ca3af','#b45309','#6b7280','#d1d5db'][i]+'30',
                        display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700,color:['#b45309','#6b7280','#92400e','#374151','#6b7280'][i]}}>
                        {i+1}
                      </div>
                    </td>
                    <td style={{padding:'10px 12px',fontFamily:'monospace',fontSize:12,color:'#374151'}}>{a.accountNumber}</td>
                    <td style={{padding:'10px 12px'}}>
                      <div style={{fontSize:13,fontWeight:600,color:'#1f2937'}}>{a.owner?.name}</div>
                      <div style={{fontSize:11,color:'#9ca3af'}}>{a.owner?.email}</div>
                    </td>
                    <td style={{padding:'10px 12px',fontSize:12,color:'#6b7280'}}>{a.accountType}</td>
                    <td style={{padding:'10px 12px',fontWeight:800,fontSize:14,color:'#0b3d2e'}}>{fmtFull(a.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* System health + quick actions */}
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          {/* System health */}
          <div style={{background:'#fff',borderRadius:12,padding:20,border:'1px solid #e5e7eb',flex:1}}>
            <SectionHeader title="⚡ System Health" />
            {[
              {label:'Database',    status:'Online',  color:'#10b981', icon:'🗄️'},
              {label:'Auth Service',status:'Online',  color:'#10b981', icon:'🔐'},
              {label:'API Server',  status:'Online',  color:'#10b981', icon:'🌐'},
              {label:'Sessions',    status:`${fmt(d.sessions?.active||0)} active`, color:'#3b82f6', icon:'👤'},
            ].map(item=>(
              <div key={item.label} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'9px 0',borderBottom:'1px solid #f9fafb'}}>
                <div style={{display:'flex',alignItems:'center',gap:10}}>
                  <span style={{fontSize:16}}>{item.icon}</span>
                  <span style={{fontSize:13,color:'#374151'}}>{item.label}</span>
                </div>
                <div style={{display:'flex',alignItems:'center',gap:6}}>
                  <div style={{width:7,height:7,borderRadius:'50%',background:item.color}}/>
                  <span style={{fontSize:12,color:item.color,fontWeight:600}}>{item.status}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Quick actions */}
          <div style={{background:'#0b3d2e',borderRadius:12,padding:20}}>
            <div style={{fontSize:13,fontWeight:700,color:'#c9a84c',marginBottom:14,textTransform:'uppercase',letterSpacing:0.5}}>Quick Actions</div>
            <div style={{display:'flex',flexDirection:'column',gap:8}}>
              {[
                {label:'Manage Users',       icon:'👥', path:'/admin/users'},
                {label:'Review Transactions',icon:'💳', path:'/admin/transactions'},
                {label:'Approve Loans',      icon:'🏠', path:'/admin/loans'},
                {label:'View Audit Log',     icon:'📋', path:'/admin/audit'},
                {label:'Active Sessions',    icon:'🔐', path:'/admin/sessions'},
              ].map(a=>(
                <button key={a.path} onClick={() => navigate(a.path)} style={{
                  display:'flex',alignItems:'center',gap:10,
                  background:'rgba(255,255,255,0.08)',border:'1px solid rgba(255,255,255,0.1)',
                  color:'rgba(255,255,255,0.85)',padding:'9px 14px',borderRadius:8,
                  cursor:'pointer',fontSize:13,fontWeight:500,textAlign:'left',
                  transition:'background 0.15s'
                }}
                  onMouseEnter={e=>e.currentTarget.style.background='rgba(201,168,76,0.2)'}
                  onMouseLeave={e=>e.currentTarget.style.background='rgba(255,255,255,0.08)'}
                >
                  <span style={{fontSize:16}}>{a.icon}</span>{a.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
