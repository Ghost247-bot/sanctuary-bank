const { query } = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const accountService = require('./accountService');

class TransactionService {
  /**
   * Process a transaction between accounts
   * @param {string} userId - User ID
   * @param {object} transactionData - Transaction details
   * @returns {object} - Processed transaction
   */
  async processTransaction(userId, transactionData) {
    const {
      fromAccountId,
      toAccountId,
      amount,
      description,
      currency = 'USD',
      scheduledFor = null
    } = transactionData;

    const client = await query.getClient();

    try {
      await client.query('BEGIN');

      // Validate accounts belong to user (for from account) and exist
      const fromAccountResult = await client.query(
        'SELECT * FROM accounts WHERE id = $1 AND user_id = $2 AND status = $3',
        [fromAccountId, userId, 'active']
      );

      if (fromAccountResult.rows.length === 0) {
        throw new Error('Source account not found or inactive');
      }

      const fromAccount = fromAccountResult.rows[0];

      // Validate to account exists and is active
      const toAccountResult = await client.query(
        'SELECT * FROM accounts WHERE id = $1 AND status = $2',
        [toAccountId, 'active']
      );

      if (toAccountResult.rows.length === 0) {
        throw new Error('Destination account not found or inactive');
      }

      const toAccount = toAccountResult.rows[0];

      // Validate amount
      const amountNum = parseFloat(amount);
      if (amountNum <= 0) {
        throw new Error('Transaction amount must be positive');
      }

      if (amountNum > parseFloat(fromAccount.available_balance)) {
        throw new Error('Insufficient funds');
      }

      // Risk assessment
      const riskScore = await this.assessTransactionRisk(userId, {
        amount: amountNum,
        fromAccount: fromAccount.account_number,
        toAccount: toAccount.account_number,
        description
      });

      if (riskScore > 80) {
        throw new Error('Transaction flagged for high risk');
      }

      // Calculate fees
      const fee = await this.calculateTransactionFee(userId, {
        amount: amountNum,
        type: fromAccount.user_id === toAccount.user_id ? 'internal_transfer' : 'external_transfer'
      });

      const totalAmount = amountNum + fee;

      // Check if user has enough balance including fees
      if (totalAmount > parseFloat(fromAccount.available_balance)) {
        throw new Error('Insufficient funds including transaction fees');
      }

      // Create transaction record
      const referenceNumber = accountService.generateReferenceNumber();
      const transactionId = uuidv4();

      const transactionResult = await client.query(
        `INSERT INTO transactions 
         (id, user_id, account_id, to_account_id, type, amount, currency, fee, 
          description, status, reference_number, risk_score, scheduled_for, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())
         RETURNING *`,
        [
          transactionId,
          userId,
          fromAccountId,
          toAccountId,
          'transfer',
          amountNum,
          currency,
          fee,
          description,
          scheduledFor ? 'scheduled' : 'pending',
          referenceNumber,
          riskScore,
          scheduledFor
        ]
      );

      const transaction = transactionResult.rows[0];

      // If not scheduled, process immediately
      if (!scheduledFor) {
        await this.executeTransaction(client, transaction, fromAccount, toAccount);
      }

      await client.query('COMMIT');

      // Send notifications
      await this.sendTransactionNotifications(userId, transaction);

      // Log transaction for audit
      await this.logTransactionAction(userId, transactionId, 'CREATE_TRANSACTION', {
        amount: amountNum,
        fromAccount: fromAccount.account_number,
        toAccount: toAccount.account_number,
        riskScore
      });

      return transaction;

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error processing transaction:', error);
      throw error;
    }
  }

  /**
   * Execute a transaction (update account balances)
   * @param {object} client - Database client
   * @param {object} transaction - Transaction record
   * @param {object} fromAccount - Source account
   * @param {object} toAccount - Destination account
   */
  async executeTransaction(client, transaction, fromAccount, toAccount) {
    const totalAmount = parseFloat(transaction.amount) + parseFloat(transaction.fee);

    // Update source account
    await client.query(
      `UPDATE accounts 
       SET balance = balance - $1, available_balance = available_balance - $1, updated_at = NOW()
       WHERE id = $2`,
      [totalAmount, fromAccount.id]
    );

    // Update destination account
    await client.query(
      `UPDATE accounts 
       SET balance = balance + $1, available_balance = available_balance + $1, updated_at = NOW()
       WHERE id = $2`,
      [transaction.amount, toAccount.id]
    );

    // Update transaction status
    await client.query(
      `UPDATE transactions 
       SET status = 'completed', completed_at = NOW(), updated_at = NOW()
       WHERE id = $1`,
      [transaction.id]
    );

    // Create corresponding transaction for destination account
    await client.query(
      `INSERT INTO transactions 
       (user_id, account_id, from_account_id, type, amount, currency, description, 
        status, reference_number, related_transaction_id, created_at, updated_at)
       VALUES ($1, $2, $3, 'transfer_received', $4, $5, $6, 'completed', $7, $8, NOW(), NOW())`,
      [
        toAccount.user_id,
        toAccount.id,
        fromAccount.id,
        transaction.amount,
        transaction.currency,
        `Transfer from ${fromAccount.account_number}`,
        transaction.reference_number,
        transaction.id
      ]
    );
  }

  /**
   * Get transaction history for an account
   * @param {string} userId - User ID
   * @param {string} accountId - Account ID
   * @param {object} options - Query options
   * @returns {object} - Transactions with pagination
   */
  async getTransactionHistory(userId, accountId, options = {}) {
    const {
      page = 1,
      limit = 20,
      type = null,
      status = null,
      startDate = null,
      endDate = null
    } = options;

    const offset = (page - 1) * limit;

    try {
      // Verify account belongs to user
      const accountResult = await query(
        'SELECT id FROM accounts WHERE id = $1 AND user_id = $2',
        [accountId, userId]
      );

      if (accountResult.rows.length === 0) {
        throw new Error('Account not found');
      }

      // Build query
      let queryText = `
        SELECT t.*, 
               fa.account_number as from_account_number,
               ta.account_number as to_account_number,
               COUNT(*) OVER() as total_count
        FROM transactions t
        LEFT JOIN accounts fa ON t.from_account_id = fa.id
        LEFT JOIN accounts ta ON t.to_account_id = ta.id
        WHERE t.account_id = $1
      `;
      let queryParams = [accountId];
      let paramIndex = 2;

      // Add filters
      if (type) {
        queryText += ` AND t.type = $${paramIndex++}`;
        queryParams.push(type);
      }

      if (status) {
        queryText += ` AND t.status = $${paramIndex++}`;
        queryParams.push(status);
      }

      if (startDate) {
        queryText += ` AND t.created_at >= $${paramIndex++}`;
        queryParams.push(startDate);
      }

      if (endDate) {
        queryText += ` AND t.created_at <= $${paramIndex++}`;
        queryParams.push(endDate);
      }

      queryText += `
        ORDER BY t.created_at DESC
        LIMIT $${paramIndex++} OFFSET $${paramIndex++}
      `;
      queryParams.push(limit, offset);

      const result = await query(queryText, queryParams);

      const totalCount = result.rows.length > 0 
        ? parseInt(result.rows[0].total_count)
        : 0;

      const transactions = result.rows.map(row => ({
        id: row.id,
        type: row.type,
        amount: row.amount,
        currency: row.currency,
        fee: row.fee,
        description: row.description,
        status: row.status,
        referenceNumber: row.reference_number,
        riskScore: row.risk_score,
        fromAccount: row.from_account_number,
        toAccount: row.to_account_number,
        scheduledFor: row.scheduled_for,
        completedAt: row.completed_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }));

      return {
        transactions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit),
          hasNext: page * limit < totalCount,
          hasPrev: page > 1
        }
      };

    } catch (error) {
      console.error('Error getting transaction history:', error);
      throw error;
    }
  }

  /**
   * Get transaction by ID
   * @param {string} userId - User ID
   * @param {string} transactionId - Transaction ID
   * @returns {object} - Transaction details
   */
  async getTransactionById(userId, transactionId) {
    try {
      const result = await query(
        `SELECT t.*, 
                fa.account_number as from_account_number,
                fa.user_id as from_user_id,
                ta.account_number as to_account_number,
                ta.user_id as to_user_id
         FROM transactions t
         LEFT JOIN accounts fa ON t.from_account_id = fa.id
         LEFT JOIN accounts ta ON t.to_account_id = ta.id
         WHERE t.id = $1 AND t.user_id = $2`,
        [transactionId, userId]
      );

      if (result.rows.length === 0) {
        throw new Error('Transaction not found');
      }

      const transaction = result.rows[0];

      return {
        id: transaction.id,
        type: transaction.type,
        amount: transaction.amount,
        currency: transaction.currency,
        fee: transaction.fee,
        description: transaction.description,
        status: transaction.status,
        referenceNumber: transaction.reference_number,
        riskScore: transaction.risk_score,
        fromAccount: {
          accountNumber: transaction.from_account_number,
          isOwn: transaction.from_user_id === userId
        },
        toAccount: {
          accountNumber: transaction.to_account_number,
          isOwn: transaction.to_user_id === userId
        },
        scheduledFor: transaction.scheduled_for,
        completedAt: transaction.completed_at,
        createdAt: transaction.created_at,
        updatedAt: transaction.updated_at
      };

    } catch (error) {
      console.error('Error getting transaction by ID:', error);
      throw error;
    }
  }

  /**
   * Reverse a transaction
   * @param {string} userId - User ID
   * @param {string} transactionId - Transaction ID
   * @param {string} reason - Reversal reason
   * @returns {object} - Reversed transaction
   */
  async reverseTransaction(userId, transactionId, reason) {
    const client = await query.getClient();

    try {
      await client.query('BEGIN');

      // Get original transaction
      const transactionResult = await client.query(
        `SELECT * FROM transactions 
         WHERE id = $1 AND user_id = $2 AND status = 'completed'`,
        [transactionId, userId]
      );

      if (transactionResult.rows.length === 0) {
        throw new Error('Transaction not found or not completed');
      }

      const originalTransaction = transactionResult.rows[0];

      // Check if transaction can be reversed (e.g., within 24 hours)
      const hoursSinceCompletion = (Date.now() - new Date(originalTransaction.completed_at)) / (1000 * 60 * 60);
      if (hoursSinceCompletion > 24) {
        throw new Error('Transaction cannot be reversed after 24 hours');
      }

      // Get accounts
      const fromAccountResult = await client.query(
        'SELECT * FROM accounts WHERE id = $1',
        [originalTransaction.from_account_id]
      );

      const toAccountResult = await client.query(
        'SELECT * FROM accounts WHERE id = $1',
        [originalTransaction.to_account_id]
      );

      const fromAccount = fromAccountResult.rows[0];
      const toAccount = toAccountResult.rows[0];

      // Create reversal transaction
      const reversalReference = `REV${originalTransaction.reference_number}`;
      const totalAmount = parseFloat(originalTransaction.amount) + parseFloat(originalTransaction.fee);

      // Reverse the amounts
      await client.query(
        `UPDATE accounts 
         SET balance = balance + $1, available_balance = available_balance + $1, updated_at = NOW()
         WHERE id = $2`,
        [totalAmount, fromAccount.id]
      );

      await client.query(
        `UPDATE accounts 
         SET balance = balance - $1, available_balance = available_balance - $1, updated_at = NOW()
         WHERE id = $2`,
        [originalTransaction.amount, toAccount.id]
      );

      // Create reversal transaction record
      await client.query(
        `INSERT INTO transactions 
         (user_id, account_id, to_account_id, type, amount, currency, fee, 
          description, status, reference_number, related_transaction_id, created_at, updated_at)
         VALUES ($1, $2, $3, 'reversal', $4, $5, $6, $7, 'completed', $8, $9, NOW(), NOW())`,
        [
          userId,
          originalTransaction.to_account_id,
          originalTransaction.from_account_id,
          originalTransaction.amount,
          originalTransaction.currency,
          0, // No fee for reversals
          `Reversal: ${originalTransaction.description}`,
          reversalReference,
          originalTransaction.id
        ]
      );

      // Update original transaction status
      await client.query(
        `UPDATE transactions 
         SET status = 'reversed', updated_at = NOW()
         WHERE id = $1`,
        [originalTransaction.id]
      );

      await client.query('COMMIT');

      // Log reversal
      await this.logTransactionAction(userId, transactionId, 'REVERSE_TRANSACTION', {
        reason,
        originalAmount: originalTransaction.amount,
        reversalReference
      });

      return {
        originalTransaction: originalTransaction.id,
        reversalReference,
        status: 'reversed',
        reason
      };

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error reversing transaction:', error);
      throw error;
    }
  }

  /**
   * Assess transaction risk
   * @param {string} userId - User ID
   * @param {object} transactionData - Transaction data
   * @returns {number} - Risk score (0-100)
   */
  async assessTransactionRisk(userId, transactionData) {
    let riskScore = 0;

    try {
      // Get user's risk profile
      const userResult = await query(
        'SELECT risk_score, kyc_status FROM users WHERE id = $1',
        [userId]
      );

      const user = userResult.rows[0];

      // Base risk from user profile
      if (user.risk_score) {
        riskScore += user.risk_score * 0.3;
      }

      // KYC status impact
      if (user.kyc_status !== 'verified') {
        riskScore += 20;
      }

      // Amount-based risk
      const amount = transactionData.amount;
      if (amount > 10000) {
        riskScore += 30;
      } else if (amount > 5000) {
        riskScore += 15;
      } else if (amount > 1000) {
        riskScore += 5;
      }

      // Transaction frequency risk
      const recentTransactionsResult = await query(
        `SELECT COUNT(*) as count 
         FROM transactions 
         WHERE user_id = $1 AND created_at > NOW() - INTERVAL '24 hours'`,
        [userId]
      );

      const recentCount = parseInt(recentTransactionsResult.rows[0].count);
      if (recentCount > 20) {
        riskScore += 25;
      } else if (recentCount > 10) {
        riskScore += 10;
      }

      // New account risk
      const accountAgeResult = await query(
        `SELECT EXTRACT(EPOCH FROM (NOW() - created_at)) / 86400 as days_old
         FROM accounts 
         WHERE id = $1`,
        [transactionData.fromAccount]
      );

      const accountAge = parseFloat(accountAgeResult.rows[0].days_old);
      if (accountAge < 7) {
        riskScore += 15;
      } else if (accountAge < 30) {
        riskScore += 5;
      }

      // Unusual transaction pattern risk
      const avgTransactionResult = await query(
        `SELECT AVG(amount) as avg_amount
         FROM transactions 
         WHERE user_id = $1 AND status = 'completed' AND created_at > NOW() - INTERVAL '30 days'`,
        [userId]
      );

      if (avgTransactionResult.rows[0].avg_amount) {
        const avgAmount = parseFloat(avgTransactionResult.rows[0].avg_amount);
        if (amount > avgAmount * 5) {
          riskScore += 20;
        } else if (amount > avgAmount * 2) {
          riskScore += 10;
        }
      }

      return Math.min(riskScore, 100);

    } catch (error) {
      console.error('Error assessing transaction risk:', error);
      return 50; // Default medium risk on error
    }
  }

  /**
   * Calculate transaction fee
   * @param {string} userId - User ID
   * @param {object} transactionData - Transaction data
   * @returns {number} - Fee amount
   */
  async calculateTransactionFee(userId, transactionData) {
    const { amount, type } = transactionData;

    try {
      // Get user's account tier
      const userResult = await query(
        `SELECT u.risk_score, ur.name as role_name
         FROM users u
         LEFT JOIN user_roles ur ON u.role_id = ur.id
         WHERE u.id = $1`,
        [userId]
      );

      const user = userResult.rows[0];

      // Base fee structure
      let fee = 0;

      if (type === 'external_transfer') {
        // External transfers have fees
        if (amount > 10000) {
          fee = 25; // $25 for large transfers
        } else if (amount > 1000) {
          fee = 10; // $10 for medium transfers
        } else {
          fee = 2; // $2 for small transfers
        }
      }

      // Premium users get fee discounts
      if (user.role_name === 'premium' || user.role_name === 'admin') {
        fee = 0; // No fees for premium users
      } else if (user.role_name === 'manager') {
        fee *= 0.5; // 50% discount for managers
      }

      // Low-risk users get small discount
      if (user.risk_score < 20) {
        fee *= 0.9; // 10% discount
      }

      return Math.round(fee * 100) / 100; // Round to 2 decimal places

    } catch (error) {
      console.error('Error calculating transaction fee:', error);
      return 2; // Default fee
    }
  }

  /**
   * Send transaction notifications
   * @param {string} userId - User ID
   * @param {object} transaction - Transaction data
   */
  async sendTransactionNotifications(userId, transaction) {
    try {
      // Create notification record
      await query(
        `INSERT INTO notifications 
         (user_id, type, title, message, data, is_read, created_at)
         VALUES ($1, 'transaction', 'Transaction Processed', $2, $3, false, NOW())`,
        [
          userId,
          `Your ${transaction.type} of $${transaction.amount} has been ${transaction.status}.`,
          JSON.stringify({
            transactionId: transaction.id,
            amount: transaction.amount,
            type: transaction.type,
            status: transaction.status,
            referenceNumber: transaction.reference_number
          })
        ]
      );

      // In a real implementation, you would also send email/SMS here
      console.log(`Transaction notification sent to user ${userId} for transaction ${transaction.id}`);

    } catch (error) {
      console.error('Error sending transaction notification:', error);
    }
  }

  /**
   * Log transaction action for audit purposes
   * @param {string} userId - User ID
   * @param {string} transactionId - Transaction ID
   * @param {string} action - Action performed
   * @param {object} details - Action details
   */
  async logTransactionAction(userId, transactionId, action, details = {}) {
    try {
      await query(
        `INSERT INTO audit_logs (action, resource_type, resource_id, user_id, new_values, created_at)
         VALUES ($1, 'transaction', $2, $3, $4, NOW())`,
        [action, transactionId, userId, JSON.stringify(details)]
      );
    } catch (error) {
      console.error('Error logging transaction action:', error);
    }
  }

  /**
   * Process scheduled transactions
   * This would typically be run by a cron job
   */
  async processScheduledTransactions() {
    try {
      const scheduledTransactionsResult = await query(
        `SELECT t.*, fa.user_id as from_user_id
         FROM transactions t
         JOIN accounts fa ON t.from_account_id = fa.id
         WHERE t.status = 'scheduled' AND t.scheduled_for <= NOW()`
      );

      for (const transaction of scheduledTransactionsResult.rows) {
        try {
          const client = await query.getClient();
          await client.query('BEGIN');

          // Get account details
          const fromAccountResult = await client.query(
            'SELECT * FROM accounts WHERE id = $1 AND status = $2',
            [transaction.from_account_id, 'active']
          );

          const toAccountResult = await client.query(
            'SELECT * FROM accounts WHERE id = $1 AND status = $2',
            [transaction.to_account_id, 'active']
          );

          if (fromAccountResult.rows.length === 0 || toAccountResult.rows.length === 0) {
            // Mark as failed if accounts are no longer active
            await client.query(
              `UPDATE transactions 
               SET status = 'failed', updated_at = NOW()
               WHERE id = $1`,
              [transaction.id]
            );
            await client.query('COMMIT');
            continue;
          }

          const fromAccount = fromAccountResult.rows[0];
          const toAccount = toAccountResult.rows[0];

          // Check if still sufficient funds
          const totalAmount = parseFloat(transaction.amount) + parseFloat(transaction.fee);
          if (totalAmount > parseFloat(fromAccount.available_balance)) {
            // Mark as failed if insufficient funds
            await client.query(
              `UPDATE transactions 
               SET status = 'failed', updated_at = NOW()
               WHERE id = $1`,
              [transaction.id]
            );
            await client.query('COMMIT');
            continue;
          }

          // Execute the transaction
          await this.executeTransaction(client, transaction, fromAccount, toAccount);
          await client.query('COMMIT');

          console.log(`Processed scheduled transaction ${transaction.id}`);

        } catch (error) {
          console.error(`Error processing scheduled transaction ${transaction.id}:`, error);
        }
      }

    } catch (error) {
      console.error('Error processing scheduled transactions:', error);
    }
  }
}

module.exports = new TransactionService();
