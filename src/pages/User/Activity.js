import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  Calendar, 
  Filter, 
  Search,
  User,
  Settings,
  Shield,
  CreditCard,
  MessageSquare,
  Eye,
  Globe,
  Clock,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

const UserActivity = () => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [filter, setFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchActivities();
  }, [currentPage, filter, searchTerm]);

  const fetchActivities = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const params = new URLSearchParams({
        page: currentPage,
        limit: 20,
        ...(searchTerm && { search: searchTerm }),
        ...(filter !== 'all' && { action: filter })
      });

      const response = await fetch(`/api/user/activity?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setActivities(data.data.activity);
        setPagination(data.data.pagination);
      } else {
        setError('Failed to fetch activity logs');
      }
    } catch (error) {
      console.error('Activity error:', error);
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getActivityIcon = (action) => {
    const icons = {
      login: <User className="w-4 h-4 text-blue-600" />,
      logout: <User className="w-4 h-4 text-gray-600" />,
      profile_update: <Settings className="w-4 h-4 text-purple-600" />,
      password_change: <Shield className="w-4 h-4 text-green-600" />,
      api_access: <Activity className="w-4 h-4 text-gray-600" />,
      support_request: <MessageSquare className="w-4 h-4 text-orange-600" />,
      account_created: <User className="w-4 h-4 text-blue-600" />,
      preferences_update: <Settings className="w-4 h-4 text-gray-600" />,
      transaction: <CreditCard className="w-4 h-4 text-green-600" />
    };
    return icons[action] || <Activity className="w-4 h-4 text-gray-600" />;
  };

  const getActivityColor = (action) => {
    const colors = {
      login: 'border-blue-200 bg-blue-50',
      logout: 'border-gray-200 bg-gray-50',
      profile_update: 'border-purple-200 bg-purple-50',
      password_change: 'border-green-200 bg-green-50',
      api_access: 'border-gray-200 bg-gray-50',
      support_request: 'border-orange-200 bg-orange-50',
      account_created: 'border-blue-200 bg-blue-50',
      preferences_update: 'border-gray-200 bg-gray-50',
      transaction: 'border-green-200 bg-green-50'
    };
    return colors[action] || colors.api_access;
  };

  const formatActionText = (action) => {
    const texts = {
      login: 'Logged in',
      logout: 'Logged out',
      profile_update: 'Updated profile',
      password_change: 'Changed password',
      api_access: 'API access',
      support_request: 'Submitted support request',
      account_created: 'Account created',
      preferences_update: 'Updated preferences',
      transaction: 'Transaction activity'
    };
    return texts[action] || action.replace('_', ' ');
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatRelativeTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) {
      const hours = Math.floor(diff / (1000 * 60 * 60));
      if (hours === 0) {
        const minutes = Math.floor(diff / (1000 * 60));
        return minutes <= 1 ? 'Just now' : `${minutes} minutes ago`;
      }
      return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
    } else if (days === 1) {
      return 'Yesterday';
    } else if (days < 7) {
      return `${days} days ago`;
    } else {
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
      });
    }
  };

  const getActivityDescription = (activity) => {
    if (activity.metadata) {
      try {
        const metadata = typeof activity.metadata === 'string' 
          ? JSON.parse(activity.metadata) 
          : activity.metadata;
        
        if (activity.action === 'profile_update' && metadata.updates) {
          const fields = Object.keys(metadata.updates);
          return `Updated: ${fields.join(', ')}`;
        }
        
        if (activity.action === 'api_access' && metadata.method && metadata.path) {
          return `${metadata.method} ${metadata.path}`;
        }
        
        if (activity.action === 'support_request' && metadata.subject) {
          return `Subject: ${metadata.subject}`;
        }
      } catch (e) {
        // Ignore JSON parsing errors
      }
    }
    
    return '';
  };

  const getIPAddress = (ipAddress) => {
    if (!ipAddress) return 'Unknown';
    return ipAddress;
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-6"></div>
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="bg-white rounded-lg shadow p-6">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Activity Log</h1>
        <p className="text-gray-600 mt-1">Track your account activity and security events</p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center text-red-700">
            <AlertCircle className="w-5 h-5 mr-2" />
            {error}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search activity..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 w-full md:w-64 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Activities</option>
              <option value="login">Login</option>
              <option value="profile_update">Profile Updates</option>
              <option value="password_change">Password Changes</option>
              <option value="api_access">API Access</option>
              <option value="support_request">Support Requests</option>
            </select>
          </div>

          <div className="flex items-center space-x-2 text-sm text-gray-600">
            <Activity className="w-4 h-4" />
            <span>{pagination?.total || 0} activities</span>
          </div>
        </div>
      </div>

      {/* Activity List */}
      <div className="space-y-4">
        {activities.length > 0 ? (
          activities.map((activity) => (
            <div
              key={activity.id}
              className={`bg-white rounded-lg shadow p-6 border-l-4 ${getActivityColor(activity.action)}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start space-x-4 flex-1">
                  <div className="flex-shrink-0 mt-1">
                    {getActivityIcon(activity.action)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-medium text-gray-900">
                        {formatActionText(activity.action)}
                      </h3>
                      <div className="flex items-center space-x-2 text-xs text-gray-500">
                        <Clock className="w-3 h-3" />
                        <span>{formatRelativeTime(activity.created_at)}</span>
                      </div>
                    </div>
                    
                    {getActivityDescription(activity) && (
                      <p className="text-gray-600 text-sm mb-2">
                        {getActivityDescription(activity)}
                      </p>
                    )}

                    <div className="flex items-center space-x-6 text-xs text-gray-500">
                      <div className="flex items-center">
                        <Calendar className="w-3 h-3 mr-1" />
                        <span>{formatDate(activity.created_at)}</span>
                      </div>
                      
                      {activity.ip_address && (
                        <div className="flex items-center">
                          <Globe className="w-3 h-3 mr-1" />
                          <span>{getIPAddress(activity.ip_address)}</span>
                        </div>
                      )}
                      
                      {activity.entity_type && (
                        <div className="flex items-center">
                          <Eye className="w-3 h-3 mr-1" />
                          <span>{activity.entity_type}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="bg-white rounded-lg shadow p-12 text-center">
            <Activity className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {filter === 'all' ? 'No activity found' : `No ${filter} activity found`}
            </h3>
            <p className="text-gray-600 mb-6">
              {filter === 'all' 
                ? 'Your activity will appear here as you use your account.'
                : `No ${filter} activities found in the selected time range.`
              }
            </p>
            {filter !== 'all' && (
              <button
                onClick={() => setFilter('all')}
                className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                View All Activities
              </button>
            )}
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination && pagination.pages > 1 && (
        <div className="bg-white rounded-lg shadow px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex-1 flex justify-between sm:hidden">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage <= 1}
                className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(Math.min(pagination.pages, currentPage + 1))}
                disabled={currentPage >= pagination.pages}
                className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  Showing <span className="font-medium">{(currentPage - 1) * pagination.limit + 1}</span> to{' '}
                  <span className="font-medium">{Math.min(currentPage * pagination.limit, pagination.total)}</span> of{' '}
                  <span className="font-medium">{pagination.total}</span> results
                </p>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage <= 1}
                    className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                    Page {currentPage} of {pagination.pages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(Math.min(pagination.pages, currentPage + 1))}
                    disabled={currentPage >= pagination.pages}
                    className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </nav>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Security Note */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-center text-blue-800">
          <Shield className="w-5 h-5 mr-2" />
          <div>
            <p className="font-medium">Security Information</p>
            <p className="text-sm mt-1">
              This log shows your account activity for the past 30 days. 
              If you see any suspicious activity, please contact support immediately.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserActivity;
