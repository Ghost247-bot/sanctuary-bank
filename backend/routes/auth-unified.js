const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { query } = require('../config/database');
const { authenticate } = require('../middleware/role-auth');

const router = express.Router();

// Generate JWT token
const generateToken = (userId, role) => {
  return jwt.sign(
    { userId, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

// ── UNIFIED LOGIN (for both admin and user) ─────────────────────────────────
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    const userResult = await query(`
      SELECT id, email, password_hash, first_name, last_name, role, 
             is_active, is_frozen, dashboard_frozen, last_login_at, profile_image_url
      FROM users 
      WHERE email = $1
    `, [email.toLowerCase()]);

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const user = userResult.rows[0];

    if (!user.is_active) {
      return res.status(401).json({
        success: false,
        message: 'Account has been deactivated'
      });
    }

    if (user.is_frozen) {
      return res.status(403).json({
        success: false,
        message: 'Account has been frozen. Please contact support.',
        frozen: true
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const token = generateToken(user.id, user.role);

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await query(`
      INSERT INTO user_sessions (user_id, token_hash, ip_address, user_agent, expires_at)
      VALUES ($1, $2, $3, $4, $5)
    `, [user.id, tokenHash, req.ip, req.get('User-Agent'), expiresAt]);

    await query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]);

    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5)
    `, [user.id, 'USER_LOGIN', 'user', req.ip, req.get('User-Agent')]);

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          role: user.role,
          lastLoginAt: user.last_login_at,
          profileImageUrl: user.profile_image_url,
          dashboardFrozen: user.dashboard_frozen
        },
        token,
        tokens: {
          accessToken: token,
          refreshToken: token
        },
        expiresIn: '7d',
        redirectTo: user.role === 'admin' ? '/admin/dashboard' : '/user/dashboard'
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed. Please try again.'
    });
  }
});

// ── REGISTER (creates user role by default) ────────────────────────────────
router.post('/register', async (req, res) => {
  const { email, password, firstName, lastName, phone } = req.body;

  try {
    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({
        success: false,
        message: 'Email, password, first name, and last name are required'
      });
    }

    const existingUser = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists'
      });
    }

    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    const newUser = await query(`
      INSERT INTO users (email, password_hash, first_name, last_name, phone, role, is_active)
      VALUES ($1, $2, $3, $4, $5, 'user', TRUE)
      RETURNING id, email, first_name, last_name, role, created_at
    `, [email.toLowerCase(), passwordHash, firstName, lastName, phone]);

    const user = newUser.rows[0];
    const token = generateToken(user.id, user.role);

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await query(`
      INSERT INTO user_sessions (user_id, token_hash, device_info, ip_address, user_agent, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [user.id, tokenHash, JSON.stringify({ type: 'web' }), req.ip, req.get('User-Agent'), expiresAt]);

    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5)
    `, [user.id, 'USER_REGISTERED', 'user', req.ip, req.get('User-Agent')]);

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          role: user.role,
          createdAt: user.created_at
        },
        token,
        tokens: {
          accessToken: token,
          refreshToken: token
        },
        expiresIn: '7d',
        redirectTo: '/user/dashboard'
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed. Please try again.'
    });
  }
});

// ── GET CURRENT USER ────────────────────────────────────────────────────────
router.get('/me', authenticate, async (req, res) => {
  try {
    const userResult = await query(`
      SELECT id, email, first_name, last_name, role, is_frozen, dashboard_frozen, 
             last_login_at, profile_image_url, created_at
      FROM users 
      WHERE id = $1
    `, [req.user.id]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const user = userResult.rows[0];

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          role: user.role,
          isFrozen: user.is_frozen,
          dashboardFrozen: user.dashboard_frozen,
          lastLoginAt: user.last_login_at,
          profileImageUrl: user.profile_image_url,
          createdAt: user.created_at
        }
      }
    });

  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user data'
    });
  }
});

// ── LOGOUT ──────────────────────────────────────────────────────────────────
router.post('/logout', authenticate, async (req, res) => {
  try {
    const token = req.header('Authorization').replace('Bearer ', '');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    await query('DELETE FROM user_sessions WHERE user_id = $1 AND token_hash = $2', [
      req.user.id, tokenHash
    ]);

    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5)
    `, [req.user.id, 'USER_LOGOUT', 'user', req.ip, req.get('User-Agent')]);

    res.json({
      success: true,
      message: 'Logout successful'
    });

  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Logout failed'
    });
  }
});

// ── LOGOUT ALL DEVICES ──────────────────────────────────────────────────────
router.post('/logout-all', authenticate, async (req, res) => {
  try {
    await query('DELETE FROM user_sessions WHERE user_id = $1', [req.user.id]);

    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5)
    `, [req.user.id, 'USER_LOGOUT_ALL', 'user', req.ip, req.get('User-Agent')]);

    res.json({
      success: true,
      message: 'Logged out from all devices'
    });

  } catch (error) {
    console.error('Logout all error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to logout from all devices'
    });
  }
});

module.exports = router;
