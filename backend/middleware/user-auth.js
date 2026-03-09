const jwt = require('jsonwebtoken');
const { query } = require('../config/database');

// JWT token verification
const verifyToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return null;
  }
};

// Get user by ID with role information
const getUserById = async (userId) => {
  const result = await query(`
    SELECT 
      u.id,
      u.email,
      u.first_name,
      u.last_name,
      u.phone,
      u.is_active,
      u.kyc_status,
      u.created_at,
      u.updated_at,
      ur.name as role_name,
      ur.display_name as role_display_name,
      ur.permissions as role_permissions
    FROM users u
    LEFT JOIN user_roles ur ON u.role_id = ur.id
    WHERE u.id = $1 AND u.is_active = true
  `, [userId]);
  
  return result.rows[0];
};

// Check if session is valid
const isSessionValid = async (userId, token) => {
  const crypto = require('crypto');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  
  const result = await query(`
    SELECT id, expires_at 
    FROM user_sessions 
    WHERE user_id = $1 AND token_hash = $2 AND expires_at > CURRENT_TIMESTAMP
  `, [userId, tokenHash]);
  
  return result.rows.length > 0;
};

// Update session last accessed
const updateSessionAccess = async (userId, token) => {
  const crypto = require('crypto');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  
  await query(`
    UPDATE user_sessions 
    SET last_active = CURRENT_TIMESTAMP 
    WHERE user_id = $1 AND token_hash = $2
  `, [userId, tokenHash]);
};

// Log user activity
const logUserActivity = async (userId, action, entityType = null, entityId = null, metadata = null, ip = null, userAgent = null) => {
  try {
    await query(`
      INSERT INTO user_activity_logs (user_id, action, entity_type, entity_id, metadata, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [userId, action, entityType, entityId, metadata, ip, userAgent]);
  } catch (error) {
    console.error('Failed to log user activity:', error);
  }
};

// Main authentication middleware
const authenticateUser = async (req, res, next) => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access token required',
        error: 'TOKEN_REQUIRED'
      });
    }

    const token = authHeader.substring(7);
    
    // Verify JWT token
    const decoded = verifyToken(token);
    if (!decoded) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token',
        error: 'INVALID_TOKEN'
      });
    }

    // Check if session is still valid
    const sessionValid = await isSessionValid(decoded.userId, token);
    if (!sessionValid) {
      return res.status(401).json({
        success: false,
        message: 'Session expired',
        error: 'SESSION_EXPIRED'
      });
    }

    // Get user information
    const user = await getUserById(decoded.userId);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found or inactive',
        error: 'USER_NOT_FOUND'
      });
    }

    // Check account status
    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Account is inactive',
        error: 'ACCOUNT_INACTIVE'
      });
    }

    // Update session access time
    await updateSessionAccess(decoded.userId, token);

    // Attach user to request object
    req.user = user;
    req.token = token;

    // Log user activity
    await logUserActivity(
      user.id,
      'api_access',
      'api_endpoint',
      null,
      { method: req.method, path: req.path },
      req.ip,
      req.get('User-Agent')
    );

    next();
  } catch (error) {
    console.error('Authentication error:', {
      message: error.message,
      stack: error.stack,
      path: req.path,
      method: req.method
    });
    return res.status(401).json({
      success: false,
      message: 'Authentication failed',
      error: 'AUTH_ERROR'
    });
  }
};

// Optional authentication (doesn't fail if no token)
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);
    
    if (decoded) {
      const sessionValid = await isSessionValid(decoded.userId, token);
      if (sessionValid) {
        const user = await getUserById(decoded.userId);
        if (user) {
          req.user = user;
          req.token = token;
          await updateSessionAccess(decoded.userId, token);
        }
      }
    }

    next();
  } catch (error) {
    console.error('Optional auth error:', error);
    next();
  }
};

// Check if user has specific permission
const requirePermission = (permission) => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        error: 'AUTH_REQUIRED'
      });
    }

    const userPermissions = req.user.role_permissions || [];
    if (!userPermissions.includes(permission)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
        error: 'INSUFFICIENT_PERMISSIONS'
      });
    }

    next();
  };
};

// Check if user has any of the specified permissions
const requireAnyPermission = (permissions) => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        error: 'AUTH_REQUIRED'
      });
    }

    const userPermissions = req.user.role_permissions || [];
    const hasPermission = permissions.some(permission => userPermissions.includes(permission));

    if (!hasPermission) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
        error: 'INSUFFICIENT_PERMISSIONS'
      });
    }

    next();
  };
};

// Check if user has specific role
const requireRole = (role) => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        error: 'AUTH_REQUIRED'
      });
    }

    if (req.user.role_name !== role) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient role',
        error: 'INSUFFICIENT_ROLE'
      });
    }

    next();
  };
};

// Check if user has any of the specified roles
const requireAnyRole = (roles) => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        error: 'AUTH_REQUIRED'
      });
    }

    const hasRole = roles.includes(req.user.role_name);

    if (!hasRole) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient role',
        error: 'INSUFFICIENT_ROLE'
      });
    }

    next();
  };
};

// Force password reset check
const requireNoPasswordReset = (req, res, next) => {
  if (req.user && req.user.force_password_reset) {
    return res.status(403).json({
      success: false,
      message: 'Password reset required',
      error: 'PASSWORD_RESET_REQUIRED'
    });
  }
  next();
};

// Check if user is verified
const requireVerification = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
      error: 'AUTH_REQUIRED'
    });
  }

  // Note: is_verified column removed; consider adding a verification flag or remove this middleware
  next();
};

module.exports = {
  authenticateUser,
  optionalAuth,
  requirePermission,
  requireAnyPermission,
  requireRole,
  requireAnyRole,
  requireNoPasswordReset,
  requireVerification,
  logUserActivity,
  verifyToken,
  getUserById,
  isSessionValid
};
