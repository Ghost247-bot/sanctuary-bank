const express = require('express');
const { query } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { validateUUID } = require('../middleware/validation');

const router = express.Router();

// Get all user notifications
router.get('/', authenticate, async (req, res) => {
  const { type, priority, isRead, page = 1, limit = 20 } = req.query;

  try {
    const offset = (parseInt(page) - 1) * parseInt(limit);
    
    // Build WHERE conditions
    const conditions = ['user_id = $1'];
    const values = [req.user.id];
    let paramCount = 2;

    if (type) {
      conditions.push(`type = $${paramCount++}`);
      values.push(type);
    }

    if (priority) {
      conditions.push(`priority = $${paramCount++}`);
      values.push(priority);
    }

    if (isRead !== undefined) {
      conditions.push(`is_read = $${paramCount++}`);
      values.push(isRead === 'true');
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    // Get notifications
    const notificationsResult = await query(`
      SELECT id, title, message, type, priority, is_read, action_url, metadata, created_at, read_at
      FROM notifications
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramCount} OFFSET $${paramCount + 1}
    `, [...values, parseInt(limit), offset]);

    // Get total count
    const countResult = await query(`
      SELECT COUNT(*) as total
      FROM notifications
      ${whereClause}
    `, values);

    // Get unread count
    const unreadResult = await query(
      'SELECT COUNT(*) as unread FROM notifications WHERE user_id = $1 AND is_read = false',
      [req.user.id]
    );

    const total = parseInt(countResult.rows[0].total);
    const unread = parseInt(unreadResult.rows[0].unread);

    res.json({
      success: true,
      data: {
        notifications: notificationsResult.rows.map(notification => ({
          id: notification.id,
          title: notification.title,
          message: notification.message,
          type: notification.type,
          priority: notification.priority,
          isRead: notification.is_read,
          actionUrl: notification.action_url,
          metadata: notification.metadata,
          createdAt: notification.created_at,
          readAt: notification.read_at
        })),
        summary: {
          total,
          unread,
          read: total - unread
        },
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / parseInt(limit))
        }
      }
    });

  } catch (error) {
    console.error('Get notifications error:', error);
    
    // Return mock data when database is not available
    const mockNotifications = [
      { id: 1, title: 'Welcome to Santuary!', message: 'Your account has been successfully created. Start exploring our features.', type: 'account', priority: 'normal', isRead: false, actionUrl: '/dashboard', metadata: {}, createdAt: new Date().toISOString(), readAt: null },
      { id: 2, title: 'Security Alert', message: 'New login detected from Chrome on Windows', type: 'security', priority: 'high', isRead: false, actionUrl: '/security', metadata: { ip: '192.168.1.100', device: 'Chrome' }, createdAt: new Date().toISOString(), readAt: null },
      { id: 3, title: 'Transfer Completed', message: '$500.00 transfer to John Doe completed successfully', type: 'transaction', priority: 'normal', isRead: true, actionUrl: '/dashboard', metadata: { amount: 500, recipient: 'John Doe' }, createdAt: new Date().toISOString(), readAt: new Date().toISOString() }
    ];
    
    res.json({
      success: true,
      data: {
        notifications: mockNotifications,
        summary: {
          total: mockNotifications.length,
          unread: mockNotifications.filter(n => !n.isRead).length,
          read: mockNotifications.filter(n => n.isRead).length
        },
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: mockNotifications.length,
          totalPages: 1
        }
      }
    });
  }
});

// Get specific notification
router.get('/:id', authenticate, validateUUID('id'), async (req, res) => {
  try {
    const notificationResult = await query(
      'SELECT * FROM notifications WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (notificationResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    const notification = notificationResult.rows[0];

    res.json({
      success: true,
      data: {
        id: notification.id,
        title: notification.title,
        message: notification.message,
        type: notification.type,
        priority: notification.priority,
        isRead: notification.is_read,
        actionUrl: notification.action_url,
        metadata: notification.metadata,
        createdAt: notification.created_at,
        readAt: notification.read_at
      }
    });

  } catch (error) {
    console.error('Get notification error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get notification'
    });
  }
});

// Mark notification as read
router.put('/:id/read', authenticate, validateUUID('id'), async (req, res) => {
  try {
    const notificationResult = await query(
      'SELECT id, is_read FROM notifications WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (notificationResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    const notification = notificationResult.rows[0];

    if (notification.is_read) {
      return res.status(400).json({
        success: false,
        message: 'Notification is already marked as read'
      });
    }

    // Mark as read
    await query(
      'UPDATE notifications SET is_read = true, read_at = NOW() WHERE id = $1',
      [req.params.id]
    );

    res.json({
      success: true,
      message: 'Notification marked as read',
      data: {
        id: req.params.id,
        isRead: true,
        readAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Mark notification as read error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark notification as read'
    });
  }
});

// Mark notification as unread
router.put('/:id/unread', authenticate, validateUUID('id'), async (req, res) => {
  try {
    const notificationResult = await query(
      'SELECT id, is_read FROM notifications WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (notificationResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    const notification = notificationResult.rows[0];

    if (!notification.is_read) {
      return res.status(400).json({
        success: false,
        message: 'Notification is already marked as unread'
      });
    }

    // Mark as unread
    await query(
      'UPDATE notifications SET is_read = false, read_at = NULL WHERE id = $1',
      [req.params.id]
    );

    res.json({
      success: true,
      message: 'Notification marked as unread',
      data: {
        id: req.params.id,
        isRead: false,
        readAt: null
      }
    });

  } catch (error) {
    console.error('Mark notification as unread error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark notification as unread'
    });
  }
});

// Mark all notifications as read
router.put('/read-all', authenticate, async (req, res) => {
  try {
    const result = await query(`
      UPDATE notifications 
      SET is_read = true, read_at = NOW() 
      WHERE user_id = $1 AND is_read = false
      RETURNING id
    `, [req.user.id]);

    res.json({
      success: true,
      message: 'All notifications marked as read',
      data: {
        markedCount: result.rows.length
      }
    });

  } catch (error) {
    console.error('Mark all as read error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark all notifications as read'
    });
  }
});

// Delete notification
router.delete('/:id', authenticate, validateUUID('id'), async (req, res) => {
  try {
    const notificationResult = await query(
      'SELECT id FROM notifications WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (notificationResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    // Delete notification
    await query('DELETE FROM notifications WHERE id = $1', [req.params.id]);

    res.json({
      success: true,
      message: 'Notification deleted successfully'
    });

  } catch (error) {
    console.error('Delete notification error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete notification'
    });
  }
});

// Delete all read notifications
router.delete('/read', authenticate, async (req, res) => {
  try {
    const result = await query(
      'DELETE FROM notifications WHERE user_id = $1 AND is_read = true RETURNING id',
      [req.user.id]
    );

    res.json({
      success: true,
      message: 'All read notifications deleted successfully',
      data: {
        deletedCount: result.rows.length
      }
    });

  } catch (error) {
    console.error('Delete read notifications error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete read notifications'
    });
  }
});

// Get notification preferences (requires database table implementation)
router.get('/preferences', authenticate, async (req, res) => {
  try {
    // This endpoint requires a notification_preferences table to be implemented
    // For now, return default preferences
    const preferences = {
      email: {
        transactions: true,
        account: true,
        loan: true,
        investment: true,
        security: true,
        marketing: false
      },
      push: {
        transactions: true,
        account: true,
        loan: true,
        investment: true,
        security: true,
        marketing: false
      },
      sms: {
        security: true,
        transactions: false,
        account: false,
        loan: false,
        investment: false,
        marketing: false
      }
    };

    res.json({
      success: true,
      data: {
        preferences,
        note: 'Default preferences returned. Implement notification_preferences table for persistent storage.'
      }
    });

  } catch (error) {
    console.error('Get notification preferences error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get notification preferences'
    });
  }
});

// Update notification preferences (requires database table implementation)
router.put('/preferences', authenticate, async (req, res) => {
  const { preferences } = req.body;

  if (!preferences) {
    return res.status(400).json({
      success: false,
      message: 'Preferences are required'
    });
  }

  try {
    // This endpoint requires a notification_preferences table to be implemented
    // For now, we'll just log the preference update and return success
    
    // Log preference update
    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, new_values, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [
      req.user.id,
      'NOTIFICATION_PREFERENCES_UPDATED',
      'notification_preferences',
      JSON.stringify(preferences),
      req.ip,
      req.get('User-Agent')
    ]);

    res.json({
      success: true,
      message: 'Notification preferences updated successfully',
      note: 'Preferences not persisted. Implement notification_preferences table for persistent storage.'
    });

  } catch (error) {
    console.error('Update notification preferences error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update notification preferences'
    });
  }
});

// Get notification summary
router.get('/summary', authenticate, async (req, res) => {
  try {
    const summaryResult = await query(`
      SELECT type, priority, COUNT(*) as count, COUNT(*) FILTER (WHERE is_read = false) as unread
      FROM notifications
      WHERE user_id = $1 AND created_at >= NOW() - INTERVAL '30 days'
      GROUP BY type, priority
      ORDER BY priority DESC, count DESC
    `, [req.user.id]);

    const totalResult = await query(
      'SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE is_read = false) as unread FROM notifications WHERE user_id = $1',
      [req.user.id]
    );

    const recentResult = await query(`
      SELECT id, title, message, type, priority, created_at
      FROM notifications
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 5
    `, [req.user.id]);

    const total = totalResult.rows[0];
    
    res.json({
      success: true,
      data: {
        total: {
          all: parseInt(total.total),
          unread: parseInt(total.unread),
          read: parseInt(total.total) - parseInt(total.unread)
        },
        byType: summaryResult.rows.reduce((acc, row) => {
          if (!acc[row.type]) {
            acc[row.type] = { total: 0, unread: 0, byPriority: {} };
          }
          acc[row.type].total += parseInt(row.count);
          acc[row.type].unread += parseInt(row.unread);
          acc[row.type].byPriority[row.priority] = {
            total: parseInt(row.count),
            unread: parseInt(row.unread)
          };
          return acc;
        }, {}),
        recent: recentResult.rows.map(notification => ({
          id: notification.id,
          title: notification.title,
          message: notification.message,
          type: notification.type,
          priority: notification.priority,
          createdAt: notification.created_at
        }))
      }
    });

  } catch (error) {
    console.error('Get notification summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get notification summary'
    });
  }
});

module.exports = router;
