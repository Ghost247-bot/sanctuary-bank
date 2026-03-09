const jwt = require('jsonwebtoken');
const { query } = require('../config/database');
const tokenService = require('../services/tokenService');

/**
 * Authentication middleware - verifies JWT token and sets user in request
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access token required',
        error: 'TOKEN_REQUIRED',
        requestId: req.requestId
      });
    }

    const token = authHeader.substring(7);
    
    // Verify JWT token
    const decoded = tokenService.verifyAccessToken(token);
    
    // Get user with role information
    const userResult = await query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.account_status,
              u.last_login, u.kyc_status,
              ur.name as role_name, ur.permissions as role_permissions
       FROM users u
       LEFT JOIN user_roles ur ON u.role_id = ur.id
       WHERE u.id = $1`,
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'User not found',
        error: 'USER_NOT_FOUND',
        requestId: req.requestId
      });
    }

    const user = userResult.rows[0];
    
    // Check if user is active
    if (user.account_status !== 'active') {
      return res.status(401).json({
        success: false,
        message: 'Account is inactive',
        error: 'ACCOUNT_INACTIVE',
        requestId: req.requestId
      });
    }

    // Parse permissions if they exist
    let permissions = [];
    if (user.role_permissions) {
      try {
        permissions = JSON.parse(user.role_permissions);
      } catch (error) {
        console.error('Error parsing permissions:', error);
      }
    }

    // Parse active sessions
    let activeSessions = [];
    if (user.active_sessions && user.active_sessions[0]) {
      try {
        activeSessions = user.active_sessions.filter(session => session !== null);
      } catch (error) {
        console.error('Error parsing sessions:', error);
      }
    }

    // Set user in request
    req.user = {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      isActive: user.is_active,
      isVerified: user.is_verified,
      lastLogin: user.last_login,
      role: user.role_name || 'customer',
      permissions,
      activeSessions
    };

    next();
  } catch (error) {
    console.error(`[${req.requestId}] Authentication error:`, error);
    
    if (error.message === 'Token expired') {
      return res.status(401).json({
        success: false,
        message: 'Access token expired',
        error: 'TOKEN_EXPIRED',
        requestId: req.requestId
      });
    }
    
    if (error.message === 'Invalid token' || error.message === 'Invalid token type') {
      return res.status(401).json({
        success: false,
        message: 'Invalid access token',
        error: 'INVALID_TOKEN',
        requestId: req.requestId
      });
    }
    
    return res.status(401).json({
      success: false,
      message: 'Authentication failed',
      error: 'AUTHENTICATION_ERROR',
      requestId: req.requestId
    });
  }
};

/**
 * Authorization middleware - checks if user has required permissions
 * @param {array|string} permissions - Required permissions
 * @param {object} options - Additional options
 */
const authorize = (permissions = [], options = {}) => {
  const {
    requireAll = true, // If true, user must have all permissions; if false, any permission is sufficient
    allowSelf = false, // If true, allow users to access their own resources
    selfIdParam = 'id' // Parameter name for user ID in self-authorization
  } = options;

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        error: 'AUTHENTICATION_REQUIRED',
        requestId: req.requestId
      });
    }

    // Check self-authorization
    if (allowSelf && req.params[selfIdParam] === req.user.id) {
      return next();
    }

    // If no permissions required, allow access
    if (!permissions || permissions.length === 0) {
      return next();
    }

    const userPermissions = req.user.permissions || [];
    const requiredPermissions = Array.isArray(permissions) ? permissions : [permissions];
    
    let hasPermission;
    if (requireAll) {
      hasPermission = requiredPermissions.every(permission => 
        userPermissions.includes(permission)
      );
    } else {
      hasPermission = requiredPermissions.some(permission => 
        userPermissions.includes(permission)
      );
    }

    if (!hasPermission) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
        error: 'INSUFFICIENT_PERMISSIONS',
        required: requiredPermissions,
        userPermissions,
        requestId: req.requestId
      });
    }

    next();
  };
};

/**
 * Role-based authorization middleware
 * @param {array|string} roles - Required roles
 */
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        error: 'AUTHENTICATION_REQUIRED',
        requestId: req.requestId
      });
    }

    const requiredRoles = Array.isArray(roles) ? roles : [roles];
    
    if (!requiredRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient role privileges',
        error: 'INSUFFICIENT_ROLE',
        required: requiredRoles,
        userRole: req.user.role,
        requestId: req.requestId
      });
    }

    next();
  };
};

/**
 * Optional authentication middleware - doesn't fail if no token provided
 */
const optionalAuthenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(); // No token, continue without authentication
    }

    const token = authHeader.substring(7);
    const decoded = tokenService.verifyAccessToken(token);
    
    // Get user information
    const userResult = await query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.is_active,
              ur.name as role_name, ur.permissions as role_permissions
       FROM users u
       LEFT JOIN user_roles ur ON u.role_id = ur.id
       WHERE u.id = $1 AND u.is_active = true`,
      [decoded.userId]
    );

    if (userResult.rows.length > 0) {
      const user = userResult.rows[0];
      let permissions = [];
      
      if (user.role_permissions) {
        try {
          permissions = JSON.parse(user.role_permissions);
        } catch (error) {
          console.error('Error parsing permissions:', error);
        }
      }

      req.user = {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role_name || 'customer',
        permissions
      };
    }

    next();
  } catch (error) {
    // Log error but don't fail the request
    console.error(`[${req.requestId}] Optional authentication error:`, error);
    next();
  }
};

/**
 * API Key authentication middleware
 */
const authenticateApiKey = async (req, res, next) => {
  try {
    const apiKey = req.headers['x-api-key'];
    
    if (!apiKey) {
      return res.status(401).json({
        success: false,
        message: 'API key required',
        error: 'API_KEY_REQUIRED',
        requestId: req.requestId
      });
    }

    // Verify API key (implement your API key verification logic)
    const result = await query(
      'SELECT * FROM api_keys WHERE key_hash = $1 AND is_active = true AND expires_at > NOW()',
      [crypto.createHash('sha256').update(apiKey).digest('hex')]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid API key',
        error: 'INVALID_API_KEY',
        requestId: req.requestId
      });
    }

    const apiKeyData = result.rows[0];
    
    req.apiKey = {
      id: apiKeyData.id,
      name: apiKeyData.name,
      permissions: apiKeyData.permissions || [],
      rateLimit: apiKeyData.rate_limit || 1000
    };

    next();
  } catch (error) {
    console.error(`[${req.requestId}] API key authentication error:`, error);
    return res.status(401).json({
      success: false,
      message: 'API key authentication failed',
      error: 'API_KEY_AUTH_ERROR',
      requestId: req.requestId
    });
  }
};

/**
 * Device verification middleware
 */
const verifyDevice = async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
      error: 'AUTHENTICATION_REQUIRED',
      requestId: req.requestId
    });
  }

  const deviceId = req.headers['x-device-id'];
  const userAgent = req.headers['user-agent'];
  
  if (!deviceId) {
    return res.status(400).json({
      success: false,
      message: 'Device ID required',
      error: 'DEVICE_ID_REQUIRED',
      requestId: req.requestId
    });
  }

  try {
    // Check if device is registered for this user
    const result = await query(
      `SELECT id FROM user_devices 
       WHERE user_id = $1 AND device_id = $2 AND is_active = true`,
      [req.user.id, deviceId]
    );

    if (result.rows.length === 0) {
      // Device not found, could be a new device
      req.isNewDevice = true;
    } else {
      req.isNewDevice = false;
    }

    req.deviceInfo = {
      id: deviceId,
      userAgent,
      ipAddress: req.ip
    };

    next();
  } catch (error) {
    console.error(`[${req.requestId}] Device verification error:`, error);
    return res.status(500).json({
      success: false,
      message: 'Device verification failed',
      error: 'DEVICE_VERIFICATION_ERROR',
      requestId: req.requestId
    });
  }
};

/**
 * Session validation middleware
 */
const validateSession = async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
      error: 'AUTHENTICATION_REQUIRED',
      requestId: req.requestId
    });
  }

  try {
    // Check if user has active sessions
    const result = await query(
      'SELECT COUNT(*) as active_sessions FROM refresh_tokens WHERE user_id = $1 AND expires_at > NOW()',
      [req.user.id]
    );

    if (parseInt(result.rows[0].active_sessions) === 0) {
      return res.status(401).json({
        success: false,
        message: 'No active sessions found',
        error: 'NO_ACTIVE_SESSIONS',
        requestId: req.requestId
      });
    }

    next();
  } catch (error) {
    console.error(`[${req.requestId}] Session validation error:`, error);
    return res.status(500).json({
      success: false,
      message: 'Session validation failed',
      error: 'SESSION_VALIDATION_ERROR',
      requestId: req.requestId
    });
  }
};

module.exports = {
  authenticate,
  authorize,
  requireRole,
  optionalAuthenticate,
  authenticateApiKey,
  verifyDevice,
  validateSession
};
