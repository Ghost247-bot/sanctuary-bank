import React, { useState, useEffect } from 'react';
import { 
  Home, CreditCard, Send, DollarSign, TrendingUp, 
  Bell, User, Settings, LogOut, Menu, X,
  ArrowUpRight, ArrowDownRight, Eye, EyeOff
} from 'lucide-react';

const UserDashboard = () => {
  const [user, setUser] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showBalance, setShowBalance] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('token');
      
      // Fetch user summary
      const summaryResponse = await fetch('/api/user/dashboard/summary', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const summaryData = await summaryResponse.json();
      
      if (summaryData.success) {
        setUser(summaryData.data.user);
      }

      // Fetch accounts
      const accountsResponse = await fetch('/api/user/dashboard/accounts', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const accountsData = await accountsResponse.json();
      
      if (accountsData.success) {
        setAccounts(accountsData.data.accounts);
      }

      // Fetch recent transactions
      const transactionsResponse = await fetch('/api/user/dashboard/transactions/recent?limit=5', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const transactionsData = await transactionsResponse.json();
      
      if (transactionsData.success) {
        setTransactions(transactionsData.data.transactions);
      }

    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      const token = localStorage.getItem('token');
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.clear();
      window.location.href = '/login';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const totalBalance = accounts.reduce((sum, acc) => sum + (acc.balance || 0), 0);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile Header */}
      <header className="lg:hidden bg-white border-b border-gray-200 px-4 py-3 sticky top-0 z-40">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg hover:bg-gray-100"
          >
            {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
          <h1 className="text-lg font-bold text-gray-900">Santuary</h1>
          <button className="p-2 rounded-lg hover:bg-gray-100 relative">
            <Bell className="w-6 h-6" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
          </button>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside className={`
          fixed lg:static inset-y-0 left-0 z-30
          w-64 bg-white border-r border-gray-200
          transform transition-transform duration-200 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}>
          <div className="h-full flex flex-col">
            {/* Logo - Desktop */}
            <div className="hidden lg:flex items-center px-6 py-4 border-b border-gray-200">
              <h1 className="text-xl font-bold text-gray-900">Santuary</h1>
            </div>

            {/* User Profile Card */}
            {user && (
              <div className="p-4 border-b border-gray-200">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white font-semibold text-lg">
                    {user.firstName?.[0]}{user.lastName?.[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">
                      {user.firstName} {user.lastName}
                    </p>
                    <p className="text-xs text-gray-500 truncate">{user.email}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Navigation */}
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {[
                { id: 'overview', label: 'Overview', icon: Home },
                { id: 'accounts', label: 'Accounts', icon: CreditCard },
                { id: 'transfers', label: 'Transfers', icon: Send },
                { id: 'payments', label: 'Payments', icon: DollarSign },
                { id: 'investments', label: 'Investments', icon: TrendingUp }
              ].map(item => (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === item.id
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <item.icon className="w-5 h-5 mr-3" />
                  {item.label}
                </button>
              ))}
            </nav>

            {/* Bottom Actions */}
            <div className="p-3 border-t border-gray-200 space-y-1">
              <button className="w-full flex items-center px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100">
                <Settings className="w-5 h-5 mr-3" />
                Settings
              </button>
              <button
                onClick={handleLogout}
                className="w-full flex items-center px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50"
              >
                <LogOut className="w-5 h-5 mr-3" />
                Logout
              </button>
            </div>
          </div>
        </aside>

        {/* Overlay for mobile */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          ></div>
        )}

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            {/* Welcome Section */}
            <div className="mb-6 sm:mb-8">
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
                Welcome back, {user?.firstName}!
              </h2>
              <p className="text-sm sm:text-base text-gray-600 mt-1">
                Last login: {user?.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'First time'}
              </p>
            </div>

            {activeTab === 'overview' && (
              <>
                {/* Total Balance Card */}
                <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl shadow-lg p-6 sm:p-8 mb-6 text-white">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-sm sm:text-base opacity-90">Total Balance</p>
                    <button
                      onClick={() => setShowBalance(!showBalance)}
                      className="p-2 hover:bg-white/10 rounded-lg transition"
                    >
                      {showBalance ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                    </button>
                  </div>
                  <p className="text-3xl sm:text-4xl lg:text-5xl font-bold">
                    {showBalance ? `$${totalBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}` : '••••••'}
                  </p>
                  <p className="text-xs sm:text-sm opacity-75 mt-2">
                    Across {accounts.length} account{accounts.length !== 1 ? 's' : ''}
                  </p>
                </div>

                {/* Accounts Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
                  {accounts.map((account) => (
                    <div key={account.id} className="bg-white rounded-lg shadow p-4 sm:p-6 hover:shadow-md transition">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <p className="text-xs sm:text-sm text-gray-500">{account.accountType?.name}</p>
                          <p className="text-lg sm:text-xl font-bold text-gray-900 mt-1">
                            {showBalance ? `$${account.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}` : '••••••'}
                          </p>
                        </div>
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                          account.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                        }`}>
                          {account.status}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-gray-600">
                        {account.nickname || account.accountNumber}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Quick Actions */}
                <div className="bg-white rounded-lg shadow p-4 sm:p-6 mb-6 sm:mb-8">
                  <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                    {[
                      { icon: Send, label: 'Transfer', color: 'blue' },
                      { icon: DollarSign, label: 'Pay Bills', color: 'green' },
                      { icon: CreditCard, label: 'Cards', color: 'purple' },
                      { icon: TrendingUp, label: 'Invest', color: 'orange' }
                    ].map((action, idx) => (
                      <button
                        key={idx}
                        className="flex flex-col items-center p-4 border border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition"
                      >
                        <action.icon className={`w-6 h-6 sm:w-8 sm:h-8 text-${action.color}-600 mb-2`} />
                        <span className="text-xs sm:text-sm font-medium text-gray-900">{action.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Recent Transactions */}
                <div className="bg-white rounded-lg shadow overflow-hidden">
                  <div className="p-4 sm:p-6 border-b border-gray-200">
                    <h3 className="text-base sm:text-lg font-semibold text-gray-900">Recent Transactions</h3>
                  </div>
                  <div className="divide-y divide-gray-200">
                    {transactions.length > 0 ? transactions.map((tx) => (
                      <div key={tx.id} className="p-4 sm:p-6 hover:bg-gray-50 transition">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3 flex-1 min-w-0">
                            <div className={`p-2 rounded-full ${
                              tx.amount > 0 ? 'bg-green-100' : 'bg-red-100'
                            }`}>
                              {tx.amount > 0 ? (
                                <ArrowDownRight className="w-4 h-4 sm:w-5 sm:h-5 text-green-600" />
                              ) : (
                                <ArrowUpRight className="w-4 h-4 sm:w-5 sm:h-5 text-red-600" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm sm:text-base font-medium text-gray-900 truncate">
                                {tx.description}
                              </p>
                              <p className="text-xs sm:text-sm text-gray-500">
                                {new Date(tx.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <p className={`text-sm sm:text-base font-semibold ml-4 ${
                            tx.amount > 0 ? 'text-green-600' : 'text-gray-900'
                          }`}>
                            {tx.amount > 0 ? '+' : ''}${Math.abs(tx.amount).toFixed(2)}
                          </p>
                        </div>
                      </div>
                    )) : (
                      <div className="p-8 text-center text-gray-500">
                        No recent transactions
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {activeTab !== 'overview' && (
              <div className="bg-white rounded-lg shadow p-8 text-center">
                <p className="text-gray-500">
                  {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} section coming soon...
                </p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default UserDashboard;
