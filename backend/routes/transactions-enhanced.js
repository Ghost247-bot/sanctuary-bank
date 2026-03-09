const express = require('express');
const { authenticate, authorize } = require('../middleware/auth-enhanced');
const transactionService = require('../services/transactionService');
const { body, param, query } = require('express-validator');

const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     TransactionRequest:
 *       type: object
 *       required:
 *         - fromAccountId
 *         - toAccountId
 *         - amount
 *         - description
 *       properties:
 *         fromAccountId:
 *           type: string
 *           format: uuid
 *           description: Source account ID
 *         toAccountId:
 *           type: string
 *           format: uuid
 *           description: Destination account ID
 *         amount:
 *           type: string
 *           pattern: ^\d+(\.\d{1,2})?$
 *           description: Transaction amount
 *         description:
 *           type: string
 *           maxLength: 200
 *           description: Transaction description
 *         currency:
 *           type: string
 *           pattern: ^[A-Z]{3}$
 *           default: USD
 *           description: Currency code
 *         scheduledFor:
 *           type: string
 *           format: date-time
 *           description: Schedule transaction for future date
 * 
 *     TransactionReverseRequest:
 *       type: object
 *       required:
 *         - reason
 *       properties:
 *         reason:
 *           type: string
 *           maxLength: 500
 *           description: Reason for reversal
 */

/**
 * @swagger
 * /api/transactions:
 *   post:
 *     summary: Process a transaction
 *     tags: [Transactions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TransactionRequest'
 *     responses:
 *       201:
 *         description: Transaction processed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     transaction:
 *                       $ref: '#/components/schemas/Transaction'
 *       400:
 *         $ref: '#/components/schemas/ValidationError'
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       409:
 *         description: Insufficient funds or account issue
 */
router.post('/', authenticate, [
  body('fromAccountId')
    .isUUID()
    .withMessage('Valid source account ID is required'),
  body('toAccountId')
    .isUUID()
    .withMessage('Valid destination account ID is required'),
  body('amount')
    .matches(/^\d+(\.\d{1,2})?$/)
    .withMessage('Amount must be a valid monetary amount'),
  body('description')
    .isLength({ min: 1, max: 200 })
    .withMessage('Description must be between 1 and 200 characters'),
  body('currency')
    .optional()
    .matches(/^[A-Z]{3}$/)
    .withMessage('Currency must be a valid 3-letter code'),
  body('scheduledFor')
    .optional()
    .isISO8601()
    .withMessage('Scheduled date must be a valid datetime')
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

    // Validate that source and destination accounts are different
    if (req.body.fromAccountId === req.body.toAccountId) {
      return res.status(400).json({
        success: false,
        message: 'Source and destination accounts must be different',
        error: 'SAME_ACCOUNT_TRANSFER',
        requestId: req.requestId
      });
    }

    const transaction = await transactionService.processTransaction(req.user.id, req.body);

    res.status(201).json({
      success: true,
      message: transaction.status === 'scheduled' 
        ? 'Transaction scheduled successfully' 
        : 'Transaction processed successfully',
      data: { transaction },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error processing transaction:`, error);
    
    if (error.message === 'Source account not found or inactive') {
      return res.status(404).json({
        success: false,
        message: 'Source account not found or inactive',
        error: 'SOURCE_ACCOUNT_NOT_FOUND',
        requestId: req.requestId
      });
    }

    if (error.message === 'Destination account not found or inactive') {
      return res.status(404).json({
        success: false,
        message: 'Destination account not found or inactive',
        error: 'DESTINATION_ACCOUNT_NOT_FOUND',
        requestId: req.requestId
      });
    }

    if (error.message === 'Transaction amount must be positive') {
      return res.status(400).json({
        success: false,
        message: 'Transaction amount must be positive',
        error: 'INVALID_AMOUNT',
        requestId: req.requestId
      });
    }

    if (error.message === 'Insufficient funds') {
      return res.status(409).json({
        success: false,
        message: 'Insufficient funds for this transaction',
        error: 'INSUFFICIENT_FUNDS',
        requestId: req.requestId
      });
    }

    if (error.message === 'Insufficient funds including transaction fees') {
      return res.status(409).json({
        success: false,
        message: 'Insufficient funds including transaction fees',
        error: 'INSUFFICIENT_FUNDS_INCLUDING_FEES',
        requestId: req.requestId
      });
    }

    if (error.message === 'Transaction flagged for high risk') {
      return res.status(409).json({
        success: false,
        message: 'Transaction flagged for high risk and cannot be processed',
        error: 'HIGH_RISK_TRANSACTION',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to process transaction',
      error: 'TRANSACTION_PROCESSING_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/transactions:
 *   get:
 *     summary: Get transaction history
 *     tags: [Transactions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: accountId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Account ID to get transactions for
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
 *         name: type
 *         schema:
 *           type: string
 *           enum: [deposit, withdrawal, transfer, payment, fee]
 *         description: Transaction type filter
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, completed, failed, cancelled]
 *         description: Transaction status filter
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date filter
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *         description: End date filter
 *     responses:
 *       200:
 *         description: Transaction history retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     transactions:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Transaction'
 *                     pagination:
 *                       $ref: '#/components/schemas/Pagination'
 *       400:
 *         $ref: '#/components/schemas/ValidationError'
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.get('/', authenticate, [
  query('accountId')
    .isUUID()
    .withMessage('Valid account ID is required'),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  query('type')
    .optional()
    .isIn(['deposit', 'withdrawal', 'transfer', 'payment', 'fee'])
    .withMessage('Type must be valid transaction type'),
  query('status')
    .optional()
    .isIn(['pending', 'completed', 'failed', 'cancelled'])
    .withMessage('Status must be valid transaction status'),
  query('startDate')
    .optional()
    .isISO8601()
    .withMessage('Start date must be a valid date'),
  query('endDate')
    .optional()
    .isISO8601()
    .withMessage('End date must be a valid date')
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
      type: req.query.type,
      status: req.query.status,
      startDate: req.query.startDate,
      endDate: req.query.endDate
    };

    const result = await transactionService.getTransactionHistory(
      req.user.id, 
      req.query.accountId, 
      options
    );

    res.json({
      success: true,
      message: 'Transaction history retrieved successfully',
      data: result,
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error getting transaction history:`, error);
    
    if (error.message === 'Account not found') {
      return res.status(404).json({
        success: false,
        message: 'Account not found',
        error: 'ACCOUNT_NOT_FOUND',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to retrieve transaction history',
      error: 'TRANSACTION_HISTORY_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/transactions/{transactionId}:
 *   get:
 *     summary: Get transaction details
 *     tags: [Transactions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: transactionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Transaction ID
 *     responses:
 *       200:
 *         description: Transaction details retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     transaction:
 *                       $ref: '#/components/schemas/Transaction'
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.get('/:transactionId', authenticate, [
  param('transactionId')
    .isUUID()
    .withMessage('Valid transaction ID is required')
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

    const transaction = await transactionService.getTransactionById(
      req.user.id, 
      req.params.transactionId
    );

    res.json({
      success: true,
      message: 'Transaction details retrieved successfully',
      data: { transaction },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error getting transaction:`, error);
    
    if (error.message === 'Transaction not found') {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
        error: 'TRANSACTION_NOT_FOUND',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to retrieve transaction',
      error: 'TRANSACTION_RETRIEVAL_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/transactions/{transactionId}/reverse:
 *   post:
 *     summary: Reverse a transaction
 *     tags: [Transactions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: transactionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Transaction ID to reverse
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TransactionReverseRequest'
 *     responses:
 *       200:
 *         description: Transaction reversed successfully
 *       400:
 *         description: Transaction cannot be reversed
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.post('/:transactionId/reverse', authenticate, [
  param('transactionId')
    .isUUID()
    .withMessage('Valid transaction ID is required'),
  body('reason')
    .isLength({ min: 1, max: 500 })
    .withMessage('Reason must be between 1 and 500 characters')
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

    const reversal = await transactionService.reverseTransaction(
      req.user.id, 
      req.params.transactionId, 
      req.body.reason
    );

    res.json({
      success: true,
      message: 'Transaction reversed successfully',
      data: reversal,
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error reversing transaction:`, error);
    
    if (error.message === 'Transaction not found or not completed') {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found or not completed',
        error: 'TRANSACTION_NOT_FOUND',
        requestId: req.requestId
      });
    }

    if (error.message === 'Transaction cannot be reversed after 24 hours') {
      return res.status(400).json({
        success: false,
        message: 'Transaction cannot be reversed after 24 hours',
        error: 'REVERSAL_PERIOD_EXPIRED',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to reverse transaction',
      error: 'TRANSACTION_REVERSAL_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/transactions/scheduled:
 *   get:
 *     summary: Get scheduled transactions
 *     tags: [Transactions]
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
 *     responses:
 *       200:
 *         description: Scheduled transactions retrieved successfully
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 */
router.get('/scheduled/list', authenticate, [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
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

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const result = await require('../config/database').query(
      `SELECT t.*, 
              fa.account_number as from_account_number,
              ta.account_number as to_account_number,
              COUNT(*) OVER() as total_count
       FROM transactions t
       LEFT JOIN accounts fa ON t.from_account_id = fa.id
       LEFT JOIN accounts ta ON t.to_account_id = ta.id
       WHERE t.user_id = $1 AND t.status = 'scheduled'
       ORDER BY t.scheduled_for ASC
       LIMIT $2 OFFSET $3`,
      [req.user.id, limit, offset]
    );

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
      fromAccount: row.from_account_number,
      toAccount: row.to_account_number,
      scheduledFor: row.scheduled_for,
      createdAt: row.created_at
    }));

    res.json({
      success: true,
      message: 'Scheduled transactions retrieved successfully',
      data: {
        transactions,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit),
          hasNext: page * limit < totalCount,
          hasPrev: page > 1
        }
      },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error getting scheduled transactions:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve scheduled transactions',
      error: 'SCHEDULED_TRANSACTIONS_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/transactions/{transactionId}/cancel:
 *   post:
 *     summary: Cancel a scheduled transaction
 *     tags: [Transactions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: transactionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Transaction ID to cancel
 *     responses:
 *       200:
 *         description: Transaction cancelled successfully
 *       400:
 *         description: Transaction cannot be cancelled
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.post('/:transactionId/cancel', authenticate, [
  param('transactionId')
    .isUUID()
    .withMessage('Valid transaction ID is required')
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

    // Check if transaction exists and is scheduled
    const transactionResult = await require('../config/database').query(
      `SELECT * FROM transactions 
       WHERE id = $1 AND user_id = $2 AND status = 'scheduled'`,
      [req.params.transactionId, req.user.id]
    );

    if (transactionResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Scheduled transaction not found',
        error: 'TRANSACTION_NOT_FOUND',
        requestId: req.requestId
      });
    }

    // Cancel the transaction
    await require('../config/database').query(
      `UPDATE transactions 
       SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1`,
      [req.params.transactionId]
    );

    res.json({
      success: true,
      message: 'Transaction cancelled successfully',
      data: {
        transactionId: req.params.transactionId,
        status: 'cancelled'
      },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error cancelling transaction:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel transaction',
      error: 'TRANSACTION_CANCELLATION_FAILED',
      requestId: req.requestId
    });
  }
});

module.exports = router;
