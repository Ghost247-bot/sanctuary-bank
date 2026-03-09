const jwt = require('jsonwebtoken');
const { query } = require('../config/database');

// Authenticate and verify role
const authenticate = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: 'Access denied. No token provided.' 
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const userResult = await query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.is_active,
              COALESCE(ur.name, 'customer') AS role
       FROM users u
       LEFT JOIN user_roles ur ON ur.id = u.role_id
       WHERE u.id = $1`,
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ 
        success: false, 
        message: 'User not found.' 
      });
    }

    const user = userResult.rows[0];

    if (!user.is_active) {
      return res.status(401).json({ 
        success: false, 
        message: 'Account is inactive.' 
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid token.' 
      });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ 
        success: false, 
        message: 'Token expired.',
        expired: true
      });
    }
    console.error('Auth middleware error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error.' 
    });
  }
};

// Require admin/manager role
const requireAdmin = async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ 
      success: false, 
      message: 'Authentication required.' 
    });
  }

  const adminRoles = ['admin', 'super_admin', 'manager'];
  if (!adminRoles.includes(req.user.role)) {
    return res.status(403).json({ 
      success: false, 
      message: 'Admin access required.',
      requiredRole: 'admin',
      userRole: req.user.role
    });
  }

  next();
};

// Require any authenticated user (customer, employee, manager, admin all qualify)
const requireUser = async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ 
      success: false, 
      message: 'Authentication required.' 
    });
  }
  next();
};

// Check if user can access their own resources or is admin
const requireOwnerOrAdmin = (resourceUserIdParam = 'userId') => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required.' 
      });
    }

    const resourceUserId = req.params[resourceUserIdParam] || req.body.userId;
    
    if (req.user.role === 'admin' || req.user.id === resourceUserId) {
      next();
    } else {
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied. You can only access your own resources.' 
      });
    }
  };
};

// Log admin activity
const logAdminActivity = async (adminId, action, entityType, entityId, targetUserId, description, metadata = {}) => {
  try {
    await query(
      `INSERT INTO admin_activity_logs 
       (admin_user_id, action, entity_type, entity_id, target_user_id, description, metadata, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        adminId,
        action,
        entityType,
        entityId,
        targetUserId,
        description,
        JSON.stringify(metadata),
        metadata.ip || null
      ]
    );
  } catch (error) {
    console.error('Failed to log admin activity:', error);
  }
};

module.exports = {
  authenticate,
  requireAdmin,
  requireUser,
  requireOwnerOrAdmin,
  logAdminActivity
};
