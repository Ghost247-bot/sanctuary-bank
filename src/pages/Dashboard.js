import React, { useState, useEffect } from 'react';

const Icon = ({ name, size = 20, color = "currentColor" }) => {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "1.8" };
  const icons = {
    home: <svg {...p}><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
    card: <svg {...p}><rect x="2" y="5" width="20" height="14" rx="3"/><line x1="2" y1="10" x2="22" y2="10"/></svg>,
    dollar: <svg {...p}><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>,
    trending: <svg {...p}><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>,
    arrow: <svg {...p}><path d="M5 12h14M12 5l7 7-7 7"/></svg>,
    send: <svg {...p}><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>,
    download: <svg {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>,
    settings: <svg {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
    logout: <svg {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
    user: <svg {...p}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
    bell: <svg {...p}><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>,
  };
  return icons[name] || <svg {...p}/>;
};

const Dashboard = ({ navigate }) => {
  const [activeTab, setActiveTab] = useState("overview");
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [banners, setBanners] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch all dashboard data from real API endpoints
  useEffect(() => {
    const fetchDashboardData = async () => {
      setLoading(true);
      setError(null);
      
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          setError('Please log in to view your dashboard');
          setLoading(false);
          return;
        }

        const headers = {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        };

        // Fetch all data in parallel
        const [userRes, accountsRes, transactionsRes, bannersRes, announcementsRes, notificationsRes] = await Promise.allSettled([
          fetch('/api/user/dashboard/profile', { headers }),
          fetch('/api/user/dashboard/accounts', { headers }),
          fetch('/api/user/dashboard/transactions/recent?limit=10', { headers }),
          fetch('/api/dashboard/banners', { headers }),
          fetch('/api/dashboard/announcements', { headers }),
          fetch('/api/user/notifications', { headers })
        ]);

        // Process user data
        if (userRes.status === 'fulfilled' && userRes.value.ok) {
          const userData = await userRes.value.json();
          if (userData.success) setUser(userData.data);
        }

        // Process accounts data
        if (accountsRes.status === 'fulfilled' && accountsRes.value.ok) {
          const accountsData = await accountsRes.value.json();
          if (accountsData.success) setAccounts(accountsData.data.accounts || []);
        }

        // Process transactions data
        if (transactionsRes.status === 'fulfilled' && transactionsRes.value.ok) {
          const transactionsData = await transactionsRes.value.json();
          if (transactionsData.success) setTransactions(transactionsData.data.transactions || []);
        }

        // Process banners data
        if (bannersRes.status === 'fulfilled' && bannersRes.value.ok) {
          const bannersData = await bannersRes.value.json();
          if (bannersData.success) setBanners(bannersData.data || []);
        }

        // Process announcements data
        if (announcementsRes.status === 'fulfilled' && announcementsRes.value.ok) {
          const announcementsData = await announcementsRes.value.json();
          if (announcementsData.success) setAnnouncements(announcementsData.data || []);
        }

        // Process notifications data
        if (notificationsRes.status === 'fulfilled' && notificationsRes.value.ok) {
          const notificationsData = await notificationsRes.value.json();
          if (notificationsData.success) setNotifications(notificationsData.data || []);
        }

      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
        setError('Failed to load dashboard data. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  // Banner Component
  const BannerSection = () => {
    if (loading || banners.length === 0) return null;

    return (
      <div style={{ marginBottom: 24 }}>
        {banners.map((banner, index) => (
          <div key={banner.id} style={{
            background: `linear-gradient(135deg, var(--forest) 0%, var(--forest-dark) 100%)`,
            borderRadius: 12,
            padding: 24,
            marginBottom: index < banners.length - 1 ? 16 : 0,
            color: '#fff',
            position: 'relative',
            overflow: 'hidden'
          }}>
            {banner.image_url && (
              <img src={banner.image_url} alt={banner.title} style={{
                position: 'absolute',
                top: 0,
                right: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                opacity: 0.2
              }} />
            )}
            <div style={{ position: 'relative', zIndex: 1 }}>
              <h3 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: 8 }}>
                {banner.title}
              </h3>
              {banner.subtitle && (
                <p style={{ fontSize: '1rem', marginBottom: 16, opacity: 0.9 }}>
                  {banner.subtitle}
                </p>
              )}
              {banner.cta_text && banner.link_url && (
                <button
                  onClick={() => window.open(banner.link_url, '_blank')}
                  style={{
                    background: 'var(--gold)',
                    color: 'var(--forest)',
                    border: 'none',
                    padding: '12px 24px',
                    borderRadius: 6,
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontSize: '0.9rem'
                  }}
                >
                  {banner.cta_text}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  // Announcements Component
  const AnnouncementsSection = () => {
    if (loading || announcements.length === 0) return null;

    return (
      <div style={{ marginBottom: 24 }}>
        {announcements.map((announcement) => (
          <div key={announcement.id} style={{
            background: '#fff3cd',
            border: '1px solid #ffeaa7',
            borderRadius: 8,
            padding: 16,
            marginBottom: 12
          }}>
            <h4 style={{ color: '#856404', fontWeight: 600, marginBottom: 8 }}>
              {announcement.title}
            </h4>
            <p style={{ color: '#856404', fontSize: '0.9rem', margin: 0 }}>
              {announcement.message}
            </p>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="page" style={{ background: "var(--ivory)", minHeight: "100vh" }}>
      {/* Header */}
      <header style={{ background: "#fff", borderBottom: "1px solid #eee", padding: "16px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <button onClick={() => navigate("home")} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 12 }}>
            <Icon name="logo" size={32} color="var(--forest)"/>
            <div>
              <div style={{ fontFamily: "var(--serif)", fontWeight: 600, fontSize: "1.1rem", color: "var(--forest)" }}>Santuary</div>
              <div style={{ fontFamily: "var(--mono)", fontSize: ".6rem", color: "var(--gold)" }}>DASHBOARD</div>
            </div>
          </button>
        </div>
        
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ position: "relative" }}>
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 8 }}
            >
              <Icon name="bell" size={20} />
              {notifications.filter(n => !n.read).length > 0 && (
                <span style={{ position: "absolute", top: 4, right: 4, width: 8, height: 8, borderRadius: "50%", background: "var(--jade)" }} />
              )}
            </button>
            
            {showNotifications && (
              <div style={{ position: "absolute", top: "100%", right: 0, width: 300, background: "#fff", borderRadius: 8, boxShadow: "0 10px 30px rgba(0,0,0,.1)", border: "1px solid #eee", zIndex: 100 }}>
                <div style={{ padding: 16, borderBottom: "1px solid #eee", fontWeight: 600, color: "var(--forest)" }}>
                  Notifications
                </div>
                {notifications.map(notif => (
                  <div key={notif.id} style={{ padding: 12, borderBottom: "1px solid #f0f0f0", cursor: "pointer" }}>
                    <div style={{ fontSize: ".9rem", color: notif.read ? "var(--muted)" : "var(--charcoal)" }}>
                      {notif.text}
                    </div>
                    <div style={{ fontSize: ".75rem", color: "var(--muted)", marginTop: 4 }}>
                      {notif.time}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          
          <div style={{ position: "relative" }}>
            <button
              onClick={() => setShowProfile(!showProfile)}
              style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}
            >
              <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,var(--forest),var(--jade))", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: ".9rem", fontWeight: 600 }}>
                JD
              </div>
              <Icon name="chevDown" size={14} color="var(--muted)" />
            </button>
            
            {showProfile && (
              <div style={{ position: "absolute", top: "100%", right: 0, width: 200, background: "#fff", borderRadius: 8, boxShadow: "0 10px 30px rgba(0,0,0,.1)", border: "1px solid #eee", zIndex: 100 }}>
                <div style={{ padding: 16, borderBottom: "1px solid #eee" }}>
                  <div style={{ fontWeight: 600, color: "var(--forest)" }}>John Doe</div>
                  <div style={{ fontSize: ".8rem", color: "var(--muted)" }}>john.doe@email.com</div>
                </div>
                <button onClick={() => navigate("settings")} style={{ width: "100%", padding: 12, background: "none", border: "none", cursor: "pointer", textAlign: "left", fontSize: ".9rem", color: "var(--charcoal)" }}>
                  <Icon name="settings" size={16} style={{ marginRight: 8 }} /> Settings
                </button>
                <button onClick={() => navigate("login")} style={{ width: "100%", padding: 12, background: "none", border: "none", cursor: "pointer", textAlign: "left", fontSize: ".9rem", color: "var(--red)" }}>
                  <Icon name="logout" size={16} style={{ marginRight: 8 }} /> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div style={{ display: "flex", height: "calc(100vh - 73px)" }}>
        {/* Sidebar */}
        <aside style={{ width: 250, background: "#fff", borderRight: "1px solid #eee", padding: "24px 0" }}>
          <nav>
            {[
              { id: "overview", label: "Overview", icon: "home" },
              { id: "accounts", label: "Accounts", icon: "card" },
              { id: "transfers", label: "Transfers", icon: "send" },
              { id: "payments", label: "Payments", icon: "dollar" },
              { id: "investments", label: "Investments", icon: "trending" }
            ].map(item => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                style={{
                  width: "100%",
                  padding: "12px 24px",
                  background: activeTab === item.id ? "var(--forest)" : "transparent",
                  color: activeTab === item.id ? "#fff" : "var(--muted)",
                  border: "none",
                  cursor: "pointer",
                  textAlign: "left",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  fontSize: ".9rem",
                  transition: "all .2s"
                }}
              >
                <Icon name={item.icon} size={18} color={activeTab === item.id ? "var(--gold)" : "currentColor"} />
                {item.label}
              </button>
            ))}
          </nav>
        </aside>

        {/* Main Content */}
        <main style={{ flex: 1, padding: 32, overflowY: "auto" }}>
          {activeTab === "overview" && (
            <div>
              <h1 style={{ fontFamily: "var(--serif)", fontSize: "2rem", fontWeight: 600, color: "var(--forest)", marginBottom: 32 }}>
                Welcome back, John!
              </h1>
              
              {/* Admin Banners and Announcements */}
              <BannerSection />
              <AnnouncementsSection />
              
              {/* Accounts Summary */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 24, marginBottom: 32 }}>
                {accounts.map((account, index) => (
                  <div key={index} className="card-hover" style={{ 
                    background: "#fff", 
                    borderRadius: 12, 
                    padding: 24, 
                    border: "1px solid #eee",
                    cursor: "pointer"
                  }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
                      <div>
                        <h3 style={{ fontFamily: "var(--serif)", fontSize: "1.1rem", fontWeight: 600, color: "var(--forest)", marginBottom: 4 }}>
                          {account.name}
                        </h3>
                        <div style={{ fontSize: ".85rem", color: "var(--muted)" }}>
                          {account.number}
                        </div>
                      </div>
                      <span className={`chip ${account.changeType === "positive" ? "chip-green" : "chip-red"}`}>
                        {account.change > 0 ? "+" : ""}{account.change}%
                      </span>
                    </div>
                    <div style={{ fontFamily: "var(--serif)", fontSize: "1.8rem", fontWeight: 700, color: "var(--forest)", marginBottom: 8 }}>
                      ${account.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <div style={{ fontSize: ".85rem", color: "var(--jade)" }}>
                      Available Balance
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Actions */}
              <div style={{ background: "#fff", borderRadius: 12, padding: 24, border: "1px solid #eee", marginBottom: 32 }}>
                <h3 style={{ fontFamily: "var(--serif)", fontSize: "1.2rem", fontWeight: 600, color: "var(--forest)", marginBottom: 20 }}>
                  Quick Actions
                </h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16 }}>
                  {[
                    { icon: "send", label: "Transfer" },
                    { icon: "dollar", label: "Pay Bills" },
                    { icon: "download", label: "Deposit" },
                    { icon: "card", label: "Cards" }
                  ].map((action, index) => (
                    <button key={index} className="card-hover" style={{ 
                      background: "var(--ivory)", 
                      border: "1px solid #eee", 
                      borderRadius: 8, 
                      padding: 20, 
                      cursor: "pointer",
                      textAlign: "center"
                    }}>
                      <Icon name={action.icon} size={24} color="var(--forest)" style={{ marginBottom: 8 }} />
                      <div style={{ fontSize: ".9rem", color: "var(--muted)" }}>{action.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Recent Transactions */}
              <div style={{ background: "#fff", borderRadius: 12, padding: 24, border: "1px solid #eee" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                  <h3 style={{ fontFamily: "var(--serif)", fontSize: "1.2rem", fontWeight: 600, color: "var(--forest)" }}>
                    Recent Transactions
                  </h3>
                  <button className="btn-ghost" style={{ fontSize: ".9rem" }}>
                    View All
                  </button>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {transactions.map((transaction, index) => (
                    <div key={index} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0", borderBottom: "1px solid #f0f0f0" }}>
                      <div>
                        <div style={{ fontWeight: 600, color: "var(--charcoal)", marginBottom: 4 }}>
                          {transaction.desc}
                        </div>
                        <div style={{ fontSize: ".85rem", color: "var(--muted)" }}>
                          {transaction.category} • {transaction.date}
                        </div>
                      </div>
                      <div style={{ 
                        fontFamily: "var(--mono)", 
                        fontSize: "1rem", 
                        fontWeight: 600, 
                        color: transaction.amount > 0 ? "var(--jade)" : "var(--charcoal)" 
                      }}>
                        {transaction.amount > 0 ? "+" : ""}${Math.abs(transaction.amount).toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "accounts" && (
            <div>
              <h2 style={{ fontFamily: "var(--serif)", fontSize: "1.8rem", fontWeight: 600, color: "var(--forest)", marginBottom: 24 }}>
                Account Details
              </h2>
              <div style={{ background: "#fff", borderRadius: 12, padding: 24, border: "1px solid #eee" }}>
                <p style={{ color: "var(--muted)", textAlign: "center", padding: 40 }}>
                  Detailed account management features coming soon...
                </p>
              </div>
            </div>
          )}

          {activeTab === "transfers" && (
            <div>
              <h2 style={{ fontFamily: "var(--serif)", fontSize: "1.8rem", fontWeight: 600, color: "var(--forest)", marginBottom: 24 }}>
                Transfer Money
              </h2>
              <div style={{ background: "#fff", borderRadius: 12, padding: 24, border: "1px solid #eee" }}>
                <p style={{ color: "var(--muted)", textAlign: "center", padding: 40 }}>
                  Transfer functionality coming soon...
                </p>
              </div>
            </div>
          )}

          {activeTab === "payments" && (
            <div>
              <h2 style={{ fontFamily: "var(--serif)", fontSize: "1.8rem", fontWeight: 600, color: "var(--forest)", marginBottom: 24 }}>
                Bill Payments
              </h2>
              <div style={{ background: "#fff", borderRadius: 12, padding: 24, border: "1px solid #eee" }}>
                <p style={{ color: "var(--muted)", textAlign: "center", padding: 40 }}>
                  Bill payment features coming soon...
                </p>
              </div>
            </div>
          )}

          {activeTab === "investments" && (
            <div>
              <h2 style={{ fontFamily: "var(--serif)", fontSize: "1.8rem", fontWeight: 600, color: "var(--forest)", marginBottom: 24 }}>
                Investment Portfolio
              </h2>
              <div style={{ background: "#fff", borderRadius: 12, padding: 24, border: "1px solid #eee" }}>
                <p style={{ color: "var(--muted)", textAlign: "center", padding: 40 }}>
                  Investment tracking coming soon...
                </p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default Dashboard;
