const { query } = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');

class AccountService {
  /**
   * Create a new account for a user
   * @param {string} userId - User ID
   * @param {object} accountData - Account information
   * @returns {object} - Created account
   */
  async createAccount(userId, accountData) {
    const {
      accountTypeId,
      nickname,
      initialDeposit = '0.00'
    } = accountData;

    try {
      // Validate account type exists and is active
      const accountTypeResult = await query(
        'SELECT id, name, code, minimum_balance, monthly_fee FROM account_types WHERE id = $1 AND is_active = true',
        [accountTypeId]
      );

      if (accountTypeResult.rows.length === 0) {
        throw new Error('Invalid account type');
      }

      const accountType = accountTypeResult.rows[0];

      // Validate initial deposit against minimum balance
      const initialDepositNum = parseFloat(initialDeposit);
      const minimumBalance = parseFloat(accountType.minimum_balance);

      if (initialDepositNum < minimumBalance) {
        throw new Error(`Initial deposit must be at least $${minimumBalance.toFixed(2)}`);
      }

      // Generate unique account and routing numbers
      const accountNumber = this.generateAccountNumber();
      const routingNumber = process.env.BANK_ROUTING_NUMBER || '123456789';

      // Start transaction
      await query('BEGIN');

      try {
        // Create account with PENDING approval status
        // Balance starts at 0 - requested_initial_balance stores the requested amount
        // Account becomes active only after admin approval
        const accountResult = await query(
          `INSERT INTO accounts 
           (user_id, account_type_id, account_number, routing_number, nickname, 
            balance, available_balance, requested_initial_balance, 
            status, approval_status, is_primary, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
           RETURNING *`,
          [
            userId,
            accountTypeId,
            accountNumber,
            routingNumber,
            nickname,
            0, // Balance starts at 0 until approved
            0, // Available balance starts at 0 until approved
            initialDeposit, // Store requested initial balance for admin review
            'pending', // Status is pending until approved
            'processing', // Approval status is processing
            false // Not primary by default
          ]
        );

        const account = accountResult.rows[0];

        // DO NOT create initial transaction yet - wait for admin approval
        // Transaction will be created when admin approves the account

        await query('COMMIT');

        // Log account creation
        await this.logAccountAction(userId, account.id, 'CREATE_ACCOUNT', {
          accountType: accountType.name,
          initialDeposit
        });

        return {
          ...account,
          accountType: {
            id: accountType.id,
            name: accountType.name,
            code: accountType.code
          }
        };

      } catch (error) {
        await query('ROLLBACK');
        throw error;
      }

    } catch (error) {
      console.error('Error creating account:', error);
      throw error;
    }
  }

  /**
   * Get all accounts for a user
   * @param {string} userId - User ID
   * @param {object} options - Query options
   * @returns {object} - Accounts with pagination
   */
  async getUserAccounts(userId, options = {}) {
    const {
      page = 1,
      limit = 20,
      includeProcessing = true, // Include pending/processing accounts
      includeClosed = false
    } = options;

    const offset = (page - 1) * limit;

    try {
      // Build status filter - include all accounts for user visibility
      // But clearly mark approval_status so frontend can display appropriately
      let statusCondition = "a.status != 'closed'";
      if (includeClosed) {
        statusCondition = '1=1';
      }

      // Get accounts with pagination - include ALL accounts for user
      // Frontend will display processing accounts differently
      const accountsResult = await query(
        `SELECT a.*, at.name as account_type_name, at.code as account_type_code,
                COUNT(*) OVER() as total_count
         FROM accounts a
         LEFT JOIN account_types at ON a.account_type_id = at.id
         WHERE a.user_id = $1 AND ${statusCondition}
         ORDER BY a.approval_status DESC, a.created_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      );

      const totalCount = accountsResult.rows.length > 0 
        ? parseInt(accountsResult.rows[0].total_count)
        : 0;

      const accounts = accountsResult.rows.map(account => ({
        id: account.id,
        accountNumber: account.account_number,
        routingNumber: account.routing_number,
        nickname: account.nickname,
        balance: parseFloat(account.balance) || 0,
        availableBalance: parseFloat(account.available_balance) || 0,
        requestedInitialBalance: parseFloat(account.requested_initial_balance) || 0,
        status: account.status,
        approvalStatus: account.approval_status || 'approved', // processing, approved, rejected
        isPrimary: account.is_primary,
        approvalNotes: account.approval_notes,
        approvedAt: account.approved_at,
        rejectedAt: account.rejected_at,
        accountType: {
          id: account.account_type_id,
          name: account.account_type_name,
          code: account.account_type_code
        },
        createdAt: account.created_at,
        updatedAt: account.updated_at
      }));

      return {
        accounts,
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
      console.error('Error getting user accounts:', error);
      throw error;
    }
  }

  /**
   * Get account by ID
   * @param {string} userId - User ID
   * @param {string} accountId - Account ID
   * @returns {object} - Account details
   */
  async getAccountById(userId, accountId) {
    try {
      const result = await query(
        `SELECT a.*, at.name as account_type_name, at.code as account_type_code,
                at.description as account_type_description, at.interest_rate
         FROM accounts a
         LEFT JOIN account_types at ON a.account_type_id = at.id
         WHERE a.id = $1 AND a.user_id = $2`,
        [accountId, userId]
      );

      if (result.rows.length === 0) {
        throw new Error('Account not found');
      }

      const account = result.rows[0];

      return {
        id: account.id,
        accountNumber: account.account_number,
        routingNumber: account.routing_number,
        nickname: account.nickname,
        balance: account.balance,
        availableBalance: account.available_balance,
        status: account.status,
        isPrimary: account.is_primary,
        accountType: {
          id: account.account_type_id,
          name: account.account_type_name,
          code: account.account_type_code,
          description: account.account_type_description,
          interestRate: account.interest_rate
        },
        createdAt: account.created_at,
        updatedAt: account.updated_at
      };

    } catch (error) {
      console.error('Error getting account by ID:', error);
      throw error;
    }
  }

  /**
   * Update account details
   * @param {string} userId - User ID
   * @param {string} accountId - Account ID
   * @param {object} updateData - Data to update
   * @returns {object} - Updated account
   */
  async updateAccount(userId, accountId, updateData) {
    const { nickname, isPrimary } = updateData;

    try {
      // Verify account belongs to user
      const accountResult = await query(
        'SELECT id, is_primary FROM accounts WHERE id = $1 AND user_id = $2',
        [accountId, userId]
      );

      if (accountResult.rows.length === 0) {
        throw new Error('Account not found');
      }

      const currentAccount = accountResult.rows[0];

      // If setting as primary, unset other primary accounts
      if (isPrimary && !currentAccount.is_primary) {
        await query(
          'UPDATE accounts SET is_primary = false WHERE user_id = $1 AND id != $2',
          [userId, accountId]
        );
      }

      // Update account
      const updateFields = [];
      const updateValues = [];
      let paramIndex = 1;

      if (nickname !== undefined) {
        updateFields.push(`nickname = $${paramIndex++}`);
        updateValues.push(nickname);
      }

      if (isPrimary !== undefined) {
        updateFields.push(`is_primary = $${paramIndex++}`);
        updateValues.push(isPrimary);
      }

      if (updateFields.length === 0) {
        throw new Error('No fields to update');
      }

      updateFields.push(`updated_at = NOW()`);
      updateValues.push(accountId);

      const updateQuery = `
        UPDATE accounts 
        SET ${updateFields.join(', ')}
        WHERE id = $${paramIndex}
        RETURNING *
      `;

      const result = await query(updateQuery, updateValues);
      const updatedAccount = result.rows[0];

      // Log account update
      await this.logAccountAction(userId, accountId, 'UPDATE_ACCOUNT', updateData);

      return updatedAccount;

    } catch (error) {
      console.error('Error updating account:', error);
      throw error;
    }
  }

  /**
   * Close an account
   * @param {string} userId - User ID
   * @param {string} accountId - Account ID
   * @param {string} reason - Closure reason
   * @returns {object} - Closed account
   */
  async closeAccount(userId, accountId, reason = 'User requested') {
    try {
      // Verify account belongs to user and is active
      const accountResult = await query(
        'SELECT id, balance, is_primary FROM accounts WHERE id = $1 AND user_id = $2 AND status = $3',
        [accountId, userId, 'active']
      );

      if (accountResult.rows.length === 0) {
        throw new Error('Account not found or already closed');
      }

      const account = accountResult.rows[0];

      // Check if account has zero balance
      if (parseFloat(account.balance) !== 0) {
        throw new Error('Account must have zero balance to close');
      }

      // Don't allow closing primary account if user has other active accounts
      if (account.is_primary) {
        const otherAccountsResult = await query(
          'SELECT COUNT(*) as count FROM accounts WHERE user_id = $1 AND id != $2 AND status = $3',
          [userId, accountId, 'active']
        );

        if (parseInt(otherAccountsResult.rows[0].count) > 0) {
          throw new Error('Cannot close primary account. Set another account as primary first.');
        }
      }

      // Close account
      const result = await query(
        `UPDATE accounts 
         SET status = 'closed', updated_at = NOW(), closed_at = NOW(), closure_reason = $1
         WHERE id = $2
         RETURNING *`,
        [reason, accountId]
      );

      // Log account closure
      await this.logAccountAction(userId, accountId, 'CLOSE_ACCOUNT', { reason });

      return result.rows[0];

    } catch (error) {
      console.error('Error closing account:', error);
      throw error;
    }
  }

  /**
   * Freeze an account
   * @param {string} userId - User ID
   * @param {string} accountId - Account ID
   * @param {string} reason - Freeze reason
   * @returns {object} - Frozen account
   */
  async freezeAccount(userId, accountId, reason = 'Security hold') {
    try {
      // Verify account belongs to user and is active
      const accountResult = await query(
        'SELECT id FROM accounts WHERE id = $1 AND user_id = $2 AND status = $3',
        [accountId, userId, 'active']
      );

      if (accountResult.rows.length === 0) {
        throw new Error('Account not found or not active');
      }

      // Freeze account
      const result = await query(
        `UPDATE accounts 
         SET status = 'frozen', updated_at = NOW(), frozen_at = NOW(), freeze_reason = $1
         WHERE id = $2
         RETURNING *`,
        [reason, accountId]
      );

      // Log account freeze
      await this.logAccountAction(userId, accountId, 'FREEZE_ACCOUNT', { reason });

      return result.rows[0];

    } catch (error) {
      console.error('Error freezing account:', error);
      throw error;
    }
  }

  /**
   * Unfreeze an account
   * @param {string} userId - User ID
   * @param {string} accountId - Account ID
   * @returns {object} - Unfrozen account
   */
  async unfreezeAccount(userId, accountId) {
    try {
      // Verify account belongs to user and is frozen
      const accountResult = await query(
        'SELECT id FROM accounts WHERE id = $1 AND user_id = $2 AND status = $3',
        [accountId, userId, 'frozen']
      );

      if (accountResult.rows.length === 0) {
        throw new Error('Account not found or not frozen');
      }

      // Unfreeze account
      const result = await query(
        `UPDATE accounts 
         SET status = 'active', updated_at = NOW(), frozen_at = NULL, freeze_reason = NULL
         WHERE id = $1
         RETURNING *`,
        [accountId]
      );

      // Log account unfreeze
      await this.logAccountAction(userId, accountId, 'UNFREEZE_ACCOUNT', {});

      return result.rows[0];

    } catch (error) {
      console.error('Error unfreezing account:', error);
      throw error;
    }
  }

  /**
   * Get account balance
   * @param {string} userId - User ID
   * @param {string} accountId - Account ID
   * @returns {object} - Balance information
   */
  async getAccountBalance(userId, accountId) {
    try {
      const result = await query(
        `SELECT balance, available_balance, updated_at
         FROM accounts 
         WHERE id = $1 AND user_id = $2`,
        [accountId, userId]
      );

      if (result.rows.length === 0) {
        throw new Error('Account not found');
      }

      const account = result.rows[0];

      return {
        balance: account.balance,
        availableBalance: account.available_balance,
        lastUpdated: account.updated_at
      };

    } catch (error) {
      console.error('Error getting account balance:', error);
      throw error;
    }
  }

  /**
   * Get account statement
   * @param {string} userId - User ID
   * @param {string} accountId - Account ID
   * @param {object} options - Statement options
   * @returns {object} - Account statement
   */
  async getAccountStatement(userId, accountId, options = {}) {
    const {
      startDate,
      endDate,
      page = 1,
      limit = 50
    } = options;

    const offset = (page - 1) * limit;

    try {
      // Verify account belongs to user
      const accountResult = await query(
        `SELECT a.*, at.name as account_type_name
         FROM accounts a
         LEFT JOIN account_types at ON a.account_type_id = at.id
         WHERE a.id = $1 AND a.user_id = $2`,
        [accountId, userId]
      );

      if (accountResult.rows.length === 0) {
        throw new Error('Account not found');
      }

      const account = accountResult.rows[0];

      // Get transactions
      let transactionsQuery = `
        SELECT id, type, amount, currency, description, status, reference_number, created_at
        FROM transactions 
        WHERE account_id = $1
      `;
      let queryParams = [accountId];
      let paramIndex = 2;

      if (startDate) {
        transactionsQuery += ` AND created_at >= $${paramIndex++}`;
        queryParams.push(startDate);
      }

      if (endDate) {
        transactionsQuery += ` AND created_at <= $${paramIndex++}`;
        queryParams.push(endDate);
      }

      transactionsQuery += `
        ORDER BY created_at DESC
        LIMIT $${paramIndex++} OFFSET $${paramIndex++}
      `;
      queryParams.push(limit, offset);

      const transactionsResult = await query(transactionsQuery, queryParams);

      // Get summary statistics
      const summaryQuery = `
        SELECT 
          COUNT(*) as total_transactions,
          COALESCE(SUM(CASE WHEN type = 'deposit' THEN amount ELSE 0 END), 0) as total_deposits,
          COALESCE(SUM(CASE WHEN type = 'withdrawal' OR type = 'transfer' THEN amount ELSE 0 END), 0) as total_withdrawals
        FROM transactions 
        WHERE account_id = $1 AND status = 'completed'
      `;
      const summaryParams = [accountId];

      if (startDate) {
        summaryQuery += ` AND created_at >= $${paramIndex++}`;
        summaryParams.push(startDate);
      }

      if (endDate) {
        summaryQuery += ` AND created_at <= $${paramIndex++}`;
        summaryParams.push(endDate);
      }

      const summaryResult = await query(summaryQuery, summaryParams);

      return {
        account: {
          id: account.id,
          accountNumber: account.account_number,
          nickname: account.nickname,
          accountType: account.account_type_name,
          balance: account.balance,
          availableBalance: account.available_balance
        },
        period: {
          startDate,
          endDate
        },
        summary: summaryResult.rows[0],
        transactions: transactionsResult.rows,
        generatedAt: new Date().toISOString()
      };

    } catch (error) {
      console.error('Error getting account statement:', error);
      throw error;
    }
  }

  /**
   * Generate unique account number
   * @returns {string} - Account number
   */
  generateAccountNumber() {
    const prefix = 'BS';
    const random = Math.random().toString().substr(2, 8);
    const checkDigit = this.calculateCheckDigit(prefix + random);
    return `${prefix}${random}${checkDigit}`;
  }

  /**
   * Generate unique reference number
   * @returns {string} - Reference number
   */
  generateReferenceNumber() {
    return `TXN${Date.now()}${Math.random().toString().substr(2, 4)}`;
  }

  /**
   * Calculate check digit for account number
   * @param {string} number - Account number without check digit
   * @returns {string} - Check digit
   */
  calculateCheckDigit(number) {
    // Simple modulo 10 check digit calculation
    let sum = 0;
    for (let i = 0; i < number.length; i++) {
      sum += parseInt(number[i]) * (i % 2 + 1);
    }
    return (10 - (sum % 10)) % 10;
  }

  /**
   * Log account action for audit purposes
   * @param {string} userId - User ID
   * @param {string} accountId - Account ID
   * @param {string} action - Action performed
   * @param {object} details - Action details
   */
  async logAccountAction(userId, accountId, action, details = {}) {
    try {
      await query(
        `INSERT INTO audit_logs (action, resource_type, resource_id, user_id, new_values, created_at)
         VALUES ($1, 'account', $2, $3, $4, NOW())`,
        [action, accountId, userId, JSON.stringify(details)]
      );
    } catch (error) {
      console.error('Error logging account action:', error);
    }
  }
}

module.exports = new AccountService();
