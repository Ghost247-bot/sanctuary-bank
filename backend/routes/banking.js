const express = require('express');
const { body, validationResult } = require('express-validator');
const { query, pool } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/role-auth');

const router = express.Router();

// Apply authentication to all banking routes
router.use(authenticate);

// Normalize a DB account row to the camelCase shape the frontend expects
const normalizeAccount = (row) => ({
  id: row.id,
  accountNumber: row.account_number,
  routingNumber: row.routing_number,
  nickname: row.nickname,
  balance: parseFloat(row.balance) || 0,
  availableBalance: parseFloat(row.available_balance) || 0,
  status: row.status,
  isPrimary: row.is_primary,
  is_primary: row.is_primary,
  accountType: {
    id: row.account_type_id,
    name: row.account_type_name,
    code: row.account_type_code,
    interestRate: row.interest_rate
  },
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

// GET /api/banking/accounts - Get user accounts
router.get('/accounts', async (req, res) => {
  try {
    const accountsResult = await query(`
      SELECT 
        a.*,
        at.name as account_type_name,
        at.code as account_type_code,
        at.interest_rate
      FROM accounts a
      LEFT JOIN account_types at ON a.account_type_id = at.id
      WHERE a.user_id = $1
      ORDER BY a.is_primary DESC, a.created_at ASC
    `, [req.user.id]);

    res.json({
      success: true,
      data: {
        accounts: accountsResult.rows.map(normalizeAccount)
      }
    });
  } catch (error) {
    console.error('Get accounts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch accounts'
    });
  }
});

// POST /api/banking/accounts - Create new account (ADMIN ONLY)
router.post('/accounts', requireAdmin, [
  body('account_type_id').notEmpty().withMessage('Account type is required'),
  body('nickname').optional().trim().isLength({ max: 100 }).withMessage('Nickname must be less than 100 characters'),
  body('initialDeposit').optional().isFloat({ min: 0 }).withMessage('Initial deposit must be a non-negative number')
], async (req, res) => {
  console.log('POST /accounts start', {
    user: req.user ? { id: req.user.id, email: req.user.email } : null,
    headers: { authorization: req.headers.authorization },
    body: req.body
  });
  const client = await pool.connect();
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { account_type_id, nickname, initialDeposit = 0 } = req.body;
    const depositAmount = parseFloat(initialDeposit) || 0;

    // Validate account type exists
    const typeCheck = await query(
      'SELECT id, name, code, minimum_balance FROM account_types WHERE id = $1 AND is_active = true',
      [account_type_id]
    );
    if (typeCheck.rows.length === 0) {
      return res.status(400).json({ success: false, message: 'Invalid account type' });
    }
    const accountType = typeCheck.rows[0];
    if (depositAmount < parseFloat(accountType.minimum_balance || 0)) {
      return res.status(400).json({
        success: false,
        message: `Initial deposit must be at least $${accountType.minimum_balance || 0}`
      });
    }

    // Generate unique account number
    let accountNumber;
    let unique = false;
    while (!unique) {
      accountNumber = 'ACC' + Date.now().toString().slice(-8) + Math.floor(Math.random() * 100).toString().padStart(2, '0');
      const exists = await query('SELECT id FROM accounts WHERE account_number = $1', [accountNumber]);
      unique = exists.rows.length === 0;
    }

    await client.query('BEGIN');

    // Check if this is the user's first account
    const existingAccounts = await client.query(
      'SELECT id FROM accounts WHERE user_id = $1',
      [req.user.id]
    );
    const isFirstAccount = existingAccounts.rows.length === 0;

    // Insert account with balance = initialDeposit, set primary if first account
    const insertResult = await client.query(`
      INSERT INTO accounts (
        user_id, account_type_id, account_number, nickname,
        balance, available_balance, status, is_primary,
        created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $5, 'active', $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
    `, [req.user.id, account_type_id, accountNumber, nickname || null, depositAmount, isFirstAccount]);

    const newAccount = insertResult.rows[0];

    // If setting as primary (first account), ensure no other accounts are primary
    if (isFirstAccount) {
      await client.query(
        'UPDATE accounts SET is_primary = false WHERE user_id = $1 AND id != $2',
        [req.user.id, newAccount.id]
      );
    }

    // Create initial deposit transaction if deposit > 0
    if (depositAmount > 0) {
      const refNumber = 'DEP' + Date.now().toString().slice(-10);
      await client.query(`
        INSERT INTO transactions (
          to_account_id, amount, currency, type, description,
          status, reference_number, created_at, completed_at
        )
        VALUES ($1, $2, 'USD', 'deposit', 'Initial deposit', 'completed', $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `, [newAccount.id, depositAmount, refNumber]);
    }

    await client.query('COMMIT');

    // Fetch the full account with type info for response
    const fullAccount = await query(`
      SELECT a.*, at.name as account_type_name, at.code as account_type_code, at.interest_rate
      FROM accounts a
      LEFT JOIN account_types at ON a.account_type_id = at.id
      WHERE a.id = $1
    `, [newAccount.id]);

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: {
        account: normalizeAccount(fullAccount.rows[0])
      }
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Create account error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create account'
    });
  } finally {
    client.release();
  }
});

// GET /api/banking/transactions - Get user transactions
router.get('/transactions', async (req, res) => {
  try {
    const { limit = 20, offset = 0, account_id } = req.query;
    
    // Filter transactions where user owns either the from or to account
    let whereClause = 'WHERE (fa.user_id = $1 OR ta.user_id = $1)';
    const params = [req.user.id];
    
    if (account_id) {
      whereClause += ' AND (t.from_account_id = $2 OR t.to_account_id = $2)';
      params.push(account_id);
    }

    const transactionsResult = await query(`
      SELECT 
        t.*,
        fa.account_number as from_account_number,
        ta.account_number as to_account_number,
        fat.name as from_account_type,
        tat.name as to_account_type
      FROM transactions t
      LEFT JOIN accounts fa ON t.from_account_id = fa.id
      LEFT JOIN accounts ta ON t.to_account_id = ta.id
      LEFT JOIN account_types fat ON fa.account_type_id = fat.id
      LEFT JOIN account_types tat ON ta.account_type_id = tat.id
      ${whereClause}
      ORDER BY t.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `, [...params, limit, offset]);

    const countResult = await query(`
      SELECT COUNT(*) as total
      FROM transactions t
      LEFT JOIN accounts fa ON t.from_account_id = fa.id
      LEFT JOIN accounts ta ON t.to_account_id = ta.id
      ${whereClause}
    `, params);

    res.json({
      success: true,
      data: {
        transactions: transactionsResult.rows,
        pagination: {
          total: parseInt(countResult.rows[0].total),
          limit: parseInt(limit),
          offset: parseInt(offset)
        }
      }
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch transactions'
    });
  }
});

// POST /api/banking/transactions - Create transaction
router.post('/transactions', [
  body('type').isIn(['deposit', 'withdrawal', 'transfer', 'payment']).withMessage('Invalid transaction type'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters')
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

    const { type, amount, description, from_account_id, to_account_id } = req.body;
    
    // Generate reference number
    const referenceNumber = 'TRX' + Date.now().toString().slice(-10);

    const result = await query(`
      INSERT INTO transactions (type, amount, description, from_account_id, to_account_id, reference_number, status, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, 'completed', CURRENT_TIMESTAMP)
      RETURNING *
    `, [type, amount, description || null, from_account_id || null, to_account_id || null, referenceNumber]);

    res.status(201).json({
      success: true,
      message: 'Transaction created successfully',
      data: {
        transaction: result.rows[0]
      }
    });
  } catch (error) {
    console.error('Create transaction error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create transaction'
    });
  }
});

// GET /api/banking/cards - Get user cards
router.get('/cards', async (req, res) => {
  try {
    const cardsResult = await query(`
      SELECT 
        c.*,
        a.account_number,
        a.nickname as account_nickname,
        at.name as account_type_name
      FROM cards c
      LEFT JOIN accounts a ON c.account_id = a.id
      LEFT JOIN account_types at ON a.account_type_id = at.id
      WHERE a.user_id = $1
      ORDER BY c.created_at DESC
    `, [req.user.id]);

    res.json({
      success: true,
      data: {
        cards: cardsResult.rows
      }
    });
  } catch (error) {
    console.error('Get cards error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch cards'
    });
  }
});

// POST /api/banking/transfer - Transfer funds
router.post('/transfer', [
  body('from_account_id').notEmpty().withMessage('From account is required'),
  body('to_account_id').notEmpty().withMessage('To account is required'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters')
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

    const { from_account_id, to_account_id, amount, description } = req.body;

    // Verify user owns the from account
    const fromAccountResult = await query('SELECT * FROM accounts WHERE id = $1 AND user_id = $2', [from_account_id, req.user.id]);
    if (fromAccountResult.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'You do not own this account'
      });
    }

    // Check sufficient balance
    if (fromAccountResult.rows[0].balance < amount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient balance'
      });
    }

    // Generate reference number
    const referenceNumber = 'TRF' + Date.now().toString().slice(-10);

    // Start transaction
    await query('BEGIN');

    try {
      // Create transaction record
      await query(`
        INSERT INTO transactions (type, amount, description, from_account_id, to_account_id, reference_number, status, created_at)
        VALUES ('transfer', $1, $2, $3, $4, $5, 'completed', CURRENT_TIMESTAMP)
      `, [amount, description || 'Transfer', from_account_id, to_account_id, referenceNumber]);

      // Update from account balance
      await query(`
        UPDATE accounts 
        SET balance = balance - $1, available_balance = available_balance - $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [amount, from_account_id]);

      // Update to account balance
      await query(`
        UPDATE accounts 
        SET balance = balance + $1, available_balance = available_balance + $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [amount, to_account_id]);

      await query('COMMIT');

      res.status(201).json({
        success: true,
        message: 'Transfer completed successfully',
        data: {
          reference_number: referenceNumber,
          amount: amount,
          from_account_id: from_account_id,
          to_account_id: to_account_id
        }
      });
    } catch (error) {
      await query('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('Transfer error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to complete transfer'
    });
  }
});

// GET /api/banking/bills - Get user bills
router.get('/bills', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        error: 'AUTH_REQUIRED'
      });
    }

    const billsResult = await query(`
      SELECT 
        b.id,
        b.payee_name,
        b.amount,
        b.due_date,
        b.frequency,
        b.category,
        b.status,
        b.auto_pay,
        b.description,
        b.created_at,
        b.updated_at
      FROM bills b
      WHERE b.user_id = $1
      ORDER BY b.due_date ASC
    `, [req.user.id]);

    res.json({
      success: true,
      data: {
        bills: billsResult.rows.map((b) => ({
          id: b.id,
          payeeName: b.payee_name,
          amount: parseFloat(b.amount),
          dueDate: b.due_date,
          frequency: b.frequency,
          category: b.category,
          status: b.status,
          autoPay: b.auto_pay,
          description: b.description,
          createdAt: b.created_at,
          updatedAt: b.updated_at,
          isOverdue: b.status === 'pending' && new Date(b.due_date) < new Date(),
        }))
      }
    });
  } catch (error) {
    console.error('Get bills error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch bills'
    });
  }
});

// GET /api/banking/loans - Get user loans
router.get('/loans', async (req, res) => {
  try {
    const loansResult = await query(`
      SELECT *
      FROM loans
      WHERE user_id = $1
      ORDER BY created_at DESC
    `, [req.user.id]);

    res.json({
      success: true,
      data: {
        loans: loansResult.rows
      }
    });
  } catch (error) {
    console.error('Get loans error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch loans'
    });
  }
});

// GET /api/banking/notifications - Get user notifications
router.get('/notifications', async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required', error: 'AUTH_REQUIRED' });
  }
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const offset = (page - 1) * limit;
    const unreadOnly = req.query.unread_only === 'true';

    const params = [req.user.id];
    let whereClause = 'WHERE user_id = $1';
    if (unreadOnly) whereClause += ' AND is_read = FALSE';

    const [notificationsResult, countResult] = await Promise.all([
      query(
        `SELECT id, type, title, message, action_url, priority, is_read, created_at
         FROM notifications ${whereClause}
         ORDER BY created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ).catch(() => ({ rows: [] })),
      query(`SELECT COUNT(*) as total FROM notifications ${whereClause}`, params).catch(() => ({ rows: [{ total: 0 }] })),
    ]);

    const total = parseInt(countResult.rows[0].total);
    res.json({
      success: true,
      data: {
        notifications: notificationsResult.rows.map(n => ({
          id:        n.id,
          type:      n.type,
          title:     n.title,
          message:   n.message,
          actionUrl: n.action_url,
          priority:  n.priority,
          isRead:    n.is_read,
          createdAt: n.created_at,
        })),
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch notifications' });
  }
});

module.exports = router;
