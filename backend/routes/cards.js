const express = require('express');
const { query } = require('../config/database');
const { authenticate, requireKYC } = require('../middleware/auth');
const { validate, schemas, validateUUID } = require('../middleware/validation');

const router = express.Router();

// Generate secure card number
const generateCardNumber = () => {
  // Generate a 16-digit card number starting with 4 (Visa)
  const prefix = '4';
  let number = prefix;
  for (let i = 0; i < 15; i++) {
    number += Math.floor(Math.random() * 10);
  }
  return number;
};

// Generate CVV
const generateCVV = () => {
  return Math.floor(Math.random() * 900) + 100; // 3-digit CVV
};

// Generate expiry date (3 years from now)
const generateExpiryDate = () => {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 3);
  return date;
};

// Get all user cards
router.get('/', authenticate, async (req, res) => {
  try {
    const cardsResult = await query(`
      SELECT c.id, c.card_type, c.brand, c.cardholder_name, c.expiry_date, c.status,
             c.daily_limit, c.monthly_limit, c.is_contactless, c.created_at,
             a.account_number, a.nickname as account_nickname
      FROM cards c
      JOIN accounts a ON c.account_id = a.id
      WHERE a.user_id = $1
      ORDER BY c.created_at DESC
    `, [req.user.id]);

    res.json({
      success: true,
      data: {
        cards: cardsResult.rows.map(card => ({
          id: card.id,
          cardType: card.card_type,
          brand: card.brand,
          cardholderName: card.cardholder_name,
          expiryDate: card.expiry_date,
          status: card.status,
          dailyLimit: parseFloat(card.daily_limit),
          monthlyLimit: parseFloat(card.monthly_limit),
          isContactless: card.is_contactless,
          createdAt: card.created_at,
          account: {
            accountNumber: card.account_number,
            nickname: card.account_nickname
          },
          // Mask card number for security
          cardNumber: `**** **** **** ${card.card_number?.slice(-4) || '****'}`
        }))
      }
    });

  } catch (error) {
    console.error('Get cards error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get cards'
    });
  }
});

// Get specific card details
router.get('/:id', authenticate, validateUUID('id'), async (req, res) => {
  try {
    const cardResult = await query(`
      SELECT c.id, c.card_type, c.brand, c.card_number, c.cardholder_name, c.expiry_date, c.status,
             c.daily_limit, c.monthly_limit, c.is_contactless, c.created_at, c.updated_at,
             a.account_number, a.nickname as account_nickname
      FROM cards c
      JOIN accounts a ON c.account_id = a.id
      WHERE c.id = $1 AND a.user_id = $2
    `, [req.params.id, req.user.id]);

    if (cardResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Card not found'
      });
    }

    const card = cardResult.rows[0];

    res.json({
      success: true,
      data: {
        id: card.id,
        cardType: card.card_type,
        brand: card.brand,
        cardNumber: `**** **** **** ${card.card_number.slice(-4)}`,
        cardholderName: card.cardholder_name,
        expiryDate: card.expiry_date,
        status: card.status,
        dailyLimit: parseFloat(card.daily_limit),
        monthlyLimit: parseFloat(card.monthly_limit),
        isContactless: card.is_contactless,
        createdAt: card.created_at,
        updatedAt: card.updated_at,
        account: {
          accountNumber: card.account_number,
          nickname: card.account_nickname
        }
      }
    });

  } catch (error) {
    console.error('Get card error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get card'
    });
  }
});

// Create new card
router.post('/', authenticate, requireKYC, validate(schemas.createCard), async (req, res) => {
  const { accountId, cardType, cardholderName, dailyLimit, monthlyLimit } = req.body;

  try {
    // Check if account exists and belongs to user
    const accountResult = await query(
      'SELECT id, account_number FROM accounts WHERE id = $1 AND user_id = $2 AND status = $3',
      [accountId, req.user.id, 'active']
    );

    if (accountResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Account not found or not active'
      });
    }

    // Check if user already has a card for this account
    const existingCardResult = await query(
      'SELECT id FROM cards WHERE account_id = $1 AND status = $2',
      [accountId, 'active']
    );

    if (existingCardResult.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'This account already has an active card'
      });
    }

    // Generate card details
    const cardNumber = generateCardNumber();
    const cvv = generateCVV();
    const expiryDate = generateExpiryDate();
    const brand = 'visa'; // Default to Visa

    // Create card
    const newCardResult = await query(`
      INSERT INTO cards (account_id, card_number, cardholder_name, expiry_date, cvv, card_type, brand, 
                        daily_limit, monthly_limit, is_contactless, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING id, card_type, brand, cardholder_name, expiry_date, status, daily_limit, monthly_limit, 
                is_contactless, created_at
    `, [
      accountId, cardNumber, cardholderName, expiryDate, cvv, cardType, brand,
      dailyLimit, monthlyLimit, true, 'active'
    ]);

    const newCard = newCardResult.rows[0];

    // Log card creation
    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      req.user.id,
      'CARD_CREATED',
      'card',
      newCard.id,
      JSON.stringify({ 
        accountId, 
        cardType, 
        cardholderName,
        last4Digits: cardNumber.slice(-4)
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
      'New Card Issued',
      `Your new ${cardType} card ending in ${cardNumber.slice(-4)} has been created and is ready to use.`,
      'account',
      'medium'
    ]);

    res.status(201).json({
      success: true,
      message: 'Card created successfully',
      data: {
        id: newCard.id,
        cardType: newCard.card_type,
        brand: newCard.brand,
        cardNumber: `**** **** **** ${cardNumber.slice(-4)}`,
        cardholderName: newCard.cardholder_name,
        expiryDate: newCard.expiry_date,
        status: newCard.status,
        dailyLimit: parseFloat(newCard.daily_limit),
        monthlyLimit: parseFloat(newCard.monthly_limit),
        isContactless: newCard.is_contactless,
        createdAt: newCard.created_at
      }
    });

  } catch (error) {
    console.error('Create card error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create card'
    });
  }
});

// Freeze/unfreeze card
router.put('/:id/freeze', authenticate, validateUUID('id'), async (req, res) => {
  const { freeze } = req.body; // true to freeze, false to unfreeze

  if (typeof freeze !== 'boolean') {
    return res.status(400).json({
      success: false,
      message: 'freeze field must be a boolean'
    });
  }

  try {
    // Check if card exists and belongs to user
    const cardResult = await query(`
      SELECT c.id, c.status, a.account_number
      FROM cards c
      JOIN accounts a ON c.account_id = a.id
      WHERE c.id = $1 AND a.user_id = $2
    `, [req.params.id, req.user.id]);

    if (cardResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Card not found'
      });
    }

    const card = cardResult.rows[0];

    // Check if card can be frozen/unfrozen
    if (card.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cannot freeze a cancelled card'
      });
    }

    if (card.status === 'expired') {
      return res.status(400).json({
        success: false,
        message: 'Cannot freeze an expired card'
      });
    }

    const newStatus = freeze ? 'frozen' : 'active';

    // Update card status
    await query(
      'UPDATE cards SET status = $1, updated_at = NOW() WHERE id = $2',
      [newStatus, req.params.id]
    );

    // Log status change
    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      req.user.id,
      freeze ? 'CARD_FROZEN' : 'CARD_UNFROZEN',
      'card',
      req.params.id,
      JSON.stringify({ status: newStatus }),
      req.ip,
      req.get('User-Agent')
    ]);

    // Send notification
    await query(`
      INSERT INTO notifications (user_id, title, message, type, priority)
      VALUES ($1, $2, $3, $4, $5)
    `, [
      req.user.id,
      `Card ${freeze ? 'Frozen' : 'Unfrozen'}`,
      `Your card ending in ${card.account_number.slice(-4)} has been ${freeze ? 'frozen' : 'unfrozen'}.`,
      'account',
      freeze ? 'high' : 'medium'
    ]);

    res.json({
      success: true,
      message: `Card ${freeze ? 'frozen' : 'unfrozen'} successfully`,
      data: {
        id: req.params.id,
        status: newStatus
      }
    });

  } catch (error) {
    console.error('Freeze card error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to ${freeze ? 'freeze' : 'unfreeze'} card`
    });
  }
});

// Update card limits
router.put('/:id/limits', authenticate, validateUUID('id'), async (req, res) => {
  const { dailyLimit, monthlyLimit } = req.body;

  if (!dailyLimit && !monthlyLimit) {
    return res.status(400).json({
      success: false,
      message: 'At least one limit must be provided'
    });
  }

  try {
    // Check if card exists and belongs to user
    const cardResult = await query(`
      SELECT c.id, c.daily_limit, c.monthly_limit
      FROM cards c
      JOIN accounts a ON c.account_id = a.id
      WHERE c.id = $1 AND a.user_id = $2
    `, [req.params.id, req.user.id]);

    if (cardResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Card not found'
      });
    }

    // Build update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (dailyLimit !== undefined) {
      if (dailyLimit < 0 || dailyLimit > 10000) {
        return res.status(400).json({
          success: false,
          message: 'Daily limit must be between $0 and $10,000'
        });
      }
      updates.push(`daily_limit = $${paramCount++}`);
      values.push(dailyLimit);
    }

    if (monthlyLimit !== undefined) {
      if (monthlyLimit < 0 || monthlyLimit > 50000) {
        return res.status(400).json({
          success: false,
          message: 'Monthly limit must be between $0 and $50,000'
        });
      }
      updates.push(`monthly_limit = $${paramCount++}`);
      values.push(monthlyLimit);
    }

    values.push(req.params.id);

    const updateQuery = `
      UPDATE cards 
      SET ${updates.join(', ')}, updated_at = NOW()
      WHERE id = $${paramCount}
      RETURNING daily_limit, monthly_limit, updated_at
    `;

    const result = await query(updateQuery, values);
    const updatedCard = result.rows[0];

    // Log limits update
    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      req.user.id,
      'CARD_LIMITS_UPDATED',
      'card',
      req.params.id,
      JSON.stringify({ dailyLimit, monthlyLimit }),
      req.ip,
      req.get('User-Agent')
    ]);

    res.json({
      success: true,
      message: 'Card limits updated successfully',
      data: {
        id: req.params.id,
        dailyLimit: parseFloat(updatedCard.daily_limit),
        monthlyLimit: parseFloat(updatedCard.monthly_limit),
        updatedAt: updatedCard.updated_at
      }
    });

  } catch (error) {
    console.error('Update card limits error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update card limits'
    });
  }
});

// Cancel card
router.put('/:id/cancel', authenticate, validateUUID('id'), async (req, res) => {
  try {
    // Check if card exists and belongs to user
    const cardResult = await query(`
      SELECT c.id, c.status, a.account_number
      FROM cards c
      JOIN accounts a ON c.account_id = a.id
      WHERE c.id = $1 AND a.user_id = $2
    `, [req.params.id, req.user.id]);

    if (cardResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Card not found'
      });
    }

    const card = cardResult.rows[0];

    if (card.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Card is already cancelled'
      });
    }

    // Cancel card
    await query(
      'UPDATE cards SET status = $1, updated_at = NOW() WHERE id = $2',
      ['cancelled', req.params.id]
    );

    // Log card cancellation
    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, resource_id, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [
      req.user.id,
      'CARD_CANCELLED',
      'card',
      req.params.id,
      req.ip,
      req.get('User-Agent')
    ]);

    // Send notification
    await query(`
      INSERT INTO notifications (user_id, title, message, type, priority)
      VALUES ($1, $2, $3, $4, $5)
    `, [
      req.user.id,
      'Card Cancelled',
      `Your card ending in ${card.account_number.slice(-4)} has been cancelled permanently.`,
      'account',
      'high'
    ]);

    res.json({
      success: true,
      message: 'Card cancelled successfully',
      data: {
        id: req.params.id,
        status: 'cancelled'
      }
    });

  } catch (error) {
    console.error('Cancel card error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel card'
    });
  }
});

module.exports = router;
