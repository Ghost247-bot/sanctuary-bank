// ── AUTHENTICATION HOOK ─────────────────────────────────────────────────────
import { useState, useEffect, useContext, createContext, useCallback } from 'react';
import { authService } from '../auth/authService.js';
import { ROLES, PERMISSIONS } from '../auth/authConfig.js';

// ── AUTH CONTEXT ─────────────────────────────────────────────────────────────
const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// ── AUTH PROVIDER COMPONENT ─────────────────────────────────────────────────
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [permissions, setPermissions] = useState([]);

  // Initialize auth state on mount
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        setLoading(true);
        setError(null);

        // Check for existing tokens
        const token = authService.getAccessToken();
        if (!token) {
          setLoading(false);
          return;
        }

        // Get current user
        const currentUser = await authService.getCurrentUser();
        if (currentUser) {
          setUser(currentUser);
          setPermissions(authService.getUserPermissions());
          
          // Store user data in localStorage for easy access
          if (typeof window !== 'undefined') {
            localStorage.setItem('user_data', JSON.stringify(currentUser));
          }
        }
      } catch (err) {
        console.error('Auth initialization error:', err);
        setError(err.message);
        
        // Clear invalid tokens
        authService.clearTokens();
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // Login function
  const login = useCallback(async (credentials) => {
    try {
      setLoading(true);
      setError(null);

      const result = await authService.login(credentials);
      
      setUser(result.user);
      setPermissions(result.permissions);
      
      // Store user data
      if (typeof window !== 'undefined') {
        localStorage.setItem('user_data', JSON.stringify(result.user));
      }

      return { success: true, user: result.user };
    } catch (err) {
      const errorMessage = err.message || 'Login failed';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);

  // Register function
  const register = useCallback(async (userData) => {
    try {
      setLoading(true);
      setError(null);

      const result = await authService.register(userData);
      
      return result;
    } catch (err) {
      const errorMessage = err.message || 'Registration failed';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);

  // Logout function
  const logout = useCallback(async () => {
    try {
      await authService.logout();
      setUser(null);
      setPermissions([]);
      setError(null);
      
      // Clear user data
      if (typeof window !== 'undefined') {
        localStorage.removeItem('user_data');
      }
    } catch (err) {
      console.error('Logout error:', err);
      // Still clear local state even if server logout fails
      setUser(null);
      setPermissions([]);
    }
  }, []);

  // Refresh user data
  const refreshUser = useCallback(async () => {
    try {
      const currentUser = await authService.getCurrentUser();
      if (currentUser) {
        setUser(currentUser);
        setPermissions(authService.getUserPermissions());
        
        if (typeof window !== 'undefined') {
          localStorage.setItem('user_data', JSON.stringify(currentUser));
        }
      }
    } catch (err) {
      console.error('Refresh user error:', err);
      setError(err.message);
    }
  }, []);

  // Update user profile
  const updateProfile = useCallback(async (updates) => {
    try {
      setLoading(true);
      setError(null);

      // This would call an API to update user profile
      // For now, just update local state
      const updatedUser = { ...user, ...updates };
      setUser(updatedUser);
      
      if (typeof window !== 'undefined') {
        localStorage.setItem('user_data', JSON.stringify(updatedUser));
      }

      return { success: true, user: updatedUser };
    } catch (err) {
      const errorMessage = err.message || 'Profile update failed';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Change password
  const changePassword = useCallback(async (currentPassword, newPassword) => {
    try {
      setLoading(true);
      setError(null);

      // This would call an API to change password
      // For now, just simulate success
      await new Promise(resolve => setTimeout(resolve, 1000));

      return { success: true };
    } catch (err) {
      const errorMessage = err.message || 'Password change failed';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);

  // Enable/disable 2FA
  const toggleTwoFactor = useCallback(async (enabled) => {
    try {
      setLoading(true);
      setError(null);

      // This would call an API to toggle 2FA
      const updatedUser = { ...user, twoFactorEnabled: enabled };
      setUser(updatedUser);
      
      if (typeof window !== 'undefined') {
        localStorage.setItem('user_data', JSON.stringify(updatedUser));
      }

      return { success: true, user: updatedUser };
    } catch (err) {
      const errorMessage = err.message || '2FA toggle failed';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Permission check functions
  const hasPermission = useCallback((permission) => {
    return permissions.includes(permission);
  }, [permissions]);

  const hasAnyPermission = useCallback((permissionList) => {
    return permissionList.some(permission => permissions.includes(permission));
  }, [permissions]);

  const hasAllPermissions = useCallback((permissionList) => {
    return permissionList.every(permission => permissions.includes(permission));
  }, [permissions]);

  // Role check functions
  const hasRole = useCallback((role) => {
    return user?.role === role;
  }, [user]);

  const hasAnyRole = useCallback((roleList) => {
    return roleList.includes(user?.role);
  }, [user]);

  const isAdmin = useCallback(() => {
    return user?.role === ROLES.ADMIN;
  }, [user]);

  const isUser = useCallback(() => {
    return user?.role === ROLES.USER;
  }, [user]);

  // Get user display name
  const getDisplayName = useCallback(() => {
    if (!user) return '';
    return user.firstName && user.lastName 
      ? `${user.firstName} ${user.lastName}`
      : user.email || user.username || 'User';
  }, [user]);

  // Get user initials
  const getInitials = useCallback(() => {
    if (!user) return '';
    if (user.firstName && user.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    }
    return (user.email || user.username || 'U').substring(0, 2).toUpperCase();
  }, [user]);

  // Check if user is verified
  const isVerified = useCallback(() => {
    return user?.emailVerified && user?.phoneVerified;
  }, [user]);

  // Get account status
  const getAccountStatus = useCallback(() => {
    return user?.status || 'unknown';
  }, [user]);

  // Clear error
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const value = {
    // State
    user,
    loading,
    error,
    permissions,
    isAuthenticated: !!user,
    
    // Actions
    login,
    register,
    logout,
    refreshUser,
    updateProfile,
    changePassword,
    toggleTwoFactor,
    clearError,
    
    // Permission checks
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    
    // Role checks
    hasRole,
    hasAnyRole,
    isAdmin,
    isUser,
    
    // Utility functions
    getDisplayName,
    getInitials,
    isVerified,
    getAccountStatus
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// ── HIGHER-ORDER COMPONENTS ─────────────────────────────────────────────────

// Protect component based on authentication
export const withAuth = (WrappedComponent) => {
  return function WithAuthComponent(props) {
    const { isAuthenticated, loading } = useAuth();

    if (loading) {
      return <div>Loading...</div>;
    }

    if (!isAuthenticated) {
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
      return null;
    }

    return <WrappedComponent {...props} />;
  };
};

// Protect component based on permissions
export const withPermission = (requiredPermissions, options = {}) => {
  return (WrappedComponent) => {
    return function WithPermissionComponent(props) {
      const { hasPermission, hasAnyPermission, hasAllPermissions, loading } = useAuth();

      if (loading) {
        return <div>Loading...</div>;
      }

      let hasRequiredPermission = false;

      if (Array.isArray(requiredPermissions)) {
        if (options.requireAll) {
          hasRequiredPermission = hasAllPermissions(requiredPermissions);
        } else {
          hasRequiredPermission = hasAnyPermission(requiredPermissions);
        }
      } else {
        hasRequiredPermission = hasPermission(requiredPermissions);
      }

      if (!hasRequiredPermission) {
        if (typeof window !== 'undefined') {
          window.location.href = '/unauthorized';
        }
        return null;
      }

      return <WrappedComponent {...props} />;
    };
  };
};

// Protect component based on roles
export const withRole = (requiredRoles) => {
  return (WrappedComponent) => {
    return function WithRoleComponent(props) {
      const { hasAnyRole, loading } = useAuth();

      if (loading) {
        return <div>Loading...</div>;
      }

      const hasRequiredRole = Array.isArray(requiredRoles) 
        ? hasAnyRole(requiredRoles)
        : hasAnyRole([requiredRoles]);

      if (!hasRequiredRole) {
        if (typeof window !== 'undefined') {
          window.location.href = '/unauthorized';
        }
        return null;
      }

      return <WrappedComponent {...props} />;
    };
  };
};

// ── CUSTOM HOOKS ─────────────────────────────────────────────────────────────

// Hook for protected routes
export const useProtectedRoute = (requiredPermissions, options = {}) => {
  const { isAuthenticated, hasPermission, hasAnyPermission, hasAllPermissions, loading } = useAuth();

  if (loading) {
    return { authorized: false, loading: true, reason: 'loading' };
  }

  if (!isAuthenticated) {
    return { authorized: false, loading: false, reason: 'unauthenticated' };
  }

  if (requiredPermissions) {
    let hasRequiredPermission = false;

    if (Array.isArray(requiredPermissions)) {
      if (options.requireAll) {
        hasRequiredPermission = hasAllPermissions(requiredPermissions);
      } else {
        hasRequiredPermission = hasAnyPermission(requiredPermissions);
      }
    } else {
      hasRequiredPermission = hasPermission(requiredPermissions);
    }

    if (!hasRequiredPermission) {
      return { authorized: false, loading: false, reason: 'unauthorized' };
    }
  }

  return { authorized: true, loading: false, reason: 'authorized' };
};

// Hook for user preferences
export const useUserPreferences = () => {
  const { user, updateProfile } = useAuth();
  const [preferences, setPreferences] = useState({});

  useEffect(() => {
    if (user?.preferences) {
      setPreferences(user.preferences);
    }
  }, [user]);

  const updatePreferences = useCallback(async (newPreferences) => {
    try {
      const updatedUser = await updateProfile({
        preferences: { ...preferences, ...newPreferences }
      });
      setPreferences(updatedUser.user.preferences);
      return { success: true };
    } catch (error) {
      throw error;
    }
  }, [preferences, updateProfile]);

  return {
    preferences,
    updatePreferences
  };
};

// Hook for session management
export const useSession = () => {
  const { user, logout, refreshUser } = useAuth();
  const [sessionTimeout, setSessionTimeout] = useState(null);

  useEffect(() => {
    if (user) {
      // Set up session timeout warning
      const timeout = setTimeout(() => {
        // Show warning 5 minutes before session expires
        console.warn('Session will expire soon');
      }, 25 * 60 * 1000); // 25 minutes

      setSessionTimeout(timeout);

      return () => {
        if (timeout) {
          clearTimeout(timeout);
        }
      };
    }
  }, [user]);

  const extendSession = useCallback(async () => {
    try {
      await refreshUser();
      
      // Reset timeout
      if (sessionTimeout) {
        clearTimeout(sessionTimeout);
      }
      
      const newTimeout = setTimeout(() => {
        console.warn('Session will expire soon');
      }, 25 * 60 * 1000);
      
      setSessionTimeout(newTimeout);
    } catch (error) {
      console.error('Failed to extend session:', error);
      await logout();
    }
  }, [refreshUser, logout, sessionTimeout]);

  return {
    extendSession,
    sessionTimeout
  };
};

export default AuthContext;
