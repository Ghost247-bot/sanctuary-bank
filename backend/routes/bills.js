const express = require('express');
const { query } = require('../config/database');
const { authenticate, requireKYC } = require('../middleware/auth');
const { validate, schemas, validateUUID } = require('../middleware/validation');

const router = express.Router();

// Get all user bills
router.get('/', authenticate, async (req, res) => {
  const { status, category } = req.query;

  try {
    // Build WHERE conditions
    const conditions = ['user_id = $1'];
    const values = [req.user.id];
    let paramCount = 2;

    if (status) {
      conditions.push(`status = $${paramCount++}`);
      values.push(status);
    }

    if (category) {
      conditions.push(`category = $${paramCount++}`);
      values.push(category);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const billsResult = await query(`
      SELECT b.id, b.payee_name, b.amount, b.due_date, b.frequency, b.category, b.status,
             b.auto_pay, b.description, b.created_at, b.updated_at,
             a.account_number, a.nickname as account_nickname
      FROM bills b
      LEFT JOIN accounts a ON b.account_id = a.id
      ${whereClause}
      ORDER BY b.due_date ASC
    `, values);

    // Calculate summary statistics
    const totalDue = billsResult.rows
      .filter(bill => bill.status === 'pending' && new Date(bill.due_date) <= new Date())
      .reduce((sum, bill) => sum + parseFloat(bill.amount), 0);

    const upcomingBills = billsResult.rows
      .filter(bill => bill.status === 'pending' && new Date(bill.due_date) > new Date())
      .reduce((sum, bill) => sum + parseFloat(bill.amount), 0);

    res.json({
      success: true,
      data: {
        bills: billsResult.rows.map(bill => ({
          id: bill.id,
          payeeName: bill.payee_name,
          amount: parseFloat(bill.amount),
          dueDate: bill.due_date,
          frequency: bill.frequency,
          category: bill.category,
          status: bill.status,
          autoPay: bill.auto_pay,
          description: bill.description,
          createdAt: bill.created_at,
          updatedAt: bill.updated_at,
          account: bill.account_number ? {
            accountNumber: bill.account_number,
            nickname: bill.account_nickname
          } : null,
          isOverdue: bill.status === 'pending' && new Date(bill.due_date) < new Date()
        })),
        summary: {
          overdueAmount: totalDue,
          upcomingAmount: upcomingBills,
          totalBills: billsResult.rows.length,
          pendingBills: billsResult.rows.filter(b => b.status === 'pending').length,
          overdueBills: billsResult.rows.filter(b => b.status === 'pending' && new Date(b.due_date) < new Date()).length
        }
      }
    });

  } catch (error) {
    console.error('Get bills error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get bills'
    });
  }
});

// Get specific bill details
router.get('/:id', authenticate, validateUUID('id'), async (req, res) => {
  try {
    const billResult = await query(`
      SELECT b.id, b.payee_name, b.amount, b.due_date, b.frequency, b.category, b.status,
             b.auto_pay, b.description, b.created_at, b.updated_at,
             a.account_number, a.nickname as account_nickname
      FROM bills b
      LEFT JOIN accounts a ON b.account_id = a.id
      WHERE b.id = $1 AND b.user_id = $2
    `, [req.params.id, req.user.id]);

    if (billResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Bill not found'
      });
    }

    const bill = billResult.rows[0];

    // Get payment history for this bill
    const paymentsResult = await query(`
      SELECT id, amount, payment_date, status, payment_method, reference_number
      FROM bill_payments
      WHERE bill_id = $1
      ORDER BY payment_date DESC
    `, [req.params.id]);

    res.json({
      success: true,
      data: {
        id: bill.id,
        payeeName: bill.payee_name,
        amount: parseFloat(bill.amount),
        dueDate: bill.due_date,
        frequency: bill.frequency,
        category: bill.category,
        status: bill.status,
        autoPay: bill.auto_pay,
        description: bill.description,
        createdAt: bill.created_at,
        updatedAt: bill.updated_at,
        account: bill.account_number ? {
          accountNumber: bill.account_number,
          nickname: bill.account_nickname
        } : null,
        isOverdue: bill.status === 'pending' && new Date(bill.due_date) < new Date(),
        paymentHistory: paymentsResult.rows.map(payment => ({
          id: payment.id,
          amount: parseFloat(payment.amount),
          paymentDate: payment.payment_date,
          status: payment.status,
          paymentMethod: payment.payment_method,
          referenceNumber: payment.reference_number
        }))
      }
    });

  } catch (error) {
    console.error('Get bill error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get bill'
    });
  }
});

// Create new bill
router.post('/', authenticate, requireKYC, async (req, res) => {
  const { payeeName, accountId, amount, dueDate, frequency, category, autoPay, description } = req.body;

  try {
    // Validate account if provided
    if (accountId) {
      const accountResult = await query(
        'SELECT id FROM accounts WHERE id = $1 AND user_id = $2 AND status = $3',
        [accountId, req.user.id, 'active']
      );

      if (accountResult.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Account not found or not active'
        });
      }
    }

    // Create bill
    const newBillResult = await query(`
      INSERT INTO bills (user_id, payee_name, account_id, amount, due_date, frequency, category, 
                         auto_pay, description, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING id, payee_name, amount, due_date, frequency, category, status, auto_pay, 
                description, created_at
    `, [
      req.user.id, payeeName, accountId, amount, dueDate, frequency, category,
      autoPay || false, description, 'pending'
    ]);

    const newBill = newBillResult.rows[0];

    // Log bill creation
    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      req.user.id,
      'BILL_CREATED',
      'bill',
      newBill.id,
      JSON.stringify({ payeeName, amount, dueDate, frequency, category }),
      req.ip,
      req.get('User-Agent')
    ]);

    // Send notification if due soon
    const daysUntilDue = Math.ceil((new Date(dueDate) - new Date()) / (1000 * 60 * 60 * 24));
    
    if (daysUntilDue <= 7) {
      await query(`
        INSERT INTO notifications (user_id, title, message, type, priority)
        VALUES ($1, $2, $3, $4, $5)
      `, [
        req.user.id,
        'Bill Due Soon',
        `Your bill for ${payeeName} in the amount of $${amount.toFixed(2)} is due in ${daysUntilDue} days.`,
        'bill',
        daysUntilDue <= 3 ? 'high' : 'medium'
      ]);
    }

    res.status(201).json({
      success: true,
      message: 'Bill created successfully',
      data: {
        id: newBill.id,
        payeeName: newBill.payee_name,
        amount: parseFloat(newBill.amount),
        dueDate: newBill.due_date,
        frequency: newBill.frequency,
        category: newBill.category,
        status: newBill.status,
        autoPay: newBill.auto_pay,
        description: newBill.description,
        createdAt: newBill.created_at
      }
    });

  } catch (error) {
    console.error('Create bill error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create bill'
    });
  }
});

// Update bill
router.put('/:id', authenticate, validateUUID('id'), async (req, res) => {
  const { payeeName, accountId, amount, dueDate, frequency, category, autoPay, description } = req.body;

  try {
    // Check if bill exists and belongs to user
    const billResult = await query(
      'SELECT id, status FROM bills WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (billResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Bill not found'
      });
    }

    const bill = billResult.rows[0];

    if (bill.status === 'paid' || bill.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cannot update a paid or cancelled bill'
      });
    }

    // Validate account if provided
    if (accountId) {
      const accountResult = await query(
        'SELECT id FROM accounts WHERE id = $1 AND user_id = $2 AND status = $3',
        [accountId, req.user.id, 'active']
      );

      if (accountResult.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Account not found or not active'
        });
      }
    }

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (payeeName !== undefined) {
      updates.push(`payee_name = $${paramCount++}`);
      values.push(payeeName);
    }
    if (accountId !== undefined) {
      updates.push(`account_id = $${paramCount++}`);
      values.push(accountId);
    }
    if (amount !== undefined) {
      updates.push(`amount = $${paramCount++}`);
      values.push(amount);
    }
    if (dueDate !== undefined) {
      updates.push(`due_date = $${paramCount++}`);
      values.push(dueDate);
    }
    if (frequency !== undefined) {
      updates.push(`frequency = $${paramCount++}`);
      values.push(frequency);
    }
    if (category !== undefined) {
      updates.push(`category = $${paramCount++}`);
      values.push(category);
    }
    if (autoPay !== undefined) {
      updates.push(`auto_pay = $${paramCount++}`);
      values.push(autoPay);
    }
    if (description !== undefined) {
      updates.push(`description = $${paramCount++}`);
      values.push(description);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    updates.push('updated_at = NOW()');
    values.push(req.params.id);

    const updateQuery = `
      UPDATE bills 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, payee_name, amount, due_date, frequency, category, status, auto_pay, updated_at
    `;

    const result = await query(updateQuery, values);
    const updatedBill = result.rows[0];

    res.json({
      success: true,
      message: 'Bill updated successfully',
      data: {
        id: updatedBill.id,
        payeeName: updatedBill.payee_name,
        amount: parseFloat(updatedBill.amount),
        dueDate: updatedBill.due_date,
        frequency: updatedBill.frequency,
        category: updatedBill.category,
        status: updatedBill.status,
        autoPay: updatedBill.auto_pay,
        updatedAt: updatedBill.updated_at
      }
    });

  } catch (error) {
    console.error('Update bill error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update bill'
    });
  }
});

// Pay bill
router.post('/:id/pay', authenticate, validateUUID('id'), validate(schemas.payBill), async (req, res) => {
  const { accountId, amount } = req.body;

  try {
    // Check if bill exists and belongs to user
    const billResult = await query(
      'SELECT id, payee_name, amount, status, auto_pay FROM bills WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (billResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Bill not found'
      });
    }

    const bill = billResult.rows[0];

    if (bill.status === 'paid') {
      return res.status(400).json({
        success: false,
        message: 'Bill is already paid'
      });
    }

    if (amount > parseFloat(bill.amount)) {
      return res.status(400).json({
        success: false,
        message: 'Payment amount cannot exceed bill amount'
      });
    }

    // Check if account exists and belongs to user
    const accountResult = await query(
      'SELECT id, balance, available_balance FROM accounts WHERE id = $1 AND user_id = $2 AND status = $3',
      [accountId, req.user.id, 'active']
    );

    if (accountResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Account not found or not active'
      });
    }

    const account = accountResult.rows[0];

    if (parseFloat(account.available_balance) < amount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient funds in account'
      });
    }

    // Start transaction
    await query('BEGIN');

    try {
      const referenceNumber = 'BP' + Date.now();

      // Create bill payment record
      const paymentResult = await query(`
        INSERT INTO bill_payments (bill_id, amount, payment_date, status, payment_method, reference_number)
        VALUES ($1, $2, NOW(), $3, $4, $5)
        RETURNING id, amount, payment_date, reference_number
      `, [req.params.id, amount, 'completed', 'account_transfer', referenceNumber]);

      // Update bill status
      const newStatus = amount >= parseFloat(bill.amount) ? 'paid' : 'pending';
      await query(
        'UPDATE bills SET status = $1, updated_at = NOW() WHERE id = $2',
        [newStatus, req.params.id]
      );

      // Debit account
      await query(`
        UPDATE accounts 
        SET balance = balance - $1, available_balance = available_balance - $1, updated_at = NOW()
        WHERE id = $2
      `, [amount, accountId]);

      // Create transaction record
      await query(`
        INSERT INTO transactions (from_account_id, amount, type, description, status, reference_number, completed_at)
        VALUES ($1, $2, $3, $4, $5, $6, NOW())
      `, [
        accountId,
        amount,
        'payment',
        `Bill payment - ${bill.payee_name}`,
        'completed',
        referenceNumber
      ]);

      await query('COMMIT');

      // Log payment
      await query(`
        INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        req.user.id,
        'BILL_PAID',
        'bill',
        req.params.id,
        JSON.stringify({ amount, accountId }),
        req.ip,
        req.get('User-Agent')
      ]);

      // Send notification
      await query(`
        INSERT INTO notifications (user_id, title, message, type, priority)
        VALUES ($1, $2, $3, $4, $5)
      `, [
        req.user.id,
        'Bill Payment Processed',
        `Your payment of $${amount.toFixed(2)} to ${bill.payee_name} has been processed successfully. Reference: ${referenceNumber}`,
        'bill',
        'medium'
      ]);

      res.status(201).json({
        success: true,
        message: 'Bill payment processed successfully',
        data: {
          paymentId: paymentResult.rows[0].id,
          amount: parseFloat(paymentResult.rows[0].amount),
          paymentDate: paymentResult.rows[0].payment_date,
          referenceNumber: paymentResult.rows[0].reference_number,
          billStatus: newStatus
        }
      });

    } catch (error) {
      await query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Pay bill error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process bill payment'
    });
  }
});

// Delete/cancel bill
router.delete('/:id', authenticate, validateUUID('id'), async (req, res) => {
  try {
    // Check if bill exists and belongs to user
    const billResult = await query(
      'SELECT id, status FROM bills WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (billResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Bill not found'
      });
    }

    const bill = billResult.rows[0];

    if (bill.status === 'paid') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete a paid bill'
      });
    }

    // Cancel bill
    await query(
      'UPDATE bills SET status = $1, updated_at = NOW() WHERE id = $2',
      ['cancelled', req.params.id]
    );

    // Log bill cancellation
    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, resource_id, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [
      req.user.id,
      'BILL_CANCELLED',
      'bill',
      req.params.id,
      req.ip,
      req.get('User-Agent')
    ]);

    res.json({
      success: true,
      message: 'Bill cancelled successfully'
    });

  } catch (error) {
    console.error('Cancel bill error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel bill'
    });
  }
});

// Get bill categories
router.get('/categories/list', authenticate, async (req, res) => {
  try {
    const categories = [
      'Utilities',
      'Rent/Mortgage',
      'Insurance',
      'Telecommunications',
      'Credit Card',
      'Loan Payment',
      'Subscription',
      'Healthcare',
      'Education',
      'Transportation',
      'Groceries',
      'Entertainment',
      'Other'
    ];

    res.json({
      success: true,
      data: {
        categories
      }
    });

  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get categories'
    });
  }
});

module.exports = router;
