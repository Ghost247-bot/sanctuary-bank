const { query } = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');

class CardService {
  /**
   * Issue a new card for an account
   * @param {string} userId - User ID
   * @param {object} cardData - Card information
   * @returns {object} - Created card
   */
  async issueCard(userId, cardData) {
    const {
      accountId,
      cardType = 'debit',
      cardholderName,
      design = 'default'
    } = cardData;

    const client = await query.getClient();

    try {
      await client.query('BEGIN');

      // Verify account belongs to user and is active
      const accountResult = await client.query(
        'SELECT id, user_id FROM accounts WHERE id = $1 AND user_id = $2 AND status = $3',
        [accountId, userId, 'active']
      );

      if (accountResult.rows.length === 0) {
        throw new Error('Account not found or inactive');
      }

      // Check user's existing cards
      const existingCardsResult = await client.query(
        'SELECT COUNT(*) as count FROM cards WHERE user_id = $1 AND status IN ($2, $3)',
        [userId, 'active', 'frozen']
      );

      const cardCount = parseInt(existingCardsResult.rows[0].count);
      const maxCards = await this.getMaxCardsForUser(userId);

      if (cardCount >= maxCards) {
        throw new Error(`Maximum number of cards (${maxCards}) reached`);
      }

      // Generate card details
      const cardNumber = this.generateCardNumber();
      const cvv = this.generateCVV();
      const expiryDate = this.generateExpiryDate();
      const pin = this.generatePIN();
      const last4Digits = cardNumber.slice(-4);

      // Hash sensitive data
      const hashedPIN = crypto.createHash('sha256').update(pin).digest('hex');
      const hashedCVV = crypto.createHash('sha256').update(cvv).digest('hex');

      // Create card record
      const cardResult = await client.query(
        `INSERT INTO cards 
         (user_id, account_id, card_type, card_number, last4_digits, cvv_hash, pin_hash, 
          expiry_date, cardholder_name, design, status, issued_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'issued', NOW(), NOW(), NOW())
         RETURNING *`,
        [
          userId,
          accountId,
          cardType,
          cardNumber,
          last4Digits,
          hashedCVV,
          hashedPIN,
          expiryDate,
          cardholderName,
          design
        ]
      );

      const card = cardResult.rows[0];

      // Log card issuance
      await this.logCardAction(userId, card.id, 'ISSUE_CARD', {
        cardType,
        last4Digits,
        expiryDate
      });

      await client.query('COMMIT');

      // Return card without sensitive data
      const safeCard = {
        ...card,
        cardNumber: `****-****-****-${last4Digits}`,
        cvvHash: undefined,
        pinHash: undefined
      };

      // In a real implementation, you would send the PIN and CVV via secure channels
      console.log(`Card issued for user ${userId}. PIN: ${pin}, CVV: ${cvv}`);

      return safeCard;

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error issuing card:', error);
      throw error;
    }
  }

  /**
   * Get user's cards
   * @param {string} userId - User ID
   * @param {object} options - Query options
   * @returns {object} - Cards with pagination
   */
  async getUserCards(userId, options = {}) {
    const {
      page = 1,
      limit = 20,
      status = null,
      cardType = null
    } = options;

    const offset = (page - 1) * limit;

    try {
      let queryText = `
        SELECT c.*, a.account_number, a.nickname as account_nickname,
               COUNT(*) OVER() as total_count
        FROM cards c
        LEFT JOIN accounts a ON c.account_id = a.id
        WHERE c.user_id = $1
      `;
      let queryParams = [userId];
      let paramIndex = 2;

      if (status) {
        queryText += ` AND c.status = $${paramIndex++}`;
        queryParams.push(status);
      }

      if (cardType) {
        queryText += ` AND c.card_type = $${paramIndex++}`;
        queryParams.push(cardType);
      }

      queryText += `
        ORDER BY c.created_at DESC
        LIMIT $${paramIndex++} OFFSET $${paramIndex++}
      `;
      queryParams.push(limit, offset);

      const result = await query(queryText, queryParams);

      const totalCount = result.rows.length > 0 
        ? parseInt(result.rows[0].total_count)
        : 0;

      const cards = result.rows.map(card => ({
        id: card.id,
        cardType: card.card_type,
        cardNumber: `****-****-****-${card.last4_digits}`,
        last4Digits: card.last4_digits,
        expiryDate: card.expiry_date,
        cardholderName: card.cardholder_name,
        design: card.design,
        status: card.status,
        isFrozen: card.status === 'frozen',
        isExpired: this.isCardExpired(card.expiry_date),
        dailyLimit: card.daily_limit,
        monthlyLimit: card.monthly_limit,
        currentDailySpent: card.current_daily_spent,
        currentMonthlySpent: card.current_monthly_spent,
        account: {
          id: card.account_id,
          accountNumber: card.account_number,
          nickname: card.account_nickname
        },
        issuedAt: card.issued_at,
        activatedAt: card.activated_at,
        lastUsedAt: card.last_used_at,
        createdAt: card.created_at,
        updatedAt: card.updated_at
      }));

      return {
        cards,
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
      console.error('Error getting user cards:', error);
      throw error;
    }
  }

  /**
   * Get card by ID
   * @param {string} userId - User ID
   * @param {string} cardId - Card ID
   * @returns {object} - Card details
   */
  async getCardById(userId, cardId) {
    try {
      const result = await query(
        `SELECT c.*, a.account_number, a.nickname as account_nickname
         FROM cards c
         LEFT JOIN accounts a ON c.account_id = a.id
         WHERE c.id = $1 AND c.user_id = $2`,
        [cardId, userId]
      );

      if (result.rows.length === 0) {
        throw new Error('Card not found');
      }

      const card = result.rows[0];

      return {
        id: card.id,
        cardType: card.card_type,
        cardNumber: `****-****-****-${card.last4_digits}`,
        last4Digits: card.last4_digits,
        expiryDate: card.expiry_date,
        cardholderName: card.cardholder_name,
        design: card.design,
        status: card.status,
        isFrozen: card.status === 'frozen',
        isExpired: this.isCardExpired(card.expiry_date),
        dailyLimit: card.daily_limit,
        monthlyLimit: card.monthly_limit,
        currentDailySpent: card.current_daily_spent,
        currentMonthlySpent: card.current_monthly_spent,
        account: {
          id: card.account_id,
          accountNumber: card.account_number,
          nickname: card.account_nickname
        },
        issuedAt: card.issued_at,
        activatedAt: card.activated_at,
        lastUsedAt: card.last_used_at,
        createdAt: card.created_at,
        updatedAt: card.updated_at
      };

    } catch (error) {
      console.error('Error getting card by ID:', error);
      throw error;
    }
  }

  /**
   * Activate a card
   * @param {string} userId - User ID
   * @param {string} cardId - Card ID
   * @param {string} pin - Card PIN
   * @returns {object} - Activated card
   */
  async activateCard(userId, cardId, pin) {
    try {
      // Get card and verify ownership
      const cardResult = await query(
        'SELECT * FROM cards WHERE id = $1 AND user_id = $2 AND status = $3',
        [cardId, userId, 'issued']
      );

      if (cardResult.rows.length === 0) {
        throw new Error('Card not found or already activated');
      }

      const card = cardResult.rows[0];

      // Verify PIN
      const hashedPIN = crypto.createHash('sha256').update(pin).digest('hex');
      if (hashedPIN !== card.pin_hash) {
        throw new Error('Invalid PIN');
      }

      // Activate card
      const result = await query(
        `UPDATE cards 
         SET status = 'active', activated_at = NOW(), updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [cardId]
      );

      // Log activation
      await this.logCardAction(userId, cardId, 'ACTIVATE_CARD', {});

      return result.rows[0];

    } catch (error) {
      console.error('Error activating card:', error);
      throw error;
    }
  }

  /**
   * Freeze a card
   * @param {string} userId - User ID
   * @param {string} cardId - Card ID
   * @param {string} reason - Freeze reason
   * @returns {object} - Frozen card
   */
  async freezeCard(userId, cardId, reason = 'User requested') {
    try {
      const cardResult = await query(
        'SELECT * FROM cards WHERE id = $1 AND user_id = $2 AND status = $3',
        [cardId, userId, 'active']
      );

      if (cardResult.rows.length === 0) {
        throw new Error('Card not found or not active');
      }

      const result = await query(
        `UPDATE cards 
         SET status = 'frozen', frozen_at = NOW(), freeze_reason = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [reason, cardId]
      );

      // Log freeze
      await this.logCardAction(userId, cardId, 'FREEZE_CARD', { reason });

      return result.rows[0];

    } catch (error) {
      console.error('Error freezing card:', error);
      throw error;
    }
  }

  /**
   * Unfreeze a card
   * @param {string} userId - User ID
   * @param {string} cardId - Card ID
   * @returns {object} - Unfrozen card
   */
  async unfreezeCard(userId, cardId) {
    try {
      const cardResult = await query(
        'SELECT * FROM cards WHERE id = $1 AND user_id = $2 AND status = $3',
        [cardId, userId, 'frozen']
      );

      if (cardResult.rows.length === 0) {
        throw new Error('Card not found or not frozen');
      }

      const result = await query(
        `UPDATE cards 
         SET status = 'active', frozen_at = NULL, freeze_reason = NULL, updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [cardId]
      );

      // Log unfreeze
      await this.logCardAction(userId, cardId, 'UNFREEZE_CARD', {});

      return result.rows[0];

    } catch (error) {
      console.error('Error unfreezing card:', error);
      throw error;
    }
  }

  /**
   * Cancel a card
   * @param {string} userId - User ID
   * @param {string} cardId - Card ID
   * @param {string} reason - Cancellation reason
   * @returns {object} - Cancelled card
   */
  async cancelCard(userId, cardId, reason = 'User requested') {
    try {
      const cardResult = await query(
        'SELECT * FROM cards WHERE id = $1 AND user_id = $2 AND status != $3',
        [cardId, userId, 'cancelled']
      );

      if (cardResult.rows.length === 0) {
        throw new Error('Card not found or already cancelled');
      }

      const result = await query(
        `UPDATE cards 
         SET status = 'cancelled', cancelled_at = NOW(), cancellation_reason = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [reason, cardId]
      );

      // Log cancellation
      await this.logCardAction(userId, cardId, 'CANCEL_CARD', { reason });

      return result.rows[0];

    } catch (error) {
      console.error('Error cancelling card:', error);
      throw error;
    }
  }

  /**
   * Update card limits
   * @param {string} userId - User ID
   * @param {string} cardId - Card ID
   * @param {object} limits - New limits
   * @returns {object} - Updated card
   */
  async updateCardLimits(userId, cardId, limits) {
    const { dailyLimit, monthlyLimit } = limits;

    try {
      const cardResult = await query(
        'SELECT * FROM cards WHERE id = $1 AND user_id = $2',
        [cardId, userId]
      );

      if (cardResult.rows.length === 0) {
        throw new Error('Card not found');
      }

      const result = await query(
        `UPDATE cards 
         SET daily_limit = $1, monthly_limit = $2, updated_at = NOW()
         WHERE id = $3
         RETURNING *`,
        [dailyLimit, monthlyLimit, cardId]
      );

      // Log limit update
      await this.logCardAction(userId, cardId, 'UPDATE_CARD_LIMITS', limits);

      return result.rows[0];

    } catch (error) {
      console.error('Error updating card limits:', error);
      throw error;
    }
  }

  /**
   * Process a card transaction
   * @param {string} cardId - Card ID
   * @param {object} transactionData - Transaction data
   * @returns {object} - Transaction result
   */
  async processCardTransaction(cardId, transactionData) {
    const {
      amount,
      merchant,
      merchantCategory,
      currency = 'USD'
    } = transactionData;

    const client = await query.getClient();

    try {
      await client.query('BEGIN');

      // Get card details
      const cardResult = await client.query(
        'SELECT * FROM cards WHERE id = $1 AND status = $2',
        [cardId, 'active']
      );

      if (cardResult.rows.length === 0) {
        throw new Error('Card not found or not active');
      }

      const card = cardResult.rows[0];

      // Check if card is expired
      if (this.isCardExpired(card.expiry_date)) {
        throw new Error('Card has expired');
      }

      // Check daily and monthly limits
      const today = new Date().toISOString().split('T')[0];
      const thisMonth = new Date().toISOString().slice(0, 7);

      // Get current spending
      const spendingResult = await client.query(
        `SELECT 
           COALESCE(SUM(CASE WHEN DATE(created_at) = $1 THEN amount ELSE 0 END), 0) as daily_spent,
           COALESCE(SUM(CASE WHEN TO_CHAR(created_at, 'YYYY-MM') = $2 THEN amount ELSE 0 END), 0) as monthly_spent
         FROM card_transactions 
         WHERE card_id = $3 AND status = 'completed'`,
        [today, thisMonth, cardId]
      );

      const spending = spendingResult.rows[0];
      const newDailySpent = parseFloat(spending.daily_spent) + parseFloat(amount);
      const newMonthlySpent = parseFloat(spending.monthly_spent) + parseFloat(amount);

      // Check limits
      if (card.daily_limit && newDailySpent > parseFloat(card.daily_limit)) {
        throw new Error('Daily limit exceeded');
      }

      if (card.monthly_limit && newMonthlySpent > parseFloat(card.monthly_limit)) {
        throw new Error('Monthly limit exceeded');
      }

      // Check account balance
      const accountResult = await client.query(
        'SELECT available_balance FROM accounts WHERE id = $1',
        [card.account_id]
      );

      if (accountResult.rows.length === 0) {
        throw new Error('Associated account not found');
      }

      const availableBalance = parseFloat(accountResult.rows[0].available_balance);
      if (availableBalance < parseFloat(amount)) {
        throw new Error('Insufficient funds');
      }

      // Create card transaction
      const transactionResult = await client.query(
        `INSERT INTO card_transactions 
         (card_id, amount, currency, merchant, merchant_category, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, 'completed', NOW(), NOW())
         RETURNING *`,
        [cardId, amount, currency, merchant, merchantCategory]
      );

      const transaction = transactionResult.rows[0];

      // Update account balance
      await client.query(
        `UPDATE accounts 
         SET balance = balance - $1, available_balance = available_balance - $1, updated_at = NOW()
         WHERE id = $2`,
        [amount, card.account_id]
      );

      // Update card spending
      await client.query(
        `UPDATE cards 
         SET current_daily_spent = $1, current_monthly_spent = $2, last_used_at = NOW(), updated_at = NOW()
         WHERE id = $3`,
        [newDailySpent, newMonthlySpent, cardId]
      );

      await client.query('COMMIT');

      // Log transaction
      await this.logCardAction(card.user_id, cardId, 'CARD_TRANSACTION', {
        amount,
        merchant,
        merchantCategory
      });

      return {
        transaction,
        remainingDailyLimit: card.daily_limit ? parseFloat(card.daily_limit) - newDailySpent : null,
        remainingMonthlyLimit: card.monthly_limit ? parseFloat(card.monthly_limit) - newMonthlySpent : null
      };

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error processing card transaction:', error);
      throw error;
    }
  }

  /**
   * Get card spending summary
   * @param {string} userId - User ID
   * @param {string} cardId - Card ID
   * @param {object} options - Query options
   * @returns {object} - Spending summary
   */
  async getCardSpendingSummary(userId, cardId, options = {}) {
    const { period = 'month' } = options;

    try {
      // Verify card ownership
      const cardResult = await query(
        'SELECT * FROM cards WHERE id = $1 AND user_id = $2',
        [cardId, userId]
      );

      if (cardResult.rows.length === 0) {
        throw new Error('Card not found');
      }

      let dateFilter;
      switch (period) {
        case 'today':
          dateFilter = 'DATE(ct.created_at) = CURRENT_DATE';
          break;
        case 'week':
          dateFilter = 'ct.created_at >= DATE_TRUNC(\'week\', CURRENT_DATE)';
          break;
        case 'month':
          dateFilter = 'TO_CHAR(ct.created_at, \'YYYY-MM\') = TO_CHAR(CURRENT_DATE, \'YYYY-MM\')';
          break;
        case 'year':
          dateFilter = 'TO_CHAR(ct.created_at, \'YYYY\') = TO_CHAR(CURRENT_DATE, \'YYYY\')';
          break;
        default:
          dateFilter = 'TO_CHAR(ct.created_at, \'YYYY-MM\') = TO_CHAR(CURRENT_DATE, \'YYYY-MM\')';
      }

      const result = await query(
        `SELECT 
           COUNT(*) as transaction_count,
           COALESCE(SUM(amount), 0) as total_spent,
           COALESCE(AVG(amount), 0) as avg_transaction,
           MIN(amount) as min_transaction,
           MAX(amount) as max_transaction,
           COUNT(DISTINCT merchant) as unique_merchants,
           COUNT(DISTINCT merchant_category) as unique_categories
         FROM card_transactions ct
         WHERE ct.card_id = $1 AND ct.status = 'completed' AND ${dateFilter}`,
        [cardId]
      );

      const summary = result.rows[0];

      // Get top merchants
      const topMerchantsResult = await query(
        `SELECT merchant, COUNT(*) as transaction_count, SUM(amount) as total_spent
         FROM card_transactions
         WHERE card_id = $1 AND status = 'completed' AND ${dateFilter}
         GROUP BY merchant
         ORDER BY total_spent DESC
         LIMIT 10`,
        [cardId]
      );

      // Get spending by category
      const categoryResult = await query(
        `SELECT merchant_category, COUNT(*) as transaction_count, SUM(amount) as total_spent
         FROM card_transactions
         WHERE card_id = $1 AND status = 'completed' AND ${dateFilter}
         GROUP BY merchant_category
         ORDER BY total_spent DESC`,
        [cardId]
      );

      return {
        period,
        summary: {
          transactionCount: parseInt(summary.transaction_count),
          totalSpent: parseFloat(summary.total_spent),
          avgTransaction: parseFloat(summary.avg_transaction),
          minTransaction: parseFloat(summary.min_transaction),
          maxTransaction: parseFloat(summary.max_transaction),
          uniqueMerchants: parseInt(summary.unique_merchants),
          uniqueCategories: parseInt(summary.unique_categories)
        },
        topMerchants: topMerchantsResult.rows,
        spendingByCategory: categoryResult.rows
      };

    } catch (error) {
      console.error('Error getting card spending summary:', error);
      throw error;
    }
  }

  /**
   * Generate card number
   * @returns {string} - Card number
   */
  generateCardNumber() {
    // Generate a 16-digit card number starting with 4 (Visa) or 5 (Mastercard)
    const prefix = Math.random() > 0.5 ? '4' : '5';
    let number = prefix;
    
    for (let i = 0; i < 15; i++) {
      number += Math.floor(Math.random() * 10);
    }

    // Apply Luhn algorithm for check digit
    return this.applyLuhnAlgorithm(number);
  }

  /**
   * Apply Luhn algorithm to generate valid card number
   * @param {string} number - Card number without check digit
   * @returns {string} - Valid card number
   */
  applyLuhnAlgorithm(number) {
    let sum = 0;
    let isEven = false;

    for (let i = number.length - 1; i >= 0; i--) {
      let digit = parseInt(number[i]);

      if (isEven) {
        digit *= 2;
        if (digit > 9) {
          digit -= 9;
        }
      }

      sum += digit;
      isEven = !isEven;
    }

    const checkDigit = (10 - (sum % 10)) % 10;
    return number + checkDigit;
  }

  /**
   * Generate CVV
   * @returns {string} - CVV
   */
  generateCVV() {
    return Math.random().toString().substr(2, 3);
  }

  /**
   * Generate PIN
   * @returns {string} - PIN
   */
  generatePIN() {
    return Math.random().toString().substr(2, 4);
  }

  /**
   * Generate expiry date (3 years from now)
   * @returns {string} - Expiry date in MM/YY format
   */
  generateExpiryDate() {
    const date = new Date();
    date.setFullYear(date.getFullYear() + 3);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = String(date.getFullYear()).slice(2);
    return `${month}/${year}`;
  }

  /**
   * Check if card is expired
   * @param {string} expiryDate - Expiry date in MM/YY format
   * @returns {boolean} - True if expired
   */
  isCardExpired(expiryDate) {
    const [month, year] = expiryDate.split('/');
    const expiry = new Date(`20${year}`, month - 1, 1);
    expiry.setMonth(expiry.getMonth() + 1); // Set to first day of next month
    expiry.setDate(0); // Set to last day of previous month

    return new Date() > expiry;
  }

  /**
   * Get maximum cards allowed for user
   * @param {string} userId - User ID
   * @returns {number} - Maximum cards
   */
  async getMaxCardsForUser(userId) {
    try {
      const result = await query(
        `SELECT ur.name as role_name
         FROM users u
         LEFT JOIN user_roles ur ON u.role_id = ur.id
         WHERE u.id = $1`,
        [userId]
      );

      const user = result.rows[0];

      // Define card limits based on user role
      const cardLimits = {
        'customer': 3,
        'premium': 5,
        'manager': 8,
        'admin': 10
      };

      return cardLimits[user.role_name] || 3;

    } catch (error) {
      console.error('Error getting max cards for user:', error);
      return 3; // Default limit
    }
  }

  /**
   * Log card action for audit purposes
   * @param {string} userId - User ID
   * @param {string} cardId - Card ID
   * @param {string} action - Action performed
   * @param {object} details - Action details
   */
  async logCardAction(userId, cardId, action, details = {}) {
    try {
      await query(
        `INSERT INTO audit_logs (action, resource_type, resource_id, user_id, new_values, created_at)
         VALUES ($1, 'card', $2, $3, $4, NOW())`,
        [action, cardId, userId, JSON.stringify(details)]
      );
    } catch (error) {
      console.error('Error logging card action:', error);
    }
  }
}

module.exports = new CardService();
