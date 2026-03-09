import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  CreditCard, 
  Activity,
  Bell,
  Settings,
  User,
  Shield,
  MessageSquare,
  Eye,
  EyeOff,
  ChevronRight,
  AlertCircle,
  CheckCircle,
  Clock,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';

const UserDashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [banners, setBanners] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showBalance, setShowBalance] = useState(true);

  useEffect(() => {
    fetchDashboardData();
    fetchDashboardContent();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/user/dashboard/summary', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setDashboardData(data.data);
      } else {
        setError('Failed to fetch dashboard data');
      }
    } catch (error) {
      console.error('Dashboard data error:', error);
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const fetchDashboardContent = async () => {
    try {
      // Fetch banners
      const bannersResponse = await fetch('/api/dashboard/banners');
      const bannersData = await bannersResponse.json();
      if (bannersData.success) {
        setBanners(bannersData.data);
      }

      // Fetch announcements
      const announcementsResponse = await fetch('/api/dashboard/announcements');
      const announcementsData = await announcementsResponse.json();
      if (announcementsData.success) {
        setAnnouncements(announcementsData.data);
      }
    } catch (error) {
      console.error('Dashboard content error:', error);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getTransactionIcon = (type) => {
    const icons = {
      deposit: <TrendingUp className="w-4 h-4 text-green-600" />,
      withdrawal: <TrendingDown className="w-4 h-4 text-red-600" />,
      transfer: <Activity className="w-4 h-4 text-blue-600" />,
      payment: <DollarSign className="w-4 h-4 text-purple-600" />
    };
    return icons[type] || <Activity className="w-4 h-4 text-gray-600" />;
  };

  const getTransactionColor = (amount) => {
    return amount > 0 ? 'text-green-600' : 'text-red-600';
  };

  const getActivityIcon = (action) => {
    const icons = {
      login: <User className="w-4 h-4 text-blue-600" />,
      profile_update: <Settings className="w-4 h-4 text-purple-600" />,
      password_change: <Shield className="w-4 h-4 text-green-600" />,
      api_access: <Activity className="w-4 h-4 text-gray-600" />
    };
    return icons[action] || <Activity className="w-4 h-4 text-gray-600" />;
  };

  const QuickActionCard = ({ icon: Icon, title, description, to, color = 'blue' }) => (
    <Link
      to={to}
      className={`bg-white rounded-lg shadow p-6 hover:shadow-lg transition-shadow cursor-pointer border-l-4 border-${color}-500`}
    >
      <div className="flex items-center">
        <div className={`p-3 bg-${color}-100 rounded-lg mr-4`}>
          <Icon className={`w-6 h-6 text-${color}-600`} />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
          <p className="text-sm text-gray-600">{description}</p>
        </div>
        <ChevronRight className="w-5 h-5 text-gray-400 ml-auto" />
      </div>
    </Link>
  );

  const BannerSection = () => {
    if (banners.length === 0) return null;

    return (
      <div className="mb-6">
        {banners.map((banner, index) => (
          <div key={banner.id} className={`mb-4 ${index < banners.length - 1 ? '' : 'mb-0'}`}>
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg p-6 text-white relative overflow-hidden">
              {banner.image_url && (
                <img 
                  src={banner.image_url} 
                  alt={banner.title}
                  className="absolute inset-0 w-full h-full object-cover opacity-20"
                />
              )}
              <div className="relative z-10">
                <h3 className="text-xl font-bold mb-2">{banner.title}</h3>
                {banner.subtitle && (
                  <p className="text-blue-100 mb-4">{banner.subtitle}</p>
                )}
                {banner.cta_text && banner.link_url && (
                  <a
                    href={banner.link_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center bg-white text-blue-600 px-4 py-2 rounded-lg font-medium hover:bg-blue-50 transition-colors"
                  >
                    {banner.cta_text}
                    <ArrowUpRight className="w-4 h-4 ml-2" />
                  </a>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const AnnouncementsSection = () => {
    if (announcements.length === 0) return null;

    return (
      <div className="mb-6">
        {announcements.map((announcement) => (
          <div key={announcement.id} className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
            <div className="flex items-start">
              <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" />
              <div>
                <h4 className="text-sm font-semibold text-yellow-800 mb-1">
                  {announcement.title}
                </h4>
                <p className="text-sm text-yellow-700">
                  {announcement.message}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white p-6 rounded-lg shadow">
                <div className="h-4 bg-gray-200 rounded w-1/2 mb-4"></div>
                <div className="h-8 bg-gray-200 rounded w-3/4"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex items-center text-red-700">
          <AlertCircle className="w-5 h-5 mr-2" />
          {error}
        </div>
      </div>
    );
  }

  if (!dashboardData) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
        <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">No data available</h3>
        <p className="text-gray-600">Unable to load dashboard information.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Welcome back, {dashboardData.user.name}!
        </h1>
        <p className="text-gray-600 mt-1">
          Here's what's happening with your accounts today.
        </p>
      </div>

      {/* Account Status Alert */}
      {(dashboardData.user.account_status === 'suspended' || !dashboardData.user.is_verified) && (
        <div className={`rounded-lg p-4 ${
          dashboardData.user.account_status === 'suspended' 
            ? 'bg-red-50 border border-red-200' 
            : 'bg-yellow-50 border border-yellow-200'
        }`}>
          <div className="flex items-center">
            <AlertCircle className={`w-5 h-5 mr-2 ${
              dashboardData.user.account_status === 'suspended' ? 'text-red-600' : 'text-yellow-600'
            }`} />
            <div>
              <h3 className={`font-medium ${
                dashboardData.user.account_status === 'suspended' ? 'text-red-800' : 'text-yellow-800'
              }`}>
                {dashboardData.user.account_status === 'suspended' ? 'Account Suspended' : 'Email Verification Required'}
              </h3>
              <p className={`text-sm mt-1 ${
                dashboardData.user.account_status === 'suspended' ? 'text-red-700' : 'text-yellow-700'
              }`}>
                {dashboardData.user.account_status === 'suspended' 
                  ? 'Your account has been suspended. Please contact support for assistance.'
                  : 'Please verify your email address to access all features.'
                }
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Banners and Announcements */}
      <BannerSection />
      <AnnouncementsSection />

      {/* Account Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-gray-600">Total Balance</h3>
            <button
              onClick={() => setShowBalance(!showBalance)}
              className="text-gray-400 hover:text-gray-600"
            >
              {showBalance ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {showBalance ? formatCurrency(dashboardData.accounts.total_balance) : '••••••'}
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Across {dashboardData.accounts.total_accounts} accounts
          </p>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-gray-600">Active Accounts</h3>
            <CreditCard className="w-5 h-5 text-gray-400" />
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {dashboardData.accounts.total_accounts}
          </p>
          <p className="text-sm text-gray-500 mt-2">
            {dashboardData.accounts.primary_accounts} primary account
          </p>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-gray-600">Account Status</h3>
            <div className={`px-2 py-1 text-xs font-medium rounded-full ${
              dashboardData.user.account_status === 'active' 
                ? 'bg-green-100 text-green-800' 
                : 'bg-red-100 text-red-800'
            }`}>
              {dashboardData.user.account_status}
            </div>
          </div>
          <p className="text-sm text-gray-600">
            KYC Status: <span className={`font-medium ${
              dashboardData.user.kyc_status === 'verified' ? 'text-green-600' : 'text-yellow-600'
            }`}>
              {dashboardData.user.kyc_status}
            </span>
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <QuickActionCard
          icon={CreditCard}
          title="View Accounts"
          description="Manage your accounts and balances"
          to="/user/accounts"
          color="blue"
        />
        <QuickActionCard
          icon={TrendingUp}
          title="Transfer Money"
          description="Send money to other accounts"
          to="/user/transfer"
          color="green"
        />
        <QuickActionCard
          icon={Bell}
          title="Notifications"
          description={`You have ${dashboardData.unread_notifications.length} unread`}
          to="/user/notifications"
          color="purple"
        />
        <QuickActionCard
          icon={MessageSquare}
          title="Get Support"
          description="Contact our support team"
          to="/user/support"
          color="orange"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Transactions */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Recent Transactions</h2>
              <Link
                to="/user/transactions"
                className="text-sm text-blue-600 hover:text-blue-700"
              >
                View all
              </Link>
            </div>
          </div>
          <div className="p-6">
            {dashboardData.recent_transactions.length > 0 ? (
              <div className="space-y-4">
                {dashboardData.recent_transactions.map((transaction) => (
                  <div key={transaction.id} className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div className="p-2 bg-gray-100 rounded-lg mr-3">
                        {getTransactionIcon(transaction.type)}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {transaction.description || transaction.type}
                        </p>
                        <p className="text-xs text-gray-500">
                          {transaction.account_number} • {formatDate(transaction.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-medium ${getTransactionColor(transaction.amount)}`}>
                        {transaction.amount > 0 ? '+' : ''}{formatCurrency(transaction.amount)}
                      </p>
                      <p className="text-xs text-gray-500 capitalize">{transaction.type}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <Activity className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No recent transactions</p>
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Recent Activity</h2>
              <Link
                to="/user/activity"
                className="text-sm text-blue-600 hover:text-blue-700"
              >
                View all
              </Link>
            </div>
          </div>
          <div className="p-6">
            {dashboardData.recent_activity.length > 0 ? (
              <div className="space-y-4">
                {dashboardData.recent_activity.map((activity, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div className="p-2 bg-gray-100 rounded-lg mr-3">
                        {getActivityIcon(activity.action)}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900 capitalize">
                          {activity.action.replace('_', ' ')}
                        </p>
                        <p className="text-xs text-gray-500">
                          {formatDate(activity.created_at)}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <Clock className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No recent activity</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Unread Notifications */}
      {dashboardData.unread_notifications.length > 0 && (
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Unread Notifications</h2>
              <Link
                to="/user/notifications"
                className="text-sm text-blue-600 hover:text-blue-700"
              >
                View all
              </Link>
            </div>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {dashboardData.unread_notifications.map((notification) => (
                <div key={notification.id} className="flex items-start">
                  <div className={`p-2 rounded-lg mr-3 ${
                    notification.priority === 'urgent' ? 'bg-red-100' :
                    notification.priority === 'high' ? 'bg-orange-100' :
                    notification.priority === 'normal' ? 'bg-blue-100' : 'bg-gray-100'
                  }`}>
                    <Bell className={`w-4 h-4 ${
                      notification.priority === 'urgent' ? 'text-red-600' :
                      notification.priority === 'high' ? 'text-orange-600' :
                      notification.priority === 'normal' ? 'text-blue-600' : 'text-gray-600'
                    }`} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">
                      {notification.title}
                    </p>
                    <p className="text-sm text-gray-600 mt-1">
                      {notification.message}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {formatDate(notification.created_at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserDashboard;
