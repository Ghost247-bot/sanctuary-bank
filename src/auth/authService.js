// ── AUTHENTICATION SERVICE ───────────────────────────────────────────────────
import { AUTH_CONFIG, ROLES, ROLE_PERMISSIONS, generateTokens, verifyToken, refreshAccessToken, validatePassword } from './authConfig.js';

// ── USER REGISTRATION ───────────────────────────────────────────────────────
export class AuthService {
  constructor() {
    this.baseURL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
    this.refreshTokenPromise = null;
  }

  // Register new user with role assignment
  async register(userData, assignedBy = null) {
    try {
      // Validate password
      const passwordValidation = validatePassword(userData.password);
      if (!passwordValidation.isValid) {
        throw new Error(passwordValidation.errors.join(', '));
      }

      // Check if user has permission to assign the requested role
      if (assignedBy) {
        const assignerRole = await this.getUserRole(assignedBy);
        if (!this.canAssignRole(assignerRole, userData.role)) {
          throw new Error('Insufficient permissions to assign this role');
        }
      }

      const response = await fetch(`${this.baseURL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...userData,
          assignedBy,
          registeredAt: new Date().toISOString(),
          status: 'pending_verification'
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Registration failed');
      }

      const result = await response.json();
      
      // Send verification email
      await this.sendVerificationEmail(userData.email);
      
      return {
        success: true,
        message: 'Registration successful. Please check your email for verification.',
        userId: result.userId
      };
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    }
  }

  // User login with rate limiting and account lockout
  async login(credentials) {
    try {
      // Check rate limiting
      await this.checkRateLimit(credentials.email);
      
      // Check account lockout
      const lockoutStatus = await this.checkAccountLockout(credentials.email);
      if (lockoutStatus.isLocked) {
        throw new Error(`Account is locked. Try again after ${Math.ceil(lockoutStatus.remainingTime / 60000)} minutes.`);
      }

      const response = await fetch(`${this.baseURL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(credentials)
      });

      if (!response.ok) {
        await this.handleFailedLogin(credentials.email);
        const error = await response.json();
        throw new Error(error.message || 'Login failed');
      }

        const result = await response.json();
        
        // Reset failed login attempts on successful login
        await this.resetFailedAttempts(credentials.email);
        
        // Store tokens from server response (use same keys as App.js)
        const serverToken = result.data?.tokens?.accessToken || result.data?.token;
        const serverRefreshToken = result.data?.tokens?.refreshToken || result.data?.refreshToken || serverToken;
        const userData = result.data?.user;
        
        if (serverToken) {
          localStorage.setItem('token', serverToken);
          localStorage.setItem('refreshToken', serverRefreshToken);
        }
        if (userData) {
          localStorage.setItem('user', JSON.stringify(userData));
        }
        
        // Log successful login
        await this.logSecurityEvent('login_success', {
          userId: result.data?.user?.id,
          email: credentials.email,
          ip: await this.getClientIP(),
          userAgent: navigator.userAgent
        });

        return {
          success: true,
          user: result.data?.user,
          tokens: { accessToken: serverToken, refreshToken: serverRefreshToken },
          permissions: ROLE_PERMISSIONS[result.data?.user?.role] || []
        };
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  }

  // Logout and invalidate tokens
  async logout() {
    try {
      const refreshToken = this.getRefreshToken();
      
      if (refreshToken) {
        await fetch(`${this.baseURL}/auth/logout`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.getAccessToken()}`
          },
          body: JSON.stringify({ refreshToken })
        });
      }

      // Clear local storage
      this.clearTokens();
      
      // Log logout event
      await this.logSecurityEvent('logout', {
        userId: this.getCurrentUserId(),
        timestamp: new Date().toISOString()
      });

      return { success: true };
    } catch (error) {
      console.error('Logout error:', error);
      // Still clear local tokens even if server logout fails
      this.clearTokens();
      throw error;
    }
  }

  // Refresh access token
  async refreshAccessToken() {
    // Prevent multiple refresh requests
    if (this.refreshTokenPromise) {
      return this.refreshTokenPromise;
    }

    this.refreshTokenPromise = this.performTokenRefresh();
    
    try {
      const result = await this.refreshTokenPromise;
      return result;
    } finally {
      this.refreshTokenPromise = null;
    }
  }

  async performTokenRefresh() {
    try {
      const refreshToken = this.getRefreshToken();
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await fetch(`${this.baseURL}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken })
      });

      if (!response.ok) {
        throw new Error('Token refresh failed');
      }

      const result = await response.json();
      
      // Store new tokens
      this.storeTokens(result.tokens);
      
      return {
        success: true,
        tokens: result.tokens
      };
    } catch (error) {
      console.error('Token refresh error:', error);
      this.clearTokens();
      throw error;
    }
  }

  // Get current authenticated user
  async getCurrentUser() {
    try {
      const token = this.getAccessToken();
      if (!token) {
        return null;
      }

      const response = await fetch(`${this.baseURL}/auth/me`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        if (response.status === 401) {
          // Token expired, try to refresh
          await this.refreshAccessToken();
          // Retry with new token
          const retryResponse = await fetch(`${this.baseURL}/auth/me`, {
            headers: {
              'Authorization': `Bearer ${this.getAccessToken()}`
            }
          });
          
          if (!retryResponse.ok) {
            throw new Error('Authentication failed');
          }
          
          return await retryResponse.json();
        }
        throw new Error('Failed to get user data');
      }

      return await response.json();
    } catch (error) {
      console.error('Get current user error:', error);
      this.clearTokens();
      return null;
    }
  }

  // Check if user has specific permission
  hasPermission(permission) {
    const userPermissions = this.getUserPermissions();
    return userPermissions.includes(permission);
  }

  // Check if user has any of the specified permissions
  hasAnyPermission(permissions) {
    const userPermissions = this.getUserPermissions();
    return permissions.some(permission => userPermissions.includes(permission));
  }

  // Check if user has all specified permissions
  hasAllPermissions(permissions) {
    const userPermissions = this.getUserPermissions();
    return permissions.every(permission => userPermissions.includes(permission));
  }

  // Check if user has specific role
  hasRole(role) {
    const userRole = this.getUserRole();
    return userRole === role;
  }

  // Check if user has any of the specified roles
  hasAnyRole(roles) {
    const userRole = this.getUserRole();
    return roles.includes(userRole);
  }

  // Role hierarchy check - admin can assign user role only
  canAssignRole(assignerRole, targetRole) {
    const roleHierarchy = {
      [ROLES.ADMIN]: [ROLES.USER],
      [ROLES.USER]: []
    };

    return roleHierarchy[assignerRole]?.includes(targetRole) || false;
  }

  // Update user role (admin only)
  async updateUserRole(userId, newRole, updatedBy) {
    try {
      const updaterRole = await this.getUserRole(updatedBy);
      
      if (!this.canAssignRole(updaterRole, newRole)) {
        throw new Error('Insufficient permissions to assign this role');
      }

      const response = await fetch(`${this.baseURL}/users/${userId}/role`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.getAccessToken()}`
        },
        body: JSON.stringify({
          role: newRole,
          updatedBy,
          updatedAt: new Date().toISOString()
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to update user role');
      }

      // Log role change
      await this.logSecurityEvent('role_changed', {
        userId,
        newRole,
        updatedBy,
        timestamp: new Date().toISOString()
      });

      return await response.json();
    } catch (error) {
      console.error('Update user role error:', error);
      throw error;
    }
  }

  // ── HELPER METHODS ───────────────────────────────────────────────────────

  // Token storage methods
  storeTokens(tokens) {
    if (typeof window !== 'undefined') {
      localStorage.setItem('token', tokens.accessToken);
      localStorage.setItem('refreshToken', tokens.refreshToken);
    }
  }

  clearTokens() {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      // Also clear old keys for compatibility
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('token_expires_at');
      localStorage.removeItem('user_data');
    }
  }

  getAccessToken() {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('token');
    }
    return null;
  }

  getRefreshToken() {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('refreshToken');
    }
    return null;
  }

  getUserPermissions() {
    if (typeof window !== 'undefined') {
      const userData = localStorage.getItem('user');
      if (userData) {
        const user = JSON.parse(userData);
        return ROLE_PERMISSIONS[user.role] || [];
      }
    }
    return [];
  }

  getUserRole() {
    if (typeof window !== 'undefined') {
      const userData = localStorage.getItem('user');
      if (userData) {
        const user = JSON.parse(userData);
        return user.role;
      }
    }
    return null;
  }

  getCurrentUserId() {
    if (typeof window !== 'undefined') {
      const userData = localStorage.getItem('user');
      if (userData) {
        const user = JSON.parse(userData);
        return user.id;
      }
    }
    return null;
  }

  // Security methods
  async checkRateLimit(email) {
    // Implement rate limiting logic
    // This would typically check against a Redis or database store
    return true; // Placeholder
  }

  async checkAccountLockout(email) {
    // Check if account is locked due to failed login attempts
    return { isLocked: false, remainingTime: 0 }; // Placeholder
  }

  async handleFailedLogin(email) {
    // Increment failed login attempts and potentially lock account
    // This would typically update a database record
  }

  async resetFailedAttempts(email) {
    // Reset failed login attempts on successful login
    // This would typically update a database record
  }

  async sendVerificationEmail(email) {
    // Send email verification link
    // This would integrate with an email service
  }

  async logSecurityEvent(eventType, data) {
    // Log security events for audit purposes
    console.log('Security Event:', eventType, data);
    // This would typically write to an audit log
  }

  async getClientIP() {
    // Get client IP address for security logging
    return '127.0.0.1'; // Placeholder
  }

  async getUserRole(userId) {
    // Get user role from database
    return ROLES.USER; // Placeholder
  }
}

// Export singleton instance
export const authService = new AuthService();
