const express = require('express');
const { body, query: queryValidator, validationResult } = require('express-validator');
const { query, pool } = require('../config/database');
const { authenticateUser } = require('../middleware/user-auth');
const bcrypt = require('bcryptjs');

const router = express.Router();

// Apply authentication to all routes
router.use(authenticateUser);

// ═══════════════════════════════════════════════════════════════════════════════
// TRANSACTIONS ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

// GET /api/user/dashboard/transactions - Get user transactions with filters
router.get('/transactions', [
  queryValidator('account_id').optional().isUUID(),
  queryValidator('type').optional().isIn(['deposit', 'withdrawal', 'transfer', 'payment', 'fee', 'refund', 'adjustment']),
  queryValidator('status').optional().isIn(['pending', 'completed', 'failed', 'cancelled']),
  queryValidator('start_date').optional().isISO8601(),
  queryValidator('end_date').optional().isISO8601(),
  queryValidator('search').optional().trim(),
  queryValidator('sort_by').optional().isIn(['created_at', 'amount', 'type']),
  queryValidator('sort_order').optional().isIn(['asc', 'desc']),
  queryValidator('page').optional().isInt({ min: 1 }),
  queryValidator('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const {
      account_id,
      type,
      status,
      start_date,
      end_date,
      search,
      sort_by = 'created_at',
      sort_order = 'desc',
      page = 1,
      limit = 20
    } = req.query;

    const offset = (page - 1) * limit;
    const params = [req.user.id];
    let paramIndex = 2;

    // Build WHERE clause - get transactions where user owns from or to account
    let whereClause = `
      WHERE (fa.user_id = $1 OR ta.user_id = $1)
    `;

    if (account_id) {
      whereClause += ` AND (t.from_account_id = $${paramIndex} OR t.to_account_id = $${paramIndex})`;
      params.push(account_id);
      paramIndex++;
    }

    if (type) {
      whereClause += ` AND t.type = $${paramIndex}`;
      params.push(type);
      paramIndex++;
    }

    if (status) {
      whereClause += ` AND t.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    if (start_date) {
      whereClause += ` AND t.created_at >= $${paramIndex}`;
      params.push(start_date);
      paramIndex++;
    }

    if (end_date) {
      whereClause += ` AND t.created_at <= $${paramIndex}`;
      params.push(end_date);
      paramIndex++;
    }

    if (search) {
      whereClause += ` AND (t.description ILIKE $${paramIndex} OR t.reference_number ILIKE $${paramIndex} OR t.category ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    // Get transactions
    const transactionsResult = await query(`
      SELECT 
        t.id,
        t.from_account_id,
        t.to_account_id,
        t.amount,
        t.currency,
        t.type,
        t.description,
        t.category,
        t.status,
        t.reference_number,
        t.created_at,
        t.completed_at,
        fa.account_number as from_account_number,
        fa.nickname as from_account_name,
        ta.account_number as to_account_number,
        ta.nickname as to_account_name,
        CASE 
          WHEN t.from_account_id IS NOT NULL AND fa.user_id = $1 THEN -t.amount
          WHEN t.to_account_id IS NOT NULL AND ta.user_id = $1 THEN t.amount
          ELSE t.amount
        END as signed_amount
      FROM transactions t
      LEFT JOIN accounts fa ON t.from_account_id = fa.id
      LEFT JOIN accounts ta ON t.to_account_id = ta.id
      ${whereClause}
      ORDER BY t.${sort_by} ${sort_order.toUpperCase()}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `, [...params, parseInt(limit), parseInt(offset)]);

    // Get total count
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
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(countResult.rows[0].total),
          pages: Math.ceil(countResult.rows[0].total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch transactions' });
  }
});

// GET /api/user/dashboard/transactions/:id - Get single transaction
router.get('/transactions/:id', async (req, res) => {
  try {
    const result = await query(`
      SELECT 
        t.*,
        fa.account_number as from_account_number,
        fa.nickname as from_account_name,
        ta.account_number as to_account_number,
        ta.nickname as to_account_name
      FROM transactions t
      LEFT JOIN accounts fa ON t.from_account_id = fa.id
      LEFT JOIN accounts ta ON t.to_account_id = ta.id
      WHERE t.id = $1 AND (fa.user_id = $2 OR ta.user_id = $2)
    `, [req.params.id, req.user.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    res.json({ success: true, data: { transaction: result.rows[0] } });
  } catch (error) {
    console.error('Get transaction error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch transaction' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// SPENDING ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

// GET /api/user/dashboard/spending/summary - Get spending summary
router.get('/spending/summary', [
  queryValidator('period').optional().isIn(['week', 'month', 'quarter', 'year']),
  queryValidator('account_id').optional().isUUID()
], async (req, res) => {
  try {
    const { period = 'month', account_id } = req.query;
    
    // Calculate date range
    const now = new Date();
    let startDate;
    switch (period) {
      case 'week':
        startDate = new Date(now.setDate(now.getDate() - 7));
        break;
      case 'quarter':
        startDate = new Date(now.setMonth(now.getMonth() - 3));
        break;
      case 'year':
        startDate = new Date(now.setFullYear(now.getFullYear() - 1));
        break;
      default: // month
        startDate = new Date(now.setMonth(now.getMonth() - 1));
    }

    let accountFilter = '';
    const params = [req.user.id, startDate.toISOString()];
    
    if (account_id) {
      accountFilter = ' AND t.from_account_id = $3';
      params.push(account_id);
    }

    // Get total spending (outgoing transactions)
    const spendingResult = await query(`
      SELECT 
        COALESCE(SUM(t.amount), 0) as total_spent,
        COUNT(*) as transaction_count
      FROM transactions t
      JOIN accounts a ON t.from_account_id = a.id
      WHERE a.user_id = $1 
        AND t.created_at >= $2
        AND t.type IN ('withdrawal', 'payment', 'transfer', 'fee')
        AND t.status = 'completed'
        ${accountFilter}
    `, params);

    // Get income (incoming transactions)
    const incomeResult = await query(`
      SELECT 
        COALESCE(SUM(t.amount), 0) as total_income
      FROM transactions t
      JOIN accounts a ON t.to_account_id = a.id
      WHERE a.user_id = $1 
        AND t.created_at >= $2
        AND t.type IN ('deposit', 'refund')
        AND t.status = 'completed'
        ${account_id ? ' AND t.to_account_id = $3' : ''}
    `, params);

    // Get previous period for comparison
    const prevStartDate = new Date(startDate);
    switch (period) {
      case 'week':
        prevStartDate.setDate(prevStartDate.getDate() - 7);
        break;
      case 'quarter':
        prevStartDate.setMonth(prevStartDate.getMonth() - 3);
        break;
      case 'year':
        prevStartDate.setFullYear(prevStartDate.getFullYear() - 1);
        break;
      default:
        prevStartDate.setMonth(prevStartDate.getMonth() - 1);
    }

    const prevSpendingResult = await query(`
      SELECT COALESCE(SUM(t.amount), 0) as prev_spent
      FROM transactions t
      JOIN accounts a ON t.from_account_id = a.id
      WHERE a.user_id = $1 
        AND t.created_at >= $2 AND t.created_at < $3
        AND t.type IN ('withdrawal', 'payment', 'transfer', 'fee')
        AND t.status = 'completed'
        ${account_id ? ' AND t.from_account_id = $4' : ''}
    `, account_id 
      ? [req.user.id, prevStartDate.toISOString(), startDate.toISOString(), account_id]
      : [req.user.id, prevStartDate.toISOString(), startDate.toISOString()]
    );

    const totalSpent = parseFloat(spendingResult.rows[0].total_spent);
    const prevSpent = parseFloat(prevSpendingResult.rows[0].prev_spent);
    const changePercent = prevSpent > 0 ? ((totalSpent - prevSpent) / prevSpent * 100).toFixed(1) : 0;

    res.json({
      success: true,
      data: {
        period,
        totalSpent,
        totalIncome: parseFloat(incomeResult.rows[0].total_income),
        transactionCount: parseInt(spendingResult.rows[0].transaction_count),
        previousPeriodSpent: prevSpent,
        changePercent: parseFloat(changePercent),
        netFlow: parseFloat(incomeResult.rows[0].total_income) - totalSpent
      }
    });
  } catch (error) {
    console.error('Get spending summary error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch spending summary' });
  }
});

// GET /api/user/dashboard/spending/categories - Get spending by category
router.get('/spending/categories', [
  queryValidator('period').optional().isIn(['week', 'month', 'quarter', 'year']),
  queryValidator('account_id').optional().isUUID()
], async (req, res) => {
  try {
    const { period = 'month', account_id } = req.query;
    
    const now = new Date();
    let startDate;
    switch (period) {
      case 'week': startDate = new Date(now.setDate(now.getDate() - 7)); break;
      case 'quarter': startDate = new Date(now.setMonth(now.getMonth() - 3)); break;
      case 'year': startDate = new Date(now.setFullYear(now.getFullYear() - 1)); break;
      default: startDate = new Date(now.setMonth(now.getMonth() - 1));
    }

    let accountFilter = '';
    const params = [req.user.id, startDate.toISOString()];
    
    if (account_id) {
      accountFilter = ' AND t.from_account_id = $3';
      params.push(account_id);
    }

    const result = await query(`
      SELECT 
        COALESCE(t.category, 'Uncategorized') as category,
        SUM(t.amount) as total,
        COUNT(*) as count
      FROM transactions t
      JOIN accounts a ON t.from_account_id = a.id
      WHERE a.user_id = $1 
        AND t.created_at >= $2
        AND t.type IN ('withdrawal', 'payment', 'fee')
        AND t.status = 'completed'
        ${accountFilter}
      GROUP BY COALESCE(t.category, 'Uncategorized')
      ORDER BY total DESC
    `, params);

    // Calculate percentages
    const totalSpending = result.rows.reduce((sum, row) => sum + parseFloat(row.total), 0);
    const categories = result.rows.map(row => ({
      category: row.category,
      total: parseFloat(row.total),
      count: parseInt(row.count),
      percentage: totalSpending > 0 ? (parseFloat(row.total) / totalSpending * 100).toFixed(1) : 0
    }));

    res.json({
      success: true,
      data: { categories, totalSpending }
    });
  } catch (error) {
    console.error('Get spending categories error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch spending categories' });
  }
});

// GET /api/user/dashboard/spending/trends - Get spending trends over time
router.get('/spending/trends', [
  queryValidator('period').optional().isIn(['week', 'month', 'quarter', 'year'])
], async (req, res) => {
  try {
    const { period = 'month' } = req.query;
    
    let interval, groupBy, limit;
    switch (period) {
      case 'week':
        interval = '7 days';
        groupBy = 'DATE(t.created_at)';
        limit = 7;
        break;
      case 'quarter':
        interval = '3 months';
        groupBy = "DATE_TRUNC('week', t.created_at)";
        limit = 13;
        break;
      case 'year':
        interval = '1 year';
        groupBy = "DATE_TRUNC('month', t.created_at)";
        limit = 12;
        break;
      default:
        interval = '1 month';
        groupBy = 'DATE(t.created_at)';
        limit = 30;
    }

    const result = await query(`
      SELECT 
        ${groupBy} as date,
        SUM(CASE WHEN t.type IN ('withdrawal', 'payment', 'fee') THEN t.amount ELSE 0 END) as spending,
        SUM(CASE WHEN t.type IN ('deposit', 'refund') THEN t.amount ELSE 0 END) as income
      FROM transactions t
      JOIN accounts a ON (t.from_account_id = a.id OR t.to_account_id = a.id)
      WHERE a.user_id = $1 
        AND t.created_at >= NOW() - INTERVAL '${interval}'
        AND t.status = 'completed'
      GROUP BY ${groupBy}
      ORDER BY date ASC
      LIMIT $2
    `, [req.user.id, limit]);

    res.json({
      success: true,
      data: { trends: result.rows }
    });
  } catch (error) {
    console.error('Get spending trends error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch spending trends' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// TRANSFER ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

// POST /api/user/dashboard/transfer - Execute a transfer
router.post('/transfer', [
  body('from_account_id').isUUID().withMessage('Valid source account required'),
  body('to_account_id').isUUID().withMessage('Valid destination account required'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('description').optional().trim().isLength({ max: 500 })
], async (req, res) => {
  const client = await pool.connect();
  
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { from_account_id, to_account_id, amount, description } = req.body;
    const transferAmount = parseFloat(amount);

    // Validate accounts are different
    if (from_account_id === to_account_id) {
      return res.status(400).json({ success: false, message: 'Cannot transfer to the same account' });
    }

    await client.query('BEGIN');

    // Verify source account belongs to user and has sufficient balance
    const sourceResult = await client.query(`
      SELECT id, balance, available_balance, status, approval_status, nickname, account_number
      FROM accounts 
      WHERE id = $1 AND user_id = $2
      FOR UPDATE
    `, [from_account_id, req.user.id]);

    if (sourceResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Source account not found' });
    }

    const sourceAccount = sourceResult.rows[0];

    // Check approval status - only approved accounts can be used
    if (sourceAccount.approval_status !== 'approved') {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Source account is pending approval and cannot be used for transfers' });
    }

    if (sourceAccount.status !== 'active') {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Source account is not active' });
    }

    if (parseFloat(sourceAccount.available_balance) < transferAmount) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Insufficient funds' });
    }

    // Verify destination account exists (can be user's own or external)
    const destResult = await client.query(`
      SELECT id, status, approval_status, nickname, account_number, user_id
      FROM accounts 
      WHERE id = $1
      FOR UPDATE
    `, [to_account_id]);

    if (destResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Destination account not found' });
    }

    const destAccount = destResult.rows[0];

    // Check approval status - only approved accounts can receive transfers
    if (destAccount.approval_status !== 'approved') {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Destination account is pending approval and cannot receive transfers' });
    }

    if (destAccount.status !== 'active') {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Destination account is not active' });
    }

    // Generate reference number
    const refNumber = 'TRF' + Date.now().toString().slice(-10);

    // Debit source account
    await client.query(`
      UPDATE accounts 
      SET balance = balance - $1, 
          available_balance = available_balance - $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [transferAmount, from_account_id]);

    // Credit destination account
    await client.query(`
      UPDATE accounts 
      SET balance = balance + $1, 
          available_balance = available_balance + $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [transferAmount, to_account_id]);

    // Create transaction record
    const transactionResult = await client.query(`
      INSERT INTO transactions (
        from_account_id, to_account_id, amount, currency, type, 
        description, status, reference_number, created_at, completed_at
      )
      VALUES ($1, $2, $3, 'USD', 'transfer', $4, 'completed', $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
    `, [from_account_id, to_account_id, transferAmount, description || 'Transfer', refNumber]);

    await client.query('COMMIT');

    // Get updated balances
    const updatedSource = await query('SELECT balance, available_balance FROM accounts WHERE id = $1', [from_account_id]);
    const updatedDest = await query('SELECT balance, available_balance FROM accounts WHERE id = $1', [to_account_id]);

    res.status(201).json({
      success: true,
      message: 'Transfer completed successfully',
      data: {
        transaction: transactionResult.rows[0],
        sourceAccount: {
          id: from_account_id,
          balance: parseFloat(updatedSource.rows[0].balance),
          availableBalance: parseFloat(updatedSource.rows[0].available_balance)
        },
        destinationAccount: {
          id: to_account_id,
          balance: parseFloat(updatedDest.rows[0].balance),
          availableBalance: parseFloat(updatedDest.rows[0].available_balance)
        }
      }
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Transfer error:', error);
    res.status(500).json({ success: false, message: 'Transfer failed' });
  } finally {
    client.release();
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// CARDS ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

// GET /api/user/dashboard/cards - Get user's cards
router.get('/cards', async (req, res) => {
  try {
    const result = await query(`
      SELECT 
        c.id,
        c.account_id,
        c.cardholder_name,
        c.card_type,
        c.brand,
        c.status,
        c.daily_limit,
        c.monthly_limit,
        c.is_contactless,
        c.expiry_date,
        c.created_at,
        c.updated_at,
        CONCAT('****', RIGHT(c.card_number, 4)) as masked_number,
        a.nickname as account_name,
        a.account_number
      FROM cards c
      JOIN accounts a ON c.account_id = a.id
      WHERE a.user_id = $1
      ORDER BY c.created_at DESC
    `, [req.user.id]);

    res.json({
      success: true,
      data: { cards: result.rows }
    });
  } catch (error) {
    console.error('Get cards error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch cards' });
  }
});

// POST /api/user/dashboard/cards - Request new card
router.post('/cards', [
  body('account_id').isUUID().withMessage('Valid account required'),
  body('card_type').isIn(['debit', 'credit']).withMessage('Invalid card type'),
  body('cardholder_name').trim().isLength({ min: 2, max: 100 }).withMessage('Valid cardholder name required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { account_id, card_type, cardholder_name } = req.body;

    // Verify account belongs to user
    const accountResult = await query(
      'SELECT id FROM accounts WHERE id = $1 AND user_id = $2',
      [account_id, req.user.id]
    );

    if (accountResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    // Generate card details (in production, this would integrate with card issuer)
    const cardNumber = '4' + Array(15).fill(0).map(() => Math.floor(Math.random() * 10)).join('');
    const cvv = Math.floor(100 + Math.random() * 900).toString();
    const expiryDate = new Date();
    expiryDate.setFullYear(expiryDate.getFullYear() + 3);

    const result = await query(`
      INSERT INTO cards (
        account_id, card_number, cardholder_name, expiry_date, cvv,
        card_type, brand, status, daily_limit, monthly_limit
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'visa', 'active', 1000, 5000)
      RETURNING id, card_type, brand, status, daily_limit, monthly_limit, 
                CONCAT('****', RIGHT(card_number, 4)) as masked_number,
                expiry_date, created_at
    `, [account_id, cardNumber, cardholder_name, expiryDate, cvv, card_type]);

    res.status(201).json({
      success: true,
      message: 'Card created successfully',
      data: { card: result.rows[0] }
    });
  } catch (error) {
    console.error('Create card error:', error);
    res.status(500).json({ success: false, message: 'Failed to create card' });
  }
});

// PATCH /api/user/dashboard/cards/:id/freeze - Freeze card
router.patch('/cards/:id/freeze', async (req, res) => {
  try {
    const result = await query(`
      UPDATE cards c
      SET status = 'frozen', updated_at = CURRENT_TIMESTAMP
      FROM accounts a
      WHERE c.id = $1 AND c.account_id = a.id AND a.user_id = $2 AND c.status = 'active'
      RETURNING c.id, c.status
    `, [req.params.id, req.user.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Card not found or cannot be frozen' });
    }

    res.json({ success: true, message: 'Card frozen successfully', data: { card: result.rows[0] } });
  } catch (error) {
    console.error('Freeze card error:', error);
    res.status(500).json({ success: false, message: 'Failed to freeze card' });
  }
});

// PATCH /api/user/dashboard/cards/:id/unfreeze - Unfreeze card
router.patch('/cards/:id/unfreeze', async (req, res) => {
  try {
    const result = await query(`
      UPDATE cards c
      SET status = 'active', updated_at = CURRENT_TIMESTAMP
      FROM accounts a
      WHERE c.id = $1 AND c.account_id = a.id AND a.user_id = $2 AND c.status = 'frozen'
      RETURNING c.id, c.status
    `, [req.params.id, req.user.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Card not found or cannot be unfrozen' });
    }

    res.json({ success: true, message: 'Card unfrozen successfully', data: { card: result.rows[0] } });
  } catch (error) {
    console.error('Unfreeze card error:', error);
    res.status(500).json({ success: false, message: 'Failed to unfreeze card' });
  }
});

// PATCH /api/user/dashboard/cards/:id/limits - Update card limits
router.patch('/cards/:id/limits', [
  body('daily_limit').optional().isFloat({ min: 0, max: 10000 }),
  body('monthly_limit').optional().isFloat({ min: 0, max: 50000 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { daily_limit, monthly_limit } = req.body;
    const updates = [];
    const params = [req.params.id, req.user.id];
    let paramIndex = 3;

    if (daily_limit !== undefined) {
      updates.push(`daily_limit = $${paramIndex}`);
      params.push(daily_limit);
      paramIndex++;
    }

    if (monthly_limit !== undefined) {
      updates.push(`monthly_limit = $${paramIndex}`);
      params.push(monthly_limit);
      paramIndex++;
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No updates provided' });
    }

    const result = await query(`
      UPDATE cards c
      SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP
      FROM accounts a
      WHERE c.id = $1 AND c.account_id = a.id AND a.user_id = $2
      RETURNING c.id, c.daily_limit, c.monthly_limit
    `, params);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Card not found' });
    }

    res.json({ success: true, message: 'Card limits updated', data: { card: result.rows[0] } });
  } catch (error) {
    console.error('Update card limits error:', error);
    res.status(500).json({ success: false, message: 'Failed to update card limits' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// SETTINGS ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

// GET /api/user/dashboard/settings - Get user settings
router.get('/settings', async (req, res) => {
  try {
    // Get user profile
    const userResult = await query(`
      SELECT 
        id, email, first_name, last_name, phone,
        address_line1, address_line2, city, state, zip_code, country,
        date_of_birth, kyc_status, created_at
      FROM users WHERE id = $1
    `, [req.user.id]);

    // Get user preferences
    const prefsResult = await query(`
      SELECT key, value FROM user_preferences WHERE user_id = $1
    `, [req.user.id]);

    const preferences = {};
    prefsResult.rows.forEach(row => {
      try {
        preferences[row.key] = JSON.parse(row.value);
      } catch {
        preferences[row.key] = row.value;
      }
    });

    // Get notification settings (from preferences or defaults)
    const notificationSettings = {
      emailNotifications: preferences.email_notifications !== false,
      pushNotifications: preferences.push_notifications !== false,
      transactionAlerts: preferences.transaction_alerts !== false,
      securityAlerts: preferences.security_alerts !== false,
      marketingEmails: preferences.marketing_emails === true,
      weeklyDigest: preferences.weekly_digest !== false
    };

    res.json({
      success: true,
      data: {
        profile: userResult.rows[0],
        preferences,
        notificationSettings
      }
    });
  } catch (error) {
    console.error('Get settings error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch settings' });
  }
});

// PATCH /api/user/dashboard/settings/profile - Update profile
router.patch('/settings/profile', [
  body('first_name').optional().trim().isLength({ min: 2, max: 100 }),
  body('last_name').optional().trim().isLength({ min: 2, max: 100 }),
  body('phone').optional().isMobilePhone(),
  body('address_line1').optional().trim().isLength({ max: 255 }),
  body('address_line2').optional().trim().isLength({ max: 255 }),
  body('city').optional().trim().isLength({ max: 100 }),
  body('state').optional().trim().isLength({ max: 50 }),
  body('zip_code').optional().trim().isLength({ max: 20 }),
  body('country').optional().trim().isLength({ max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const allowedFields = ['first_name', 'last_name', 'phone', 'address_line1', 'address_line2', 'city', 'state', 'zip_code', 'country'];
    const updates = [];
    const params = [req.user.id];
    let paramIndex = 2;

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates.push(`${field} = $${paramIndex}`);
        params.push(req.body[field]);
        paramIndex++;
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No updates provided' });
    }

    const result = await query(`
      UPDATE users 
      SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, email, first_name, last_name, phone, address_line1, address_line2, city, state, zip_code, country
    `, params);

    res.json({ success: true, message: 'Profile updated', data: { profile: result.rows[0] } });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ success: false, message: 'Failed to update profile' });
  }
});

// PATCH /api/user/dashboard/settings/notifications - Update notification preferences
router.patch('/settings/notifications', [
  body('emailNotifications').optional().isBoolean(),
  body('pushNotifications').optional().isBoolean(),
  body('transactionAlerts').optional().isBoolean(),
  body('securityAlerts').optional().isBoolean(),
  body('marketingEmails').optional().isBoolean(),
  body('weeklyDigest').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const prefMap = {
      emailNotifications: 'email_notifications',
      pushNotifications: 'push_notifications',
      transactionAlerts: 'transaction_alerts',
      securityAlerts: 'security_alerts',
      marketingEmails: 'marketing_emails',
      weeklyDigest: 'weekly_digest'
    };

    for (const [key, dbKey] of Object.entries(prefMap)) {
      if (req.body[key] !== undefined) {
        await query(`
          INSERT INTO user_preferences (user_id, key, value)
          VALUES ($1, $2, $3)
          ON CONFLICT (user_id, key) DO UPDATE SET value = $3, updated_at = CURRENT_TIMESTAMP
        `, [req.user.id, dbKey, JSON.stringify(req.body[key])]);
      }
    }

    res.json({ success: true, message: 'Notification preferences updated' });
  } catch (error) {
    console.error('Update notifications error:', error);
    res.status(500).json({ success: false, message: 'Failed to update notification preferences' });
  }
});

// POST /api/user/dashboard/settings/change-password - Change password
router.post('/settings/change-password', [
  body('currentPassword').notEmpty().withMessage('Current password required'),
  body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters')
    .matches(/[A-Z]/).withMessage('Password must contain uppercase letter')
    .matches(/[a-z]/).withMessage('Password must contain lowercase letter')
    .matches(/[0-9]/).withMessage('Password must contain number'),
  body('confirmPassword').custom((value, { req }) => value === req.body.newPassword).withMessage('Passwords do not match')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { currentPassword, newPassword } = req.body;

    // Get current password hash
    const userResult = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, userResult.rows[0].password_hash);
    if (!isValid) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    // Hash new password
    const newHash = await bcrypt.hash(newPassword, 12);

    // Update password
    await query(`
      UPDATE users 
      SET password_hash = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [newHash, req.user.id]);

    res.json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ success: false, message: 'Failed to change password' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// BILL PAYMENTS ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

// GET /api/user/dashboard/bills - Get user bills with summary
router.get('/bills', async (req, res) => {
  try {
    const { status, category } = req.query;
    
    let whereClause = 'WHERE b.user_id = $1';
    const params = [req.user.id];
    let paramIndex = 2;

    if (status) {
      whereClause += ` AND b.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }
    if (category) {
      whereClause += ` AND b.category = $${paramIndex}`;
      params.push(category);
      paramIndex++;
    }

    const billsResult = await query(`
      SELECT b.*, a.account_number, a.nickname as account_name
      FROM bills b
      LEFT JOIN accounts a ON b.account_id = a.id
      ${whereClause}
      ORDER BY b.due_date ASC
    `, params);

    const bills = billsResult.rows;
    const now = new Date();

    // Calculate summary
    const overdueBills = bills.filter(b => b.status === 'pending' && new Date(b.due_date) < now);
    const upcomingBills = bills.filter(b => b.status === 'pending' && new Date(b.due_date) >= now);
    const paidBills = bills.filter(b => b.status === 'paid');

    res.json({
      success: true,
      data: {
        bills: bills.map(b => ({
          id: b.id,
          payeeName: b.payee_name,
          amount: parseFloat(b.amount),
          dueDate: b.due_date,
          frequency: b.frequency,
          category: b.category,
          status: b.status,
          autoPay: b.auto_pay,
          description: b.description,
          accountNumber: b.account_number ? `••${b.account_number.slice(-4)}` : null,
          accountName: b.account_name,
          isOverdue: b.status === 'pending' && new Date(b.due_date) < now,
          daysUntilDue: Math.ceil((new Date(b.due_date) - now) / (1000 * 60 * 60 * 24))
        })),
        summary: {
          totalBills: bills.length,
          overdueCount: overdueBills.length,
          overdueAmount: overdueBills.reduce((sum, b) => sum + parseFloat(b.amount), 0),
          upcomingCount: upcomingBills.length,
          upcomingAmount: upcomingBills.reduce((sum, b) => sum + parseFloat(b.amount), 0),
          paidThisMonth: paidBills.filter(b => {
            const paidDate = new Date(b.updated_at);
            return paidDate.getMonth() === now.getMonth() && paidDate.getFullYear() === now.getFullYear();
          }).reduce((sum, b) => sum + parseFloat(b.amount), 0)
        }
      }
    });
  } catch (error) {
    console.error('Get bills error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch bills' });
  }
});

// POST /api/user/dashboard/bills - Create new bill
router.post('/bills', [
  body('payee_name').trim().notEmpty().isLength({ max: 100 }),
  body('amount').isFloat({ min: 0.01 }),
  body('due_date').isISO8601(),
  body('account_id').isUUID(),
  body('frequency').optional().isIn(['one-time', 'weekly', 'monthly', 'quarterly', 'yearly']),
  body('category').optional().isIn(['utilities', 'rent', 'insurance', 'subscription', 'credit_card', 'loan', 'other']),
  body('auto_pay').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { payee_name, amount, due_date, account_id, frequency, category, auto_pay, description } = req.body;

    // Verify account belongs to user
    const accountCheck = await query('SELECT id FROM accounts WHERE id = $1 AND user_id = $2', [account_id, req.user.id]);
    if (accountCheck.rows.length === 0) {
      return res.status(400).json({ success: false, message: 'Invalid account' });
    }

    const result = await query(`
      INSERT INTO bills (user_id, account_id, payee_name, amount, due_date, frequency, category, auto_pay, description, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending')
      RETURNING *
    `, [req.user.id, account_id, payee_name, amount, due_date, frequency || 'one-time', category || 'other', auto_pay || false, description]);

    res.status(201).json({ success: true, message: 'Bill created', data: { bill: result.rows[0] } });
  } catch (error) {
    console.error('Create bill error:', error);
    res.status(500).json({ success: false, message: 'Failed to create bill' });
  }
});

// POST /api/user/dashboard/bills/:id/pay - Pay a bill
router.post('/bills/:id/pay', [
  body('account_id').isUUID()
], async (req, res) => {
  const client = await pool.connect();
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    await client.query('BEGIN');

    // Get bill
    const billResult = await client.query(
      'SELECT * FROM bills WHERE id = $1 AND user_id = $2 AND status = $3 FOR UPDATE',
      [req.params.id, req.user.id, 'pending']
    );

    if (billResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Bill not found or already paid' });
    }

    const bill = billResult.rows[0];
    const { account_id } = req.body;

    // Get account and verify balance
    const accountResult = await client.query(
      'SELECT * FROM accounts WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [account_id, req.user.id]
    );

    if (accountResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Invalid account' });
    }

    const account = accountResult.rows[0];
    if (parseFloat(account.available_balance) < parseFloat(bill.amount)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Insufficient funds' });
    }

    // Debit account
    await client.query(`
      UPDATE accounts SET balance = balance - $1, available_balance = available_balance - $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [bill.amount, account_id]);

    // Update bill status
    await client.query(`
      UPDATE bills SET status = 'paid', updated_at = CURRENT_TIMESTAMP WHERE id = $1
    `, [bill.id]);

    // Create transaction record
    const refNumber = `BILL${Date.now()}${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
    await client.query(`
      INSERT INTO transactions (from_account_id, amount, currency, type, description, category, status, reference_number, created_at, completed_at)
      VALUES ($1, $2, 'USD', 'bill_payment', $3, 'bills', 'completed', $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `, [account_id, bill.amount, `Bill payment: ${bill.payee_name}`, refNumber]);

    await client.query('COMMIT');

    res.json({ success: true, message: 'Bill paid successfully', data: { referenceNumber: refNumber } });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Pay bill error:', error);
    res.status(500).json({ success: false, message: 'Failed to pay bill' });
  } finally {
    client.release();
  }
});

// DELETE /api/user/dashboard/bills/:id - Delete a bill
router.delete('/bills/:id', async (req, res) => {
  try {
    const result = await query(
      'DELETE FROM bills WHERE id = $1 AND user_id = $2 AND status = $3 RETURNING id',
      [req.params.id, req.user.id, 'pending']
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Bill not found or cannot be deleted' });
    }

    res.json({ success: true, message: 'Bill deleted' });
  } catch (error) {
    console.error('Delete bill error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete bill' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// LOANS ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

// GET /api/user/dashboard/loans - Get user loans with details
router.get('/loans', async (req, res) => {
  try {
    const loansResult = await query(`
      SELECT l.*, 
        (SELECT COUNT(*) FROM loan_payments lp WHERE lp.loan_id = l.id AND lp.status = 'completed') as payments_made,
        (SELECT SUM(amount) FROM loan_payments lp WHERE lp.loan_id = l.id AND lp.status = 'completed') as total_paid
      FROM loans l
      WHERE l.user_id = $1
      ORDER BY l.created_at DESC
    `, [req.user.id]);

    const loans = await Promise.all(loansResult.rows.map(async (loan) => {
      // Get next payment
      const nextPayment = await query(`
        SELECT due_date, amount FROM loan_payments
        WHERE loan_id = $1 AND status = 'pending' AND due_date >= CURRENT_DATE
        ORDER BY due_date ASC LIMIT 1
      `, [loan.id]);

      // Get recent payments
      const recentPayments = await query(`
        SELECT amount, payment_date, status FROM loan_payments
        WHERE loan_id = $1 ORDER BY payment_date DESC LIMIT 5
      `, [loan.id]);

      const originalAmount = parseFloat(loan.amount);
      const currentBalance = parseFloat(loan.balance);
      const progressPercent = ((originalAmount - currentBalance) / originalAmount * 100).toFixed(1);

      return {
        id: loan.id,
        loanType: loan.loan_type,
        originalAmount,
        currentBalance,
        interestRate: parseFloat(loan.interest_rate),
        termMonths: loan.term_months,
        monthlyPayment: parseFloat(loan.monthly_payment),
        status: loan.status,
        purpose: loan.purpose,
        applicationDate: loan.application_date,
        approvedDate: loan.approved_date,
        maturityDate: loan.maturity_date,
        paymentsMade: parseInt(loan.payments_made) || 0,
        totalPaid: parseFloat(loan.total_paid) || 0,
        progressPercent: parseFloat(progressPercent),
        nextPayment: nextPayment.rows[0] ? {
          dueDate: nextPayment.rows[0].due_date,
          amount: parseFloat(nextPayment.rows[0].amount)
        } : null,
        recentPayments: recentPayments.rows.map(p => ({
          amount: parseFloat(p.amount),
          date: p.payment_date,
          status: p.status
        }))
      };
    }));

    // Summary
    const activeLoans = loans.filter(l => l.status === 'active');
    const totalBalance = activeLoans.reduce((sum, l) => sum + l.currentBalance, 0);
    const totalMonthlyPayment = activeLoans.reduce((sum, l) => sum + l.monthlyPayment, 0);

    res.json({
      success: true,
      data: {
        loans,
        summary: {
          totalLoans: loans.length,
          activeLoans: activeLoans.length,
          totalBalance,
          totalMonthlyPayment,
          nextPaymentDate: activeLoans.find(l => l.nextPayment)?.nextPayment?.dueDate || null
        }
      }
    });
  } catch (error) {
    console.error('Get loans error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch loans' });
  }
});

// POST /api/user/dashboard/loans/:id/pay - Make loan payment
router.post('/loans/:id/pay', [
  body('account_id').isUUID(),
  body('amount').isFloat({ min: 0.01 })
], async (req, res) => {
  const client = await pool.connect();
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    await client.query('BEGIN');

    // Get loan
    const loanResult = await client.query(
      'SELECT * FROM loans WHERE id = $1 AND user_id = $2 AND status = $3 FOR UPDATE',
      [req.params.id, req.user.id, 'active']
    );

    if (loanResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Active loan not found' });
    }

    const loan = loanResult.rows[0];
    const { account_id, amount } = req.body;
    const paymentAmount = parseFloat(amount);

    // Get account
    const accountResult = await client.query(
      'SELECT * FROM accounts WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [account_id, req.user.id]
    );

    if (accountResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Invalid account' });
    }

    const account = accountResult.rows[0];
    if (parseFloat(account.available_balance) < paymentAmount) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Insufficient funds' });
    }

    // Calculate principal and interest portions
    const monthlyRate = parseFloat(loan.interest_rate) / 12 / 100;
    const interestPortion = parseFloat(loan.balance) * monthlyRate;
    const principalPortion = Math.min(paymentAmount - interestPortion, parseFloat(loan.balance));
    const newBalance = Math.max(0, parseFloat(loan.balance) - principalPortion);

    // Debit account
    await client.query(`
      UPDATE accounts SET balance = balance - $1, available_balance = available_balance - $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [paymentAmount, account_id]);

    // Update loan balance
    await client.query(`
      UPDATE loans SET balance = $1, status = CASE WHEN $1 <= 0 THEN 'paid_off' ELSE status END, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [newBalance, loan.id]);

    // Record payment
    const refNumber = `LOAN${Date.now()}${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
    await client.query(`
      INSERT INTO loan_payments (loan_id, amount, principal_amount, interest_amount, payment_date, status)
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, 'completed')
    `, [loan.id, paymentAmount, principalPortion, interestPortion]);

    // Create transaction
    await client.query(`
      INSERT INTO transactions (from_account_id, amount, currency, type, description, category, status, reference_number, created_at, completed_at)
      VALUES ($1, $2, 'USD', 'loan_payment', $3, 'loans', 'completed', $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `, [account_id, paymentAmount, `Loan payment: ${loan.loan_type}`, refNumber]);

    await client.query('COMMIT');

    res.json({
      success: true,
      message: newBalance <= 0 ? 'Loan paid off!' : 'Payment successful',
      data: { newBalance, referenceNumber: refNumber }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Loan payment error:', error);
    res.status(500).json({ success: false, message: 'Failed to process payment' });
  } finally {
    client.release();
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// INVESTMENTS ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

// GET /api/user/dashboard/investments - Get investment portfolio
router.get('/investments', async (req, res) => {
  try {
    // Get portfolio
    const portfolioResult = await query(
      'SELECT * FROM investment_portfolios WHERE user_id = $1',
      [req.user.id]
    );

    if (portfolioResult.rows.length === 0) {
      return res.json({
        success: true,
        data: {
          portfolio: null,
          holdings: [],
          summary: { totalValue: 0, totalInvested: 0, totalGainLoss: 0, gainLossPercent: 0 },
          recentActivity: []
        }
      });
    }

    const portfolio = portfolioResult.rows[0];

    // Get holdings with current values
    const holdingsResult = await query(`
      SELECT ih.*, s.symbol, s.name, s.current_price, s.price_change_24h, s.price_change_percent_24h, s.sector,
        (ih.quantity * s.current_price) as current_value,
        (ih.quantity * s.current_price) - (ih.quantity * ih.average_cost) as gain_loss
      FROM investment_holdings ih
      JOIN securities s ON ih.security_id = s.id
      WHERE ih.portfolio_id = $1
      ORDER BY (ih.quantity * s.current_price) DESC
    `, [portfolio.id]);

    // Get recent transactions
    const activityResult = await query(`
      SELECT it.*, s.symbol, s.name
      FROM investment_transactions it
      JOIN securities s ON it.security_id = s.id
      WHERE it.portfolio_id = $1
      ORDER BY it.created_at DESC
      LIMIT 10
    `, [portfolio.id]);

    const holdings = holdingsResult.rows.map(h => ({
      id: h.id,
      symbol: h.symbol,
      name: h.name,
      quantity: parseFloat(h.quantity),
      averageCost: parseFloat(h.average_cost),
      currentPrice: parseFloat(h.current_price),
      currentValue: parseFloat(h.current_value),
      gainLoss: parseFloat(h.gain_loss),
      gainLossPercent: ((parseFloat(h.current_price) - parseFloat(h.average_cost)) / parseFloat(h.average_cost) * 100).toFixed(2),
      priceChange24h: parseFloat(h.price_change_24h || 0),
      priceChangePercent24h: parseFloat(h.price_change_percent_24h || 0),
      sector: h.sector
    }));

    const totalValue = holdings.reduce((sum, h) => sum + h.currentValue, 0);
    const totalInvested = holdings.reduce((sum, h) => sum + (h.quantity * h.averageCost), 0);
    const totalGainLoss = totalValue - totalInvested;

    res.json({
      success: true,
      data: {
        portfolio: {
          id: portfolio.id,
          name: portfolio.name,
          riskTolerance: portfolio.risk_tolerance,
          investmentGoal: portfolio.investment_goal
        },
        holdings,
        summary: {
          totalValue,
          totalInvested,
          totalGainLoss,
          gainLossPercent: totalInvested > 0 ? ((totalGainLoss / totalInvested) * 100).toFixed(2) : 0,
          holdingsCount: holdings.length
        },
        recentActivity: activityResult.rows.map(a => ({
          id: a.id,
          type: a.transaction_type,
          symbol: a.symbol,
          name: a.name,
          quantity: parseFloat(a.quantity),
          price: parseFloat(a.price),
          total: parseFloat(a.total_amount),
          date: a.created_at
        }))
      }
    });
  } catch (error) {
    console.error('Get investments error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch investments' });
  }
});

// GET /api/user/dashboard/investments/securities - Get available securities
router.get('/investments/securities', async (req, res) => {
  try {
    const { sector, search } = req.query;
    
    let whereClause = 'WHERE 1=1';
    const params = [];
    let paramIndex = 1;

    if (sector) {
      whereClause += ` AND sector = $${paramIndex}`;
      params.push(sector);
      paramIndex++;
    }
    if (search) {
      whereClause += ` AND (symbol ILIKE $${paramIndex} OR name ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    const result = await query(`
      SELECT id, symbol, name, security_type, sector, current_price, price_change_24h, price_change_percent_24h
      FROM securities
      ${whereClause}
      ORDER BY symbol ASC
      LIMIT 50
    `, params);

    res.json({
      success: true,
      data: {
        securities: result.rows.map(s => ({
          id: s.id,
          symbol: s.symbol,
          name: s.name,
          type: s.security_type,
          sector: s.sector,
          price: parseFloat(s.current_price),
          change24h: parseFloat(s.price_change_24h || 0),
          changePercent24h: parseFloat(s.price_change_percent_24h || 0)
        }))
      }
    });
  } catch (error) {
    console.error('Get securities error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch securities' });
  }
});

module.exports = router;
