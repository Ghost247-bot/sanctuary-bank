const express = require('express');
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const { query } = require('../config/database');
const { 
  authenticateUser, 
  requireVerification, 
  requireNoPasswordReset,
  logUserActivity 
} = require('../middleware/user-auth');

const router = express.Router();

// GET /api/user/me - Get current user information
router.get('/me', authenticateUser, async (req, res) => {
  try {
    // Get user profile information
    const profileResult = await query(`
      SELECT 
        up.*,
        us.two_factor_enabled,
        us.email_notifications,
        us.last_password_change,
        us.failed_login_attempts
      FROM user_profiles up
      LEFT JOIN user_security_settings us ON up.user_id = us.user_id
      WHERE up.user_id = $1
    `, [req.user.id]);

    const profile = profileResult.rows[0] || {};

    // Get user preferences
    const preferencesResult = await query(`
      SELECT key, value FROM user_preferences WHERE user_id = $1
    `, [req.user.id]);

    const preferences = {};
    preferencesResult.rows.forEach(pref => {
      preferences[pref.key] = pref.value;
    });

    // Get notification count
    const notificationCount = await query(`
      SELECT COUNT(*) as count FROM user_notifications 
      WHERE user_id = $1 AND is_read = FALSE
    `, [req.user.id]);

    // Get dashboard preferences
    const dashboardPrefsResult = await query(`
      SELECT * FROM user_dashboard_preferences WHERE user_id = $1
    `, [req.user.id]);

    res.json({
      success: true,
      data: {
        user: {
          id: req.user.id,
          email: req.user.email,
          first_name: req.user.first_name,
          last_name: req.user.last_name,
          phone: req.user.phone,
          account_status: req.user.account_status,
          is_verified: req.user.is_verified,
          kyc_status: req.user.kyc_status,
          last_login: req.user.last_login,
          force_password_reset: req.user.force_password_reset,
          avatar_url: req.user.avatar_url,
          role_name: req.user.role_name,
          created_at: req.user.created_at,
          updated_at: req.user.updated_at
        },
        profile: profile,
        preferences: preferences,
        dashboard_preferences: dashboardPrefsResult.rows[0] || {},
        unread_notifications: parseInt(notificationCount.rows[0].count)
      }
    });
  } catch (error) {
    console.error('Get user info error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user information'
    });
  }
});

// PATCH /api/user/profile - Update user profile
router.patch('/profile', [
  authenticateUser,
  requireVerification,
  body('first_name').optional().trim().isLength({ min: 2, max: 100 }).withMessage('First name must be between 2 and 100 characters'),
  body('last_name').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Last name must be between 2 and 100 characters'),
  body('phone').optional().isMobilePhone().withMessage('Invalid phone number'),
  body('bio').optional().trim().isLength({ max: 500 }).withMessage('Bio must be less than 500 characters'),
  body('address_line1').optional().trim().isLength({ max: 255 }).withMessage('Address line 1 must be less than 255 characters'),
  body('address_line2').optional().trim().isLength({ max: 255 }).withMessage('Address line 2 must be less than 255 characters'),
  body('city').optional().trim().isLength({ max: 100 }).withMessage('City must be less than 100 characters'),
  body('state').optional().trim().isLength({ max: 50 }).withMessage('State must be less than 50 characters'),
  body('zip_code').optional().isPostalCode().withMessage('Invalid zip code'),
  body('country').optional().trim().isLength({ max: 50 }).withMessage('Country must be less than 50 characters'),
  body('timezone').optional().trim().isLength({ max: 50 }).withMessage('Timezone must be less than 50 characters'),
  body('language').optional().trim().isLength({ max: 10 }).withMessage('Language must be less than 10 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const updates = req.body;
    
    // Update main user table fields
    const userUpdates = {};
    const profileUpdates = {};

    // Separate user table updates from profile updates
    if (updates.first_name) userUpdates.first_name = updates.first_name;
    if (updates.last_name) userUpdates.last_name = updates.last_name;
    if (updates.phone) userUpdates.phone = updates.phone;

    // Profile-specific fields
    const profileFields = ['bio', 'address_line1', 'address_line2', 'city', 'state', 'zip_code', 'country', 'timezone', 'language'];
    profileFields.forEach(field => {
      if (updates[field] !== undefined) {
        profileUpdates[field] = updates[field];
      }
    });

    // Update user table if needed
    if (Object.keys(userUpdates).length > 0) {
      const userFields = Object.keys(userUpdates).map((key, index) => `${key} = $${index + 2}`).join(', ');
      const userValues = Object.values(userUpdates);
      
      await query(`
        UPDATE users 
        SET ${userFields}, updated_at = CURRENT_TIMESTAMP 
        WHERE id = $1
      `, [req.user.id, ...userValues]);
    }

    // Update profile table
    if (Object.keys(profileUpdates).length > 0) {
      const profileFields = Object.keys(profileUpdates).map((key, index) => `${key} = $${index + 2}`).join(', ');
      const profileValues = Object.values(profileUpdates);
      
      await query(`
        INSERT INTO user_profiles (user_id, ${Object.keys(profileUpdates).join(', ')})
        VALUES ($1, ${Object.keys(profileUpdates).map((_, i) => `$${i + 2}`).join(', ')})
        ON CONFLICT (user_id) 
        DO UPDATE SET ${profileFields}, updated_at = CURRENT_TIMESTAMP
      `, [req.user.id, ...profileValues]);
    }

    // Log profile update
    await logUserActivity(
      req.user.id,
      'profile_update',
      'user_profile',
      req.user.id,
      { updates },
      req.ip,
      req.get('User-Agent')
    );

    res.json({
      success: true,
      message: 'Profile updated successfully'
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
});

// PATCH /api/user/change-password - Change password
router.patch('/change-password', [
  authenticateUser,
  body('current_password').notEmpty().withMessage('Current password is required'),
  body('new_password').isLength({ min: 8 }).withMessage('New password must be at least 8 characters'),
  body('confirm_password').custom((value, { req }) => {
    if (value !== req.body.new_password) {
      throw new Error('Password confirmation does not match');
    }
    return true;
  })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { current_password, new_password } = req.body;

    // Get current password hash
    const userResult = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(current_password, userResult.rows[0].password_hash);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Hash new password
    const newPasswordHash = await bcrypt.hash(new_password, 12);

    // Update password
    await query(`
      UPDATE users 
      SET password_hash = $1, updated_at = CURRENT_TIMESTAMP 
      WHERE id = $2
    `, [newPasswordHash, req.user.id]);

    // Update security settings
    await query(`
      UPDATE user_security_settings 
      SET last_password_change = CURRENT_TIMESTAMP, force_password_reset = FALSE, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $1
    `, [req.user.id]);

    // Log password change
    await logUserActivity(
      req.user.id,
      'password_change',
      'user_security',
      req.user.id,
      null,
      req.ip,
      req.get('User-Agent')
    );

    res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to change password'
    });
  }
});

// POST /api/user/logout - Logout user
router.post('/logout', authenticateUser, async (req, res) => {
  try {
    // Deactivate session
    await query(`
      UPDATE user_sessions 
      SET is_active = FALSE 
      WHERE user_id = $1 AND session_token = $2
    `, [req.user.id, req.token]);

    // Log logout
    await logUserActivity(
      req.user.id,
      'logout',
      'user_session',
      null,
      null,
      req.ip,
      req.get('User-Agent')
    );

    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to logout'
    });
  }
});

// GET /api/user/dashboard/summary - Get dashboard summary
router.get('/dashboard/summary', authenticateUser, async (req, res) => {
  try {
    // Get account summary
    const accountsResult = await query(`
      SELECT 
        COUNT(*) as total_accounts,
        COALESCE(SUM(balance), 0) as total_balance,
        COUNT(*) FILTER (WHERE is_primary = true) as primary_accounts
      FROM accounts 
      WHERE user_id = $1 AND status = 'active'
    `, [req.user.id]);

    // Get recent transactions
    const transactionsResult = await query(`
      SELECT 
        t.id,
        t.amount,
        t.type,
        t.description,
        t.category,
        t.created_at,
        a.account_number,
        at.name as account_type_name
      FROM transactions t
      LEFT JOIN accounts a ON t.from_account_id = a.id OR t.to_account_id = a.id
      LEFT JOIN account_types at ON a.account_type_id = at.id
      WHERE (a.user_id = $1 OR t.from_account_id IS NULL AND t.to_account_id IS NULL)
      ORDER BY t.created_at DESC
      LIMIT 5
    `, [req.user.id]);

    // Get recent activity
    const activityResult = await query(`
      SELECT action, metadata, created_at
      FROM user_activity_logs
      WHERE user_id = $1 AND created_at > CURRENT_DATE - INTERVAL '7 days'
      ORDER BY created_at DESC
      LIMIT 10
    `, [req.user.id]);

    // Get unread notifications
    const notificationsResult = await query(`
      SELECT id, type, title, message, action_url, priority, created_at
      FROM user_notifications
      WHERE user_id = $1 AND is_read = FALSE
      ORDER BY priority DESC, created_at DESC
      LIMIT 5
    `, [req.user.id]);

    res.json({
      success: true,
      data: {
        accounts: accountsResult.rows[0] || { total_accounts: 0, total_balance: 0, primary_accounts: 0 },
        recent_transactions: transactionsResult.rows,
        recent_activity: activityResult.rows,
        unread_notifications: notificationsResult.rows,
        user: {
          name: `${req.user.first_name} ${req.user.last_name}`,
          email: req.user.email,
          account_status: req.user.account_status,
          is_verified: req.user.is_verified,
          kyc_status: req.user.kyc_status,
          last_login: req.user.last_login
        }
      }
    });
  } catch (error) {
    console.error('Dashboard summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard summary'
    });
  }
});

// GET /api/user/notifications - Get user notifications
router.get('/notifications', authenticateUser, async (req, res) => {
  try {
    const { page = 1, limit = 20, unread_only = false } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE user_id = $1';
    const params = [req.user.id];

    if (unread_only === 'true') {
      whereClause += ' AND is_read = FALSE';
    }

    const notificationsQuery = `
      SELECT id, type, title, message, action_url, priority, is_read, created_at
      FROM user_notifications
      ${whereClause}
      ORDER BY priority DESC, created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const countQuery = `
      SELECT COUNT(*) as total
      FROM user_notifications
      ${whereClause}
    `;

    const [notificationsResult, countResult] = await Promise.all([
      query(notificationsQuery, [...params, limit, offset]),
      query(countQuery, params)
    ]);

    res.json({
      success: true,
      data: {
        notifications: notificationsResult.rows,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(countResult.rows[0].total),
          pages: Math.ceil(countResult.rows[0].total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch notifications'
    });
  }
});

// PATCH /api/user/notifications/:id/read - Mark notification as read
router.patch('/notifications/:id/read', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query(`
      UPDATE user_notifications 
      SET is_read = TRUE, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND user_id = $2
      RETURNING id
    `, [id, req.user.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    res.json({
      success: true,
      message: 'Notification marked as read'
    });
  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark notification as read'
    });
  }
});

// PATCH /api/user/notifications/read-all - Mark all notifications as read
router.patch('/notifications/read-all', authenticateUser, async (req, res) => {
  try {
    await query(`
      UPDATE user_notifications 
      SET is_read = TRUE, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $1 AND is_read = FALSE
    `, [req.user.id]);

    res.json({
      success: true,
      message: 'All notifications marked as read'
    });
  } catch (error) {
    console.error('Mark all notifications read error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark all notifications as read'
    });
  }
});

// GET /api/user/activity - Get user activity logs
router.get('/activity', authenticateUser, async (req, res) => {
  try {
    const { page = 1, limit = 20, action } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE user_id = $1';
    const params = [req.user.id];

    if (action) {
      whereClause += ' AND action = $2';
      params.push(action);
    }

    const activityQuery = `
      SELECT action, entity_type, metadata, ip_address, created_at
      FROM user_activity_logs
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const countQuery = `
      SELECT COUNT(*) as total
      FROM user_activity_logs
      ${whereClause}
    `;

    const [activityResult, countResult] = await Promise.all([
      query(activityQuery, [...params, limit, offset]),
      query(countQuery, params)
    ]);

    res.json({
      success: true,
      data: {
        activity: activityResult.rows,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(countResult.rows[0].total),
          pages: Math.ceil(countResult.rows[0].total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get activity error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch activity logs'
    });
  }
});

// GET /api/user/preferences - Get user preferences
router.get('/preferences', authenticateUser, async (req, res) => {
  try {
    const result = await query(`
      SELECT key, value FROM user_preferences WHERE user_id = $1
    `, [req.user.id]);

    const preferences = {};
    result.rows.forEach(pref => {
      preferences[pref.key] = pref.value;
    });

    res.json({
      success: true,
      data: preferences
    });
  } catch (error) {
    console.error('Get preferences error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch preferences'
    });
  }
});

// PATCH /api/user/preferences - Update user preferences
router.patch('/preferences', [
  authenticateUser,
  body('preferences').isObject().withMessage('Preferences must be an object')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { preferences } = req.body;
    const allowedKeys = ['theme', 'language', 'timezone', 'email_notifications', 'sms_notifications', 'login_alerts'];

    // Update each preference
    for (const [key, value] of Object.entries(preferences)) {
      if (allowedKeys.includes(key)) {
        await query(`
          INSERT INTO user_preferences (user_id, key, value)
          VALUES ($1, $2, $3)
          ON CONFLICT (user_id, key)
          DO UPDATE SET value = $3, updated_at = CURRENT_TIMESTAMP
        `, [req.user.id, key, value]);
      }
    }

    // Log preferences update
    await logUserActivity(
      req.user.id,
      'preferences_update',
      'user_preferences',
      null,
      { preferences },
      req.ip,
      req.get('User-Agent')
    );

    res.json({
      success: true,
      message: 'Preferences updated successfully'
    });
  } catch (error) {
    console.error('Update preferences error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update preferences'
    });
  }
});

// POST /api/user/support - Submit support request
router.post('/support', [
  authenticateUser,
  body('subject').trim().notEmpty().withMessage('Subject is required'),
  body('message').trim().isLength({ min: 10 }).withMessage('Message must be at least 10 characters'),
  body('priority').optional().isIn(['low', 'normal', 'high', 'urgent']).withMessage('Invalid priority')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { subject, message, priority = 'normal' } = req.body;

    // Create support message
    const result = await query(`
      INSERT INTO contact_messages (name, email, subject, message, status)
      VALUES ($1, $2, $3, $4, 'new')
      RETURNING id, created_at
    `, [
      `${req.user.first_name} ${req.user.last_name}`,
      req.user.email,
      `[${priority.toUpperCase()}] ${subject}`,
      message
    ]);

    // Create notification for user
    await query(`
      INSERT INTO user_notifications (user_id, type, title, message, priority)
      VALUES ($1, 'support', 'Support Request Submitted', 'Your support request has been submitted successfully. We will respond within 24 hours.', $2)
    `, [req.user.id, priority]);

    // Log support request
    await logUserActivity(
      req.user.id,
      'support_request',
      'contact_message',
      result.rows[0].id,
      { subject, priority },
      req.ip,
      req.get('User-Agent')
    );

    res.status(201).json({
      success: true,
      message: 'Support request submitted successfully',
      data: {
        id: result.rows[0].id,
        created_at: result.rows[0].created_at
      }
    });
  } catch (error) {
    console.error('Submit support request error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit support request'
    });
  }
});

module.exports = router;
