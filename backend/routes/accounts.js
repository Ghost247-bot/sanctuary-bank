const express = require('express');
const { query } = require('../config/database');
const { authenticate, requireKYC } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/role-auth');
const { validate, schemas, validateUUID } = require('../middleware/validation');

const router = express.Router();

// Generate secure account number
const generateAccountNumber = () => {
  return 'BS' + Math.random().toString().substr(2, 8);
};

// Get all user accounts
router.get('/', authenticate, async (req, res) => {
  try {
    const accountsResult = await query(`
      SELECT a.id, a.account_number, a.nickname, a.balance, a.available_balance, a.status, a.is_primary,
             a.created_at, a.updated_at,
             at.name as account_type_name, at.code as account_type_code, at.description as account_type_description,
             at.interest_rate, at.minimum_balance, at.monthly_fee
      FROM accounts a
      JOIN account_types at ON a.account_type_id = at.id
      WHERE a.user_id = $1
      ORDER BY a.is_primary DESC, a.created_at ASC
    `, [req.user.id]);

    res.json({
      success: true,
      data: {
        accounts: accountsResult.rows.map(account => ({
          id: account.id,
          accountNumber: account.account_number,
          nickname: account.nickname,
          balance: parseFloat(account.balance),
          availableBalance: parseFloat(account.available_balance),
          status: account.status,
          isPrimary: account.is_primary,
          createdAt: account.created_at,
          updatedAt: account.updated_at,
          accountType: {
            name: account.account_type_name,
            code: account.account_type_code,
            description: account.account_type_description,
            interestRate: account.interest_rate ? parseFloat(account.interest_rate) : null,
            minimumBalance: parseFloat(account.minimum_balance),
            monthlyFee: parseFloat(account.monthly_fee)
          }
        }))
      }
    });

  } catch (error) {
    console.error('Get accounts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get accounts'
    });
  }
});

// Get specific account details
router.get('/:id', authenticate, validateUUID('id'), async (req, res) => {
  try {
    const accountResult = await query(`
      SELECT a.id, a.account_number, a.nickname, a.balance, a.available_balance, a.status, a.is_primary,
             a.created_at, a.updated_at,
             at.name as account_type_name, at.code as account_type_code, at.description as account_type_description,
             at.interest_rate, at.minimum_balance, at.monthly_fee
      FROM accounts a
      JOIN account_types at ON a.account_type_id = at.id
      WHERE a.id = $1 AND a.user_id = $2
    `, [req.params.id, req.user.id]);

    if (accountResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    const account = accountResult.rows[0];

    // Get recent transactions for this account
    const transactionsResult = await query(`
      SELECT t.id, t.amount, t.currency, t.type, t.description, t.status, t.created_at,
             fa.account_number as from_account_number,
             ta.account_number as to_account_number
      FROM transactions t
      LEFT JOIN accounts fa ON t.from_account_id = fa.id
      LEFT JOIN accounts ta ON t.to_account_id = ta.id
      WHERE (t.from_account_id = $1 OR t.to_account_id = $1)
      ORDER BY t.created_at DESC
      LIMIT 10
    `, [req.params.id]);

    res.json({
      success: true,
      data: {
        id: account.id,
        accountNumber: account.account_number,
        nickname: account.nickname,
        balance: parseFloat(account.balance),
        availableBalance: parseFloat(account.available_balance),
        status: account.status,
        isPrimary: account.is_primary,
        createdAt: account.created_at,
        updatedAt: account.updated_at,
        accountType: {
          name: account.account_type_name,
          code: account.account_type_code,
          description: account.account_type_description,
          interestRate: account.interest_rate ? parseFloat(account.interest_rate) : null,
          minimumBalance: parseFloat(account.minimum_balance),
          monthlyFee: parseFloat(account.monthly_fee)
        },
        recentTransactions: transactionsResult.rows.map(transaction => ({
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
    console.error('Get account error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get account'
    });
  }
});

// Create new account (ADMIN ONLY)
router.post('/', authenticate, requireAdmin, validate(schemas.createAccount), async (req, res) => {
  const { accountTypeId, nickname, initialDeposit } = req.body;

  try {
    // Check if account type exists and is active
    const accountTypeResult = await query(
      'SELECT * FROM account_types WHERE id = $1 AND is_active = true',
      [accountTypeId]
    );

    if (accountTypeResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid account type'
      });
    }

    const accountType = accountTypeResult.rows[0];

    // Check if initial deposit meets minimum balance requirement
    if (initialDeposit < parseFloat(accountType.minimum_balance)) {
      return res.status(400).json({
        success: false,
        message: `Initial deposit must be at least $${accountType.minimum_balance}`
      });
    }

    // Generate unique account number
    let accountNumber;
    let attempts = 0;
    do {
      accountNumber = generateAccountNumber();
      const existingAccount = await query('SELECT id FROM accounts WHERE account_number = $1', [accountNumber]);
      if (existingAccount.rows.length === 0) break;
      attempts++;
    } while (attempts < 10);

    if (attempts >= 10) {
      return res.status(500).json({
        success: false,
        message: 'Failed to generate unique account number'
      });
    }

    // Start transaction
    await query('BEGIN');

    try {
      // Create account
      const newAccountResult = await query(`
        INSERT INTO accounts (user_id, account_type_id, account_number, nickname, balance, available_balance)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, account_number, nickname, balance, available_balance, status, is_primary, created_at
      `, [
        req.user.id,
        accountTypeId,
        accountNumber,
        nickname || `${accountType.name} Account`,
        initialDeposit,
        initialDeposit
      ]);

      const newAccount = newAccountResult.rows[0];

      // Create initial deposit transaction if deposit > 0
      if (initialDeposit > 0) {
        const referenceNumber = 'DEP' + Date.now();
        await query(`
          INSERT INTO transactions (to_account_id, amount, type, description, status, reference_number, completed_at)
          VALUES ($1, $2, $3, $4, $5, $6, NOW())
        `, [
          newAccount.id,
          initialDeposit,
          'deposit',
          'Initial deposit',
          'completed',
          referenceNumber
        ]);
      }

      // Log account creation
      await query(`
        INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        req.user.id,
        'ACCOUNT_CREATED',
        'account',
        newAccount.id,
        JSON.stringify({ accountType: accountType.name, initialDeposit }),
        req.ip,
        req.get('User-Agent')
      ]);

      await query('COMMIT');

      // Send notification
      await query(`
        INSERT INTO notifications (user_id, title, message, type, priority)
        VALUES ($1, $2, $3, $4, $5)
      `, [
        req.user.id,
        'New Account Created',
        `Your ${accountType.name} account (${accountNumber}) has been created successfully.`,
        'account',
        'medium'
      ]);

      res.status(201).json({
        success: true,
        message: 'Account created successfully',
        data: {
          id: newAccount.id,
          accountNumber: newAccount.account_number,
          nickname: newAccount.nickname,
          balance: parseFloat(newAccount.balance),
          availableBalance: parseFloat(newAccount.available_balance),
          status: newAccount.status,
          isPrimary: newAccount.is_primary,
          createdAt: newAccount.created_at
        }
      });

    } catch (error) {
      await query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Create account error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create account'
    });
  }
});

// Update account nickname
router.put('/:id/nickname', authenticate, validateUUID('id'), async (req, res) => {
  const { nickname } = req.body;

  if (!nickname || nickname.trim().length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Nickname must be at least 2 characters long'
    });
  }

  try {
    const updateResult = await query(`
      UPDATE accounts 
      SET nickname = $1, updated_at = NOW()
      WHERE id = $2 AND user_id = $3
      RETURNING id, nickname, updated_at
    `, [nickname.trim(), req.params.id, req.user.id]);

    if (updateResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    res.json({
      success: true,
      message: 'Account nickname updated successfully',
      data: {
        id: updateResult.rows[0].id,
        nickname: updateResult.rows[0].nickname,
        updatedAt: updateResult.rows[0].updated_at
      }
    });

  } catch (error) {
    console.error('Update account nickname error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update account nickname'
    });
  }
});

// Set primary account
router.put('/:id/primary', authenticate, validateUUID('id'), async (req, res) => {
  try {
    // Check if account exists and belongs to user
    const accountResult = await query(
      'SELECT id FROM accounts WHERE id = $1 AND user_id = $2 AND status = $3',
      [req.params.id, req.user.id, 'active']
    );

    if (accountResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Account not found or not active'
      });
    }

    // Start transaction
    await query('BEGIN');

    try {
      // Remove primary status from all user's accounts
      await query('UPDATE accounts SET is_primary = false WHERE user_id = $1', [req.user.id]);

      // Set new primary account
      await query('UPDATE accounts SET is_primary = true WHERE id = $1', [req.params.id]);

      await query('COMMIT');

      res.json({
        success: true,
        message: 'Primary account updated successfully'
      });

    } catch (error) {
      await query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Set primary account error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to set primary account'
    });
  }
});

// Close account
router.put('/:id/close', authenticate, validateUUID('id'), async (req, res) => {
  try {
    // Check if account exists and belongs to user
    const accountResult = await query(
      'SELECT balance, is_primary FROM accounts WHERE id = $1 AND user_id = $2 AND status = $3',
      [req.params.id, req.user.id, 'active']
    );

    if (accountResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Account not found or not active'
      });
    }

    const account = accountResult.rows[0];

    // Check if account has balance
    if (parseFloat(account.balance) > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot close account with positive balance. Please withdraw all funds first.'
      });
    }

    // Check if it's primary account
    if (account.is_primary) {
      return res.status(400).json({
        success: false,
        message: 'Cannot close primary account. Please set another account as primary first.'
      });
    }

    // Check for pending transactions
    const pendingTransactionsResult = await query(`
      SELECT COUNT(*) as count 
      FROM transactions 
      WHERE (from_account_id = $1 OR to_account_id = $1) AND status = 'pending'
    `, [req.params.id]);

    if (parseInt(pendingTransactionsResult.rows[0].count) > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot close account with pending transactions'
      });
    }

    // Close account
    await query(
      'UPDATE accounts SET status = $1, updated_at = NOW() WHERE id = $2',
      ['closed', req.params.id]
    );

    // Log account closure
    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, resource_id, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [
      req.user.id,
      'ACCOUNT_CLOSED',
      'account',
      req.params.id,
      req.ip,
      req.get('User-Agent')
    ]);

    res.json({
      success: true,
      message: 'Account closed successfully'
    });

  } catch (error) {
    console.error('Close account error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to close account'
    });
  }
});

// Get available account types
router.get('/types/available', authenticate, async (req, res) => {
  try {
    const accountTypesResult = await query(`
      SELECT id, name, code, description, interest_rate, minimum_balance, monthly_fee
      FROM account_types
      WHERE is_active = true
      ORDER BY name ASC
    `);

    res.json({
      success: true,
      data: {
        accountTypes: accountTypesResult.rows.map(type => ({
          id: type.id,
          name: type.name,
          code: type.code,
          description: type.description,
          interestRate: type.interest_rate ? parseFloat(type.interest_rate) : null,
          minimumBalance: parseFloat(type.minimum_balance),
          monthlyFee: parseFloat(type.monthly_fee)
        }))
      }
    });

  } catch (error) {
    console.error('Get account types error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get account types'
    });
  }
});

module.exports = router;
