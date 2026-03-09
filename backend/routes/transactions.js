const express = require('express');
const { query } = require('../config/database');
const { authenticate, requireKYC } = require('../middleware/auth');
const { validate, schemas, validateUUID } = require('../middleware/validation');

const router = express.Router();

// Generate reference number
const generateReferenceNumber = (type) => {
  const prefixes = {
    transfer: 'TRF',
    deposit: 'DEP',
    withdrawal: 'WTH',
    payment: 'PAY',
    fee: 'FEE'
  };
  return (prefixes[type] || 'TXN') + Date.now();
};

// Get all transactions for user
router.get('/', authenticate, async (req, res) => {
  const { 
    page = 1, 
    limit = 20, 
    type, 
    status, 
    accountId, 
    startDate, 
    endDate 
  } = req.query;

  try {
    const offset = (parseInt(page) - 1) * parseInt(limit);
    
    // Build WHERE conditions
    const conditions = [];
    const values = [];
    let paramCount = 1;

    // Base condition - user's accounts
    conditions.push(`(t.from_account_id IN (SELECT id FROM accounts WHERE user_id = $${paramCount}) OR t.to_account_id IN (SELECT id FROM accounts WHERE user_id = $${paramCount}))`);
    values.push(req.user.id);
    paramCount++;

    if (type) {
      conditions.push(`t.type = $${paramCount}`);
      values.push(type);
      paramCount++;
    }

    if (status) {
      conditions.push(`t.status = $${paramCount}`);
      values.push(status);
      paramCount++;
    }

    if (accountId) {
      conditions.push(`(t.from_account_id = $${paramCount} OR t.to_account_id = $${paramCount})`);
      values.push(accountId);
      paramCount++;
    }

    if (startDate) {
      conditions.push(`t.created_at >= $${paramCount}`);
      values.push(startDate);
      paramCount++;
    }

    if (endDate) {
      conditions.push(`t.created_at <= $${paramCount}`);
      values.push(endDate);
      paramCount++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get transactions
    const transactionsResult = await query(`
      SELECT t.id, t.amount, t.currency, t.type, t.description, t.status, t.reference_number,
             t.created_at, t.completed_at, t.metadata,
             fa.account_number as from_account_number, fa.nickname as from_account_nickname,
             ta.account_number as to_account_number, ta.nickname as to_account_nickname
      FROM transactions t
      LEFT JOIN accounts fa ON t.from_account_id = fa.id
      LEFT JOIN accounts ta ON t.to_account_id = ta.id
      ${whereClause}
      ORDER BY t.created_at DESC
      LIMIT $${paramCount} OFFSET $${paramCount + 1}
    `, [...values, parseInt(limit), offset]);

    // Get total count
    const countResult = await query(`
      SELECT COUNT(*) as total
      FROM transactions t
      ${whereClause}
    `, values);

    const total = parseInt(countResult.rows[0].total);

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
          referenceNumber: transaction.reference_number,
          createdAt: transaction.created_at,
          completedAt: transaction.completed_at,
          metadata: transaction.metadata,
          fromAccount: transaction.from_account_number ? {
            accountNumber: transaction.from_account_number,
            nickname: transaction.from_account_nickname
          } : null,
          toAccount: transaction.to_account_number ? {
            accountNumber: transaction.to_account_number,
            nickname: transaction.to_account_nickname
          } : null
        })),
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / parseInt(limit))
        }
      }
    });

  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get transactions'
    });
  }
});

// Get specific transaction
router.get('/:id', authenticate, validateUUID('id'), async (req, res) => {
  try {
    const transactionResult = await query(`
      SELECT t.id, t.amount, t.currency, t.type, t.description, t.status, t.reference_number,
             t.created_at, t.completed_at, t.metadata, t.external_reference,
             fa.account_number as from_account_number, fa.nickname as from_account_nickname,
             ta.account_number as to_account_number, ta.nickname as to_account_nickname
      FROM transactions t
      LEFT JOIN accounts fa ON t.from_account_id = fa.id
      LEFT JOIN accounts ta ON t.to_account_id = ta.id
      WHERE t.id = $1 
        AND (t.from_account_id IN (SELECT id FROM accounts WHERE user_id = $2) 
             OR t.to_account_id IN (SELECT id FROM accounts WHERE user_id = $2))
    `, [req.params.id, req.user.id]);

    if (transactionResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    const transaction = transactionResult.rows[0];

    res.json({
      success: true,
      data: {
        id: transaction.id,
        amount: parseFloat(transaction.amount),
        currency: transaction.currency,
        type: transaction.type,
        description: transaction.description,
        status: transaction.status,
        referenceNumber: transaction.reference_number,
        externalReference: transaction.external_reference,
        createdAt: transaction.created_at,
        completedAt: transaction.completed_at,
        metadata: transaction.metadata,
        fromAccount: transaction.from_account_number ? {
          accountNumber: transaction.from_account_number,
          nickname: transaction.from_account_nickname
        } : null,
        toAccount: transaction.to_account_number ? {
          accountNumber: transaction.to_account_number,
          nickname: transaction.to_account_nickname
        } : null
      }
    });

  } catch (error) {
    console.error('Get transaction error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get transaction'
    });
  }
});

// Internal transfer between user's accounts
router.post('/transfer', authenticate, requireKYC, validate(schemas.transfer), async (req, res) => {
  const { fromAccountId, toAccountId, amount, description } = req.body;

  try {
    // Check if both accounts belong to user and are active
    const accountsResult = await query(`
      SELECT id, account_number, nickname, balance, available_balance, is_primary
      FROM accounts 
      WHERE id IN ($1, $2) AND user_id = $3 AND status = 'active'
    `, [fromAccountId, toAccountId, req.user.id]);

    if (accountsResult.rows.length !== 2) {
      return res.status(400).json({
        success: false,
        message: 'One or both accounts not found or not active'
      });
    }

    const fromAccount = accountsResult.rows.find(a => a.id === fromAccountId);
    const toAccount = accountsResult.rows.find(a => a.id === toAccountId);

    if (!fromAccount || !toAccount) {
      return res.status(400).json({
        success: false,
        message: 'Invalid account selection'
      });
    }

    // Check sufficient funds
    if (parseFloat(fromAccount.available_balance) < amount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient funds'
      });
    }

    // Start transaction
    await query('BEGIN');

    try {
      const referenceNumber = generateReferenceNumber('transfer');

      // Create transaction record
      const transactionResult = await query(`
        INSERT INTO transactions (from_account_id, to_account_id, amount, type, description, status, reference_number)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id, created_at
      `, [fromAccountId, toAccountId, amount, 'transfer', description || 'Account transfer', 'completed', referenceNumber]);

      // Update account balances
      await query(`
        UPDATE accounts 
        SET balance = balance - $1, available_balance = available_balance - $1, updated_at = NOW()
        WHERE id = $2
      `, [amount, fromAccountId]);

      await query(`
        UPDATE accounts 
        SET balance = balance + $1, available_balance = available_balance + $1, updated_at = NOW()
        WHERE id = $2
      `, [amount, toAccountId]);

      // Update transaction completion time
      await query('UPDATE transactions SET completed_at = NOW() WHERE id = $1', [transactionResult.rows[0].id]);

      await query('COMMIT');

      // Log transfer
      await query(`
        INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        req.user.id,
        'TRANSFER_COMPLETED',
        'transaction',
        transactionResult.rows[0].id,
        JSON.stringify({ 
          fromAccount: fromAccount.account_number, 
          toAccount: toAccount.account_number, 
          amount 
        }),
        req.ip,
        req.get('User-Agent')
      ]);

      // Send notification
      await query(`
        INSERT INTO notifications (user_id, title, message, type, priority)
        VALUES ($1, $2, $3, $4, $5)
      `, [
        req.user.id,
        'Transfer Completed',
        `Transfer of $${amount.toFixed(2)} from ${fromAccount.nickname} to ${toAccount.nickname} completed successfully.`,
        'transaction',
        'medium'
      ]);

      res.status(201).json({
        success: true,
        message: 'Transfer completed successfully',
        data: {
          transactionId: transactionResult.rows[0].id,
          referenceNumber,
          amount,
          fromAccount: {
            id: fromAccount.id,
            accountNumber: fromAccount.account_number,
            nickname: fromAccount.nickname
          },
          toAccount: {
            id: toAccount.id,
            accountNumber: toAccount.account_number,
            nickname: toAccount.nickname
          },
          description,
          createdAt: transactionResult.rows[0].created_at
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
      message: 'Transfer failed'
    });
  }
});

// External transfer to another bank
router.post('/external-transfer', authenticate, requireKYC, validate(schemas.externalTransfer), async (req, res) => {
  const { fromAccountId, recipientAccountNumber, recipientRoutingNumber, recipientName, amount, description } = req.body;

  try {
    // Check if user's account exists and is active
    const accountResult = await query(`
      SELECT id, account_number, nickname, balance, available_balance
      FROM accounts 
      WHERE id = $1 AND user_id = $2 AND status = 'active'
    `, [fromAccountId, req.user.id]);

    if (accountResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Account not found or not active'
      });
    }

    const fromAccount = accountResult.rows[0];

    // Check sufficient funds
    if (parseFloat(fromAccount.available_balance) < amount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient funds'
      });
    }

    // Start transaction
    await query('BEGIN');

    try {
      const referenceNumber = generateReferenceNumber('transfer');

      // Create transaction record (pending initially)
      const transactionResult = await query(`
        INSERT INTO transactions (from_account_id, amount, type, description, status, reference_number, external_reference, metadata)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING id, created_at
      `, [
        fromAccountId, 
        amount, 
        'transfer', 
        description || `Transfer to ${recipientName}`,
        'pending',
        referenceNumber,
        `${recipientRoutingNumber}:${recipientAccountNumber}`,
        JSON.stringify({
          recipientName,
          recipientAccountNumber,
          recipientRoutingNumber
        })
      ]);

      // Hold funds from available balance
      await query(`
        UPDATE accounts 
        SET available_balance = available_balance - $1, updated_at = NOW()
        WHERE id = $2
      `, [amount, fromAccountId]);

      await query('COMMIT');

      // Log external transfer
      await query(`
        INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        req.user.id,
        'EXTERNAL_TRANSFER_INITIATED',
        'transaction',
        transactionResult.rows[0].id,
        JSON.stringify({ 
          fromAccount: fromAccount.account_number, 
          recipientAccountNumber, 
          recipientRoutingNumber,
          recipientName,
          amount 
        }),
        req.ip,
        req.get('User-Agent')
      ]);

      // Send notification
      await query(`
        INSERT INTO notifications (user_id, title, message, type, priority)
        VALUES ($1, $2, $3, $4, $5)
      `, [
        req.user.id,
        'External Transfer Initiated',
        `Transfer of $${amount.toFixed(2)} to ${recipientName} has been initiated. Reference: ${referenceNumber}`,
        'transaction',
        'high'
      ]);

      res.status(201).json({
        success: true,
        message: 'External transfer initiated successfully',
        data: {
          transactionId: transactionResult.rows[0].id,
          referenceNumber,
          amount,
          fromAccount: {
            id: fromAccount.id,
            accountNumber: fromAccount.account_number,
            nickname: fromAccount.nickname
          },
          recipient: {
            name: recipientName,
            accountNumber: recipientAccountNumber,
            routingNumber: recipientRoutingNumber
          },
          description,
          status: 'pending',
          createdAt: transactionResult.rows[0].created_at
        }
      });

    } catch (error) {
      await query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('External transfer error:', error);
    res.status(500).json({
      success: false,
      message: 'External transfer failed'
    });
  }
});

// Deposit to account
router.post('/deposit', authenticate, validateUUID('accountId'), async (req, res) => {
  const { accountId } = req.params;
  const { amount, description } = req.body;

  if (!amount || amount <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Deposit amount must be greater than 0'
    });
  }

  try {
    // Check if account exists and belongs to user
    const accountResult = await query(`
      SELECT id, account_number, nickname, balance
      FROM accounts 
      WHERE id = $1 AND user_id = $2 AND status = 'active'
    `, [accountId, req.user.id]);

    if (accountResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Account not found or not active'
      });
    }

    const account = accountResult.rows[0];

    // Start transaction
    await query('BEGIN');

    try {
      const referenceNumber = generateReferenceNumber('deposit');

      // Create transaction record
      const transactionResult = await query(`
        INSERT INTO transactions (to_account_id, amount, type, description, status, reference_number, completed_at)
        VALUES ($1, $2, $3, $4, $5, $6, NOW())
        RETURNING id, created_at
      `, [accountId, amount, 'deposit', description || 'Deposit', 'completed', referenceNumber]);

      // Update account balance
      await query(`
        UPDATE accounts 
        SET balance = balance + $1, available_balance = available_balance + $1, updated_at = NOW()
        WHERE id = $2
      `, [amount, accountId]);

      await query('COMMIT');

      res.status(201).json({
        success: true,
        message: 'Deposit completed successfully',
        data: {
          transactionId: transactionResult.rows[0].id,
          referenceNumber,
          amount,
          account: {
            id: account.id,
            accountNumber: account.account_number,
            nickname: account.nickname
          },
          description,
          createdAt: transactionResult.rows[0].created_at
        }
      });

    } catch (error) {
      await query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Deposit error:', error);
    res.status(500).json({
      success: false,
      message: 'Deposit failed'
    });
  }
});

module.exports = router;
