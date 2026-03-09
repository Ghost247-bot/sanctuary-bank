const jwt = require('jsonwebtoken');
const { query } = require('../config/database');

// Authentication middleware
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
    
    // Check if session exists and is valid
    const sessionResult = await query(
      'SELECT * FROM user_sessions WHERE user_id = $1 AND token_hash = $2 AND expires_at > NOW()',
      [decoded.userId, require('crypto').createHash('sha256').update(token).digest('hex')]
    );

    if (sessionResult.rows.length === 0) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid or expired session.' 
      });
    }

    // Update last active timestamp
    await query(
      'UPDATE user_sessions SET last_active = NOW() WHERE id = $1',
      [sessionResult.rows[0].id]
    );

    // Get user details
    const userResult = await query(
      'SELECT id, email, first_name, last_name, kyc_status, is_active FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (userResult.rows.length === 0 || userResult.rows[0].is_active === false) {
      return res.status(401).json({ 
        success: false, 
        message: 'User account not found or inactive.' 
      });
    }

    req.user = userResult.rows[0];
    req.session = sessionResult.rows[0];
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
        message: 'Token expired.' 
      });
    }
    console.error('Auth middleware error:', error);
    res.status(401).json({ 
      success: false, 
      message: 'Authentication failed.',
      error: 'AUTH_ERROR'
    });
  }
};

// Optional authentication - doesn't fail if no token
const optionalAuth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const sessionResult = await query(
      'SELECT * FROM user_sessions WHERE user_id = $1 AND token_hash = $2 AND expires_at > NOW()',
      [decoded.userId, require('crypto').createHash('sha256').update(token).digest('hex')]
    );

    if (sessionResult.rows.length === 0) {
      req.user = null;
      return next();
    }

    const userResult = await query(
      'SELECT id, email, first_name, last_name, is_verified, is_active, kyc_status FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (userResult.rows.length > 0 && userResult.rows[0].is_active) {
      req.user = userResult.rows[0];
    } else {
      req.user = null;
    }
    
    next();
  } catch (error) {
    req.user = null;
    next();
  }
};

// KYC verification middleware
const requireKYC = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ 
      success: false, 
      message: 'Authentication required.' 
    });
  }

  if (req.user.kyc_status !== 'verified') {
    return res.status(403).json({ 
      success: false, 
      message: 'KYC verification required for this action.',
      kycStatus: req.user.kyc_status
    });
  }

  next();
};

// Email verification middleware
const requireEmailVerification = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ 
      success: false, 
      message: 'Authentication required.' 
    });
  }

  if (!req.user.is_verified) {
    return res.status(403).json({ 
      success: false, 
      message: 'Email verification required for this action.' 
    });
  }

  next();
};

// Role-based access control (for future admin features)
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required.' 
      });
    }

    // For now, all users are 'customer' role
    // This can be extended later for admin roles
    const userRole = 'customer';
    
    if (!roles.includes(userRole)) {
      return res.status(403).json({ 
        success: false, 
        message: 'Insufficient permissions.' 
      });
    }

    next();
  };
};

module.exports = {
  authenticate,
  optionalAuth,
  requireKYC,
  requireEmailVerification,
  requireRole
};
