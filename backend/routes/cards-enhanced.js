const express = require('express');
const { authenticate, authorize } = require('../middleware/auth-enhanced');
const cardService = require('../services/cardService');
const { body, param, query } = require('express-validator');

const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     CardRequest:
 *       type: object
 *       required:
 *         - accountId
 *         - cardholderName
 *       properties:
 *         accountId:
 *           type: string
 *           format: uuid
 *           description: Account ID to link card to
 *         cardType:
 *           type: string
 *           enum: [debit, credit]
 *           default: debit
 *           description: Type of card
 *         cardholderName:
 *           type: string
 *           minLength: 2
 *           maxLength: 100
 *           description: Name on card
 *         design:
 *           type: string
 *           enum: [default, premium, business]
 *           default: default
 *           description: Card design
 * 
 *     CardActivateRequest:
 *       type: object
 *       required:
 *         - pin
 *       properties:
 *         pin:
 *           type: string
 *           pattern: ^\d{4}$
 *           description: 4-digit PIN
 * 
 *     CardLimitsRequest:
 *       type: object
 *       properties:
 *         dailyLimit:
 *           type: string
 *           pattern: ^\d+(\.\d{1,2})?$
 *           description: Daily spending limit
 *         monthlyLimit:
 *           type: string
 *           pattern: ^\d+(\.\d{1,2})?$
 *           description: Monthly spending limit
 */

/**
 * @swagger
 * /api/cards:
 *   post:
 *     summary: Issue a new card
 *     tags: [Cards]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CardRequest'
 *     responses:
 *       201:
 *         description: Card issued successfully
 *       400:
 *         $ref: '#/components/schemas/ValidationError'
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       409:
 *         description: Maximum cards reached
 */
router.post('/', authenticate, [
  body('accountId')
    .isUUID()
    .withMessage('Valid account ID is required'),
  body('cardType')
    .optional()
    .isIn(['debit', 'credit'])
    .withMessage('Card type must be debit or credit'),
  body('cardholderName')
    .isLength({ min: 2, max: 100 })
    .withMessage('Cardholder name must be between 2 and 100 characters'),
  body('design')
    .optional()
    .isIn(['default', 'premium', 'business'])
    .withMessage('Design must be default, premium, or business')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
        requestId: req.requestId
      });
    }

    const card = await cardService.issueCard(req.user.id, req.body);

    res.status(201).json({
      success: true,
      message: 'Card issued successfully',
      data: { card },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error issuing card:`, error);
    
    if (error.message === 'Account not found or inactive') {
      return res.status(404).json({
        success: false,
        message: 'Account not found or inactive',
        error: 'ACCOUNT_NOT_FOUND',
        requestId: req.requestId
      });
    }

    if (error.message.includes('Maximum number of cards')) {
      return res.status(409).json({
        success: false,
        message: error.message,
        error: 'MAX_CARDS_REACHED',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to issue card',
      error: 'CARD_ISSUANCE_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/cards:
 *   get:
 *     summary: Get user's cards
 *     tags: [Cards]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *         description: Items per page
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [issued, active, frozen, expired, cancelled]
 *         description: Card status filter
 *       - in: query
 *         name: cardType
 *         schema:
 *           type: string
 *           enum: [debit, credit]
 *         description: Card type filter
 *     responses:
 *       200:
 *         description: Cards retrieved successfully
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 */
router.get('/', authenticate, [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  query('status')
    .optional()
    .isIn(['issued', 'active', 'frozen', 'expired', 'cancelled'])
    .withMessage('Status must be valid card status'),
  query('cardType')
    .optional()
    .isIn(['debit', 'credit'])
    .withMessage('Card type must be debit or credit')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
        requestId: req.requestId
      });
    }

    const options = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 20,
      status: req.query.status,
      cardType: req.query.cardType
    };

    const result = await cardService.getUserCards(req.user.id, options);

    res.json({
      success: true,
      message: 'Cards retrieved successfully',
      data: result,
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error getting cards:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve cards',
      error: 'CARDS_RETRIEVAL_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/cards/{cardId}:
 *   get:
 *     summary: Get card details
 *     tags: [Cards]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cardId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Card ID
 *     responses:
 *       200:
 *         description: Card details retrieved successfully
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.get('/:cardId', authenticate, [
  param('cardId')
    .isUUID()
    .withMessage('Valid card ID is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
        requestId: req.requestId
      });
    }

    const card = await cardService.getCardById(req.user.id, req.params.cardId);

    res.json({
      success: true,
      message: 'Card details retrieved successfully',
      data: { card },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error getting card:`, error);
    
    if (error.message === 'Card not found') {
      return res.status(404).json({
        success: false,
        message: 'Card not found',
        error: 'CARD_NOT_FOUND',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to retrieve card',
      error: 'CARD_RETRIEVAL_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/cards/{cardId}/activate:
 *   post:
 *     summary: Activate a card
 *     tags: [Cards]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cardId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Card ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CardActivateRequest'
 *     responses:
 *       200:
 *         description: Card activated successfully
 *       400:
 *         $ref: '#/components/schemas/ValidationError'
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.post('/:cardId/activate', authenticate, [
  param('cardId')
    .isUUID()
    .withMessage('Valid card ID is required'),
  body('pin')
    .matches(/^\d{4}$/)
    .withMessage('PIN must be 4 digits')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
        requestId: req.requestId
      });
    }

    const card = await cardService.activateCard(req.user.id, req.params.cardId, req.body.pin);

    res.json({
      success: true,
      message: 'Card activated successfully',
      data: { card },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error activating card:`, error);
    
    if (error.message === 'Card not found or already activated') {
      return res.status(404).json({
        success: false,
        message: 'Card not found or already activated',
        error: 'CARD_NOT_FOUND',
        requestId: req.requestId
      });
    }

    if (error.message === 'Invalid PIN') {
      return res.status(400).json({
        success: false,
        message: 'Invalid PIN',
        error: 'INVALID_PIN',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to activate card',
      error: 'CARD_ACTIVATION_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/cards/{cardId}/freeze:
 *   post:
 *     summary: Freeze a card
 *     tags: [Cards]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cardId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Card ID
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *                 maxLength: 500
 *                 description: Reason for freezing
 *     responses:
 *       200:
 *         description: Card frozen successfully
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.post('/:cardId/freeze', authenticate, [
  param('cardId')
    .isUUID()
    .withMessage('Valid card ID is required'),
  body('reason')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Reason must be less than 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
        requestId: req.requestId
      });
    }

    const reason = req.body.reason || 'User requested';
    const card = await cardService.freezeCard(req.user.id, req.params.cardId, reason);

    res.json({
      success: true,
      message: 'Card frozen successfully',
      data: { card },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error freezing card:`, error);
    
    if (error.message === 'Card not found or not active') {
      return res.status(404).json({
        success: false,
        message: 'Card not found or not active',
        error: 'CARD_NOT_FOUND',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to freeze card',
      error: 'CARD_FREEZE_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/cards/{cardId}/unfreeze:
 *   post:
 *     summary: Unfreeze a card
 *     tags: [Cards]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cardId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Card ID
 *     responses:
 *       200:
 *         description: Card unfrozen successfully
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.post('/:cardId/unfreeze', authenticate, [
  param('cardId')
    .isUUID()
    .withMessage('Valid card ID is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
        requestId: req.requestId
      });
    }

    const card = await cardService.unfreezeCard(req.user.id, req.params.cardId);

    res.json({
      success: true,
      message: 'Card unfrozen successfully',
      data: { card },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error unfreezing card:`, error);
    
    if (error.message === 'Card not found or not frozen') {
      return res.status(404).json({
        success: false,
        message: 'Card not found or not frozen',
        error: 'CARD_NOT_FOUND',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to unfreeze card',
      error: 'CARD_UNFREEZE_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/cards/{cardId}/cancel:
 *   post:
 *     summary: Cancel a card
 *     tags: [Cards]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cardId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Card ID
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *                 maxLength: 500
 *                 description: Reason for cancellation
 *     responses:
 *       200:
 *         description: Card cancelled successfully
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.post('/:cardId/cancel', authenticate, [
  param('cardId')
    .isUUID()
    .withMessage('Valid card ID is required'),
  body('reason')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Reason must be less than 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
        requestId: req.requestId
      });
    }

    const reason = req.body.reason || 'User requested';
    const card = await cardService.cancelCard(req.user.id, req.params.cardId, reason);

    res.json({
      success: true,
      message: 'Card cancelled successfully',
      data: { card },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error cancelling card:`, error);
    
    if (error.message === 'Card not found or already cancelled') {
      return res.status(404).json({
        success: false,
        message: 'Card not found or already cancelled',
        error: 'CARD_NOT_FOUND',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to cancel card',
      error: 'CARD_CANCELLATION_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/cards/{cardId}/limits:
 *   put:
 *     summary: Update card limits
 *     tags: [Cards]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cardId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Card ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CardLimitsRequest'
 *     responses:
 *       200:
 *         description: Card limits updated successfully
 *       400:
 *         $ref: '#/components/schemas/ValidationError'
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.put('/:cardId/limits', authenticate, [
  param('cardId')
    .isUUID()
    .withMessage('Valid card ID is required'),
  body('dailyLimit')
    .optional()
    .matches(/^\d+(\.\d{1,2})?$/)
    .withMessage('Daily limit must be a valid monetary amount'),
  body('monthlyLimit')
    .optional()
    .matches(/^\d+(\.\d{1,2})?$/)
    .withMessage('Monthly limit must be a valid monetary amount')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
        requestId: req.requestId
      });
    }

    if (!req.body.dailyLimit && !req.body.monthlyLimit) {
      return res.status(400).json({
        success: false,
        message: 'At least one limit must be provided',
        error: 'NO_LIMITS_PROVIDED',
        requestId: req.requestId
      });
    }

    const card = await cardService.updateCardLimits(req.user.id, req.params.cardId, req.body);

    res.json({
      success: true,
      message: 'Card limits updated successfully',
      data: { card },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error updating card limits:`, error);
    
    if (error.message === 'Card not found') {
      return res.status(404).json({
        success: false,
        message: 'Card not found',
        error: 'CARD_NOT_FOUND',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to update card limits',
      error: 'CARD_LIMITS_UPDATE_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/cards/{cardId}/spending:
 *   get:
 *     summary: Get card spending summary
 *     tags: [Cards]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cardId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Card ID
 *       - in: query
 *         name: period
 *         schema:
 *           type: string
 *           enum: [today, week, month, year]
 *           default: month
 *         description: Time period for spending summary
 *     responses:
 *       200:
 *         description: Spending summary retrieved successfully
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.get('/:cardId/spending', authenticate, [
  param('cardId')
    .isUUID()
    .withMessage('Valid card ID is required'),
  query('period')
    .optional()
    .isIn(['today', 'week', 'month', 'year'])
    .withMessage('Period must be today, week, month, or year')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
        requestId: req.requestId
      });
    }

    const options = {
      period: req.query.period || 'month'
    };

    const summary = await cardService.getCardSpendingSummary(req.user.id, req.params.cardId, options);

    res.json({
      success: true,
      message: 'Spending summary retrieved successfully',
      data: summary,
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error getting spending summary:`, error);
    
    if (error.message === 'Card not found') {
      return res.status(404).json({
        success: false,
        message: 'Card not found',
        error: 'CARD_NOT_FOUND',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to retrieve spending summary',
      error: 'SPENDING_SUMMARY_FAILED',
      requestId: req.requestId
    });
  }
});

module.exports = router;
