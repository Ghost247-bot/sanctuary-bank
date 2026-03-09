const express = require('express');
const bcrypt = require('bcryptjs');
const { query } = require('../config/database');
const { authenticate, requireEmailVerification } = require('../middleware/auth');
const { validate, schemas, validateUUID } = require('../middleware/validation');

const router = express.Router();

// Get user profile
router.get('/profile', authenticate, async (req, res) => {
  try {
    const userResult = await query(`
      SELECT id, email, first_name, last_name, phone, date_of_birth, 
             address_line1, address_line2, city, state, zip_code, country,
             is_verified, kyc_status, risk_score, created_at, updated_at
      FROM users WHERE id = $1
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
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        phone: user.phone,
        dateOfBirth: user.date_of_birth,
        address: user.address_line1 ? {
          line1: user.address_line1,
          line2: user.address_line2,
          city: user.city,
          state: user.state,
          zipCode: user.zip_code,
          country: user.country
        } : null,
        isVerified: user.is_verified,
        kycStatus: user.kyc_status,
        riskScore: user.risk_score,
        createdAt: user.created_at,
        updatedAt: user.updated_at
      }
    });

  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get profile'
    });
  }
});

// Update user profile
router.put('/profile', authenticate, validate(schemas.updateProfile), async (req, res) => {
  const { firstName, lastName, phone, address } = req.body;

  try {
    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (firstName !== undefined) {
      updates.push(`first_name = $${paramCount++}`);
      values.push(firstName);
    }
    if (lastName !== undefined) {
      updates.push(`last_name = $${paramCount++}`);
      values.push(lastName);
    }
    if (phone !== undefined) {
      updates.push(`phone = $${paramCount++}`);
      values.push(phone);
    }
    if (address !== undefined) {
      updates.push(`address_line1 = $${paramCount++}`);
      updates.push(`address_line2 = $${paramCount++}`);
      updates.push(`city = $${paramCount++}`);
      updates.push(`state = $${paramCount++}`);
      updates.push(`zip_code = $${paramCount++}`);
      updates.push(`country = $${paramCount++}`);
      values.push(address.line1, address.line2, address.city, address.state, address.zipCode, address.country);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    values.push(req.user.id);

    const updateQuery = `
      UPDATE users 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, first_name, last_name, phone, address_line1, address_line2, city, state, zip_code, country, updated_at
    `;

    const result = await query(updateQuery, values);
    const updatedUser = result.rows[0];

    // Log profile update
    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, old_values, new_values, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      req.user.id,
      'PROFILE_UPDATED',
      'user',
      JSON.stringify({ firstName: req.user.first_name, lastName: req.user.last_name }),
      JSON.stringify({ firstName, lastName, phone, address }),
      req.ip,
      req.get('User-Agent')
    ]);

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        id: updatedUser.id,
        firstName: updatedUser.first_name,
        lastName: updatedUser.last_name,
        phone: updatedUser.phone,
        address: updatedUser.address_line1 ? {
          line1: updatedUser.address_line1,
          line2: updatedUser.address_line2,
          city: updatedUser.city,
          state: updatedUser.state,
          zipCode: updatedUser.zip_code,
          country: updatedUser.country
        } : null,
        updatedAt: updatedUser.updated_at
      }
    });

  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
});

// Change password
router.put('/password', authenticate, validate(schemas.changePassword), async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  try {
    // Get current password hash
    const userResult = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, userResult.rows[0].password_hash);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Hash new password
    const saltRounds = 12;
    const newPasswordHash = await bcrypt.hash(newPassword, saltRounds);

    // Update password
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [newPasswordHash, req.user.id]);

    // Logout from all devices (security measure)
    await query('DELETE FROM user_sessions WHERE user_id = $1', [req.user.id]);

    // Send notification
    await query(`
      INSERT INTO notifications (user_id, title, message, type, priority)
      VALUES ($1, $2, $3, $4, $5)
    `, [
      req.user.id,
      'Password Changed',
      'Your password has been changed successfully. You have been logged out from all devices for security.',
      'security',
      'high'
    ]);

    // Log password change
    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5)
    `, [req.user.id, 'PASSWORD_CHANGED', 'user', req.ip, req.get('User-Agent')]);

    res.json({
      success: true,
      message: 'Password changed successfully. Please login again.'
    });

  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to change password'
    });
  }
});

// Get user's accounts summary
router.get('/accounts-summary', authenticate, async (req, res) => {
  try {
    const accountsResult = await query(`
      SELECT a.id, a.account_number, a.nickname, a.balance, a.available_balance, a.status, a.is_primary,
             at.name as account_type_name, at.code as account_type_code
      FROM accounts a
      JOIN account_types at ON a.account_type_id = at.id
      WHERE a.user_id = $1 AND a.status = 'active'
      ORDER BY a.is_primary DESC, a.created_at ASC
    `, [req.user.id]);

    const totalBalance = accountsResult.rows.reduce((sum, account) => sum + parseFloat(account.balance), 0);

    res.json({
      success: true,
      data: {
        totalBalance,
        totalAccounts: accountsResult.rows.length,
        accounts: accountsResult.rows.map(account => ({
          id: account.id,
          accountNumber: account.account_number,
          nickname: account.nickname,
          balance: parseFloat(account.balance),
          availableBalance: parseFloat(account.available_balance),
          status: account.status,
          isPrimary: account.is_primary,
          accountType: {
            name: account.account_type_name,
            code: account.account_type_code
          }
        }))
      }
    });

  } catch (error) {
    console.error('Get accounts summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get accounts summary'
    });
  }
});

// Get user's recent transactions
router.get('/recent-transactions', authenticate, async (req, res) => {
  const { limit = 10 } = req.query;

  try {
    const transactionsResult = await query(`
      SELECT t.id, t.amount, t.currency, t.type, t.description, t.status, t.created_at,
             fa.account_number as from_account_number,
             ta.account_number as to_account_number
      FROM transactions t
      LEFT JOIN accounts fa ON t.from_account_id = fa.id
      LEFT JOIN accounts ta ON t.to_account_id = ta.id
      WHERE (t.from_account_id IN (SELECT id FROM accounts WHERE user_id = $1) 
             OR t.to_account_id IN (SELECT id FROM accounts WHERE user_id = $1))
      ORDER BY t.created_at DESC
      LIMIT $2
    `, [req.user.id, parseInt(limit)]);

    res.json({
      success: true,
      data: {
        transactions: transactionsResult.rows.map(transaction => ({
          id: transaction.id,
          amount: parseFloat(transaction.amount),
          currency: transaction.currency,
          type: transaction.type,
          description: transaction.description,
          status: transaction.status,
          createdAt: transaction.created_at,
          fromAccountNumber: transaction.from_account_number,
          toAccountNumber: transaction.to_account_number
        }))
      }
    });

  } catch (error) {
    console.error('Get recent transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get recent transactions'
    });
  }
});

// Delete user account (soft delete)
router.delete('/account', authenticate, requireEmailVerification, async (req, res) => {
  try {
    // Check if user has any active loans or pending transactions
    const loansResult = await query('SELECT COUNT(*) as count FROM loans WHERE user_id = $1 AND status IN ($2, $3)', 
      [req.user.id, 'approved', 'active']);
    
    const pendingTransactionsResult = await query(`
      SELECT COUNT(*) as count 
      FROM transactions 
      WHERE (from_account_id IN (SELECT id FROM accounts WHERE user_id = $1) OR to_account_id IN (SELECT id FROM accounts WHERE user_id = $1))
      AND status = 'pending'
    `, [req.user.id]);

    if (parseInt(loansResult.rows[0].count) > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete account with active loans'
      });
    }

    if (parseInt(pendingTransactionsResult.rows[0].count) > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete account with pending transactions'
      });
    }

    // Deactivate user (soft delete)
    await query('UPDATE users SET is_active = false WHERE id = $1', [req.user.id]);

    // Close all accounts
    await query('UPDATE accounts SET status = $1 WHERE user_id = $2', ['closed', req.user.id]);

    // Cancel all cards
    await query('UPDATE cards SET status = $1 WHERE account_id IN (SELECT id FROM accounts WHERE user_id = $2)', 
      ['cancelled', req.user.id]);

    // Remove all sessions
    await query('DELETE FROM user_sessions WHERE user_id = $1', [req.user.id]);

    // Log account deletion
    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5)
    `, [req.user.id, 'ACCOUNT_DELETED', 'user', req.ip, req.get('User-Agent')]);

    res.json({
      success: true,
      message: 'Account deleted successfully'
    });

  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete account'
    });
  }
});

module.exports = router;
