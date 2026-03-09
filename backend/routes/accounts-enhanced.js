const express = require('express');
const { validate, schemas } = require('../middleware/validation');
const { authenticate, authorize } = require('../middleware/auth-enhanced');
const { requireAdmin } = require('../middleware/role-auth');
const accountService = require('../services/accountService');
const { body, param, query } = require('express-validator');

const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     AccountRequest:
 *       type: object
 *       required:
 *         - accountTypeId
 *         - nickname
 *       properties:
 *         accountTypeId:
 *           type: string
 *           format: uuid
 *           description: Account type ID
 *         nickname:
 *           type: string
 *           minLength: 2
 *           maxLength: 100
 *           description: Account nickname
 *         initialDeposit:
 *           type: string
 *           pattern: ^\d+(\.\d{1,2})?$
 *           description: Initial deposit amount
 * 
 *     AccountUpdateRequest:
 *       type: object
 *       properties:
 *         nickname:
 *           type: string
 *           minLength: 2
 *           maxLength: 100
 *         isPrimary:
 *           type: boolean
 * 
 *     AccountCloseRequest:
 *       type: object
 *       properties:
 *         reason:
 *           type: string
 *           maxLength: 500
 *           description: Reason for closing account
 */

/**
 * @swagger
 * /api/accounts:
 *   post:
 *     summary: Create a new account
 *     tags: [Accounts]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AccountRequest'
 *     responses:
 *       201:
 *         description: Account created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         $ref: '#/components/schemas/ValidationError'
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       409:
 *         description: Account already exists
 */
// Create new account (ADMIN ONLY)
router.post('/', authenticate, requireAdmin, [
  body('accountTypeId')
    .isUUID()
    .withMessage('Valid account type ID is required'),
  body('nickname')
    .isLength({ min: 2, max: 100 })
    .withMessage('Nickname must be between 2 and 100 characters'),
  body('initialDeposit')
    .optional()
    .matches(/^\d+(\.\d{1,2})?$/)
    .withMessage('Initial deposit must be a valid monetary amount')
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

    const account = await accountService.createAccount(req.user.id, req.body);

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: { account },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error creating account:`, error);
    
    if (error.message === 'Invalid account type') {
      return res.status(400).json({
        success: false,
        message: 'Invalid account type selected',
        error: 'INVALID_ACCOUNT_TYPE',
        requestId: req.requestId
      });
    }

    if (error.message.includes('Initial deposit must be at least')) {
      return res.status(400).json({
        success: false,
        message: error.message,
        error: 'INSUFFICIENT_INITIAL_DEPOSIT',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to create account',
      error: 'ACCOUNT_CREATION_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/accounts:
 *   get:
 *     summary: Get user's accounts
 *     tags: [Accounts]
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
 *           enum: [active, frozen, closed]
 *           default: active
 *         description: Account status filter
 *       - in: query
 *         name: includeClosed
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Include closed accounts
 *     responses:
 *       200:
 *         description: Accounts retrieved successfully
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
 *                     accounts:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Account'
 *                     pagination:
 *                       $ref: '#/components/schemas/Pagination'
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
    .isIn(['active', 'frozen', 'closed'])
    .withMessage('Status must be active, frozen, or closed'),
  query('includeClosed')
    .optional()
    .isBoolean()
    .withMessage('includeClosed must be a boolean')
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
      status: req.query.status || 'active',
      includeClosed: req.query.includeClosed === 'true'
    };

    const result = await accountService.getUserAccounts(req.user.id, options);

    res.json({
      success: true,
      message: 'Accounts retrieved successfully',
      data: result,
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error getting accounts:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve accounts',
      error: 'ACCOUNTS_RETRIEVAL_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/accounts/{accountId}:
 *   get:
 *     summary: Get account details
 *     tags: [Accounts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accountId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Account ID
 *     responses:
 *       200:
 *         description: Account details retrieved successfully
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
 *                     account:
 *                       $ref: '#/components/schemas/Account'
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.get('/:accountId', authenticate, [
  param('accountId')
    .isUUID()
    .withMessage('Valid account ID is required')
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

    const account = await accountService.getAccountById(req.user.id, req.params.accountId);

    res.json({
      success: true,
      message: 'Account details retrieved successfully',
      data: { account },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error getting account:`, error);
    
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
      message: 'Failed to retrieve account',
      error: 'ACCOUNT_RETRIEVAL_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/accounts/{accountId}:
 *   put:
 *     summary: Update account details
 *     tags: [Accounts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accountId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Account ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AccountUpdateRequest'
 *     responses:
 *       200:
 *         description: Account updated successfully
 *       400:
 *         $ref: '#/components/schemas/ValidationError'
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.put('/:accountId', authenticate, [
  param('accountId')
    .isUUID()
    .withMessage('Valid account ID is required'),
  body('nickname')
    .optional()
    .isLength({ min: 2, max: 100 })
    .withMessage('Nickname must be between 2 and 100 characters'),
  body('isPrimary')
    .optional()
    .isBoolean()
    .withMessage('isPrimary must be a boolean')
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

    const account = await accountService.updateAccount(req.user.id, req.params.accountId, req.body);

    res.json({
      success: true,
      message: 'Account updated successfully',
      data: { account },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error updating account:`, error);
    
    if (error.message === 'Account not found') {
      return res.status(404).json({
        success: false,
        message: 'Account not found',
        error: 'ACCOUNT_NOT_FOUND',
        requestId: req.requestId
      });
    }

    if (error.message === 'No fields to update') {
      return res.status(400).json({
        success: false,
        message: 'No valid fields to update',
        error: 'NO_UPDATE_FIELDS',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to update account',
      error: 'ACCOUNT_UPDATE_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/accounts/{accountId}/close:
 *   post:
 *     summary: Close an account
 *     tags: [Accounts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accountId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Account ID
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AccountCloseRequest'
 *     responses:
 *       200:
 *         description: Account closed successfully
 *       400:
 *         description: Account cannot be closed
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.post('/:accountId/close', authenticate, [
  param('accountId')
    .isUUID()
    .withMessage('Valid account ID is required'),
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
    const account = await accountService.closeAccount(req.user.id, req.params.accountId, reason);

    res.json({
      success: true,
      message: 'Account closed successfully',
      data: { account },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error closing account:`, error);
    
    if (error.message === 'Account not found or already closed') {
      return res.status(404).json({
        success: false,
        message: 'Account not found or already closed',
        error: 'ACCOUNT_NOT_FOUND',
        requestId: req.requestId
      });
    }

    if (error.message === 'Account must have zero balance to close') {
      return res.status(400).json({
        success: false,
        message: 'Account must have zero balance to close',
        error: 'ACCOUNT_HAS_BALANCE',
        requestId: req.requestId
      });
    }

    if (error.message.includes('Cannot close primary account')) {
      return res.status(400).json({
        success: false,
        message: error.message,
        error: 'CANNOT_CLOSE_PRIMARY_ACCOUNT',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to close account',
      error: 'ACCOUNT_CLOSURE_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/accounts/{accountId}/freeze:
 *   post:
 *     summary: Freeze an account
 *     tags: [Accounts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accountId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Account ID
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
 *         description: Account frozen successfully
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       403:
 *         $ref: '#/components/schemas/ForbiddenError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.post('/:accountId/freeze', authenticate, authorize(['admin', 'manager']), [
  param('accountId')
    .isUUID()
    .withMessage('Valid account ID is required'),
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

    const reason = req.body.reason || 'Security hold';
    const account = await accountService.freezeAccount(req.user.id, req.params.accountId, reason);

    res.json({
      success: true,
      message: 'Account frozen successfully',
      data: { account },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error freezing account:`, error);
    
    if (error.message === 'Account not found or not active') {
      return res.status(404).json({
        success: false,
        message: 'Account not found or not active',
        error: 'ACCOUNT_NOT_FOUND',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to freeze account',
      error: 'ACCOUNT_FREEZE_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/accounts/{accountId}/unfreeze:
 *   post:
 *     summary: Unfreeze an account
 *     tags: [Accounts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accountId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Account ID
 *     responses:
 *       200:
 *         description: Account unfrozen successfully
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       403:
 *         $ref: '#/components/schemas/ForbiddenError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.post('/:accountId/unfreeze', authenticate, authorize(['admin', 'manager']), [
  param('accountId')
    .isUUID()
    .withMessage('Valid account ID is required')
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

    const account = await accountService.unfreezeAccount(req.user.id, req.params.accountId);

    res.json({
      success: true,
      message: 'Account unfrozen successfully',
      data: { account },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error unfreezing account:`, error);
    
    if (error.message === 'Account not found or not frozen') {
      return res.status(404).json({
        success: false,
        message: 'Account not found or not frozen',
        error: 'ACCOUNT_NOT_FOUND',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to unfreeze account',
      error: 'ACCOUNT_UNFREEZE_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/accounts/{accountId}/balance:
 *   get:
 *     summary: Get account balance
 *     tags: [Accounts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accountId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Account ID
 *     responses:
 *       200:
 *         description: Balance retrieved successfully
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
 *                     balance:
 *                       type: string
 *                       example: "1250.50"
 *                     availableBalance:
 *                       type: string
 *                       example: "1200.50"
 *                     lastUpdated:
 *                       type: string
 *                       format: date-time
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.get('/:accountId/balance', authenticate, [
  param('accountId')
    .isUUID()
    .withMessage('Valid account ID is required')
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

    const balance = await accountService.getAccountBalance(req.user.id, req.params.accountId);

    res.json({
      success: true,
      message: 'Balance retrieved successfully',
      data: balance,
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error getting balance:`, error);
    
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
      message: 'Failed to retrieve balance',
      error: 'BALANCE_RETRIEVAL_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/accounts/{accountId}/statement:
 *   get:
 *     summary: Get account statement
 *     tags: [Accounts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accountId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Account ID
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date for statement period
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *         description: End date for statement period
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
 *           default: 50
 *         description: Items per page
 *     responses:
 *       200:
 *         description: Statement generated successfully
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         $ref: '#/components/schemas/NotFoundError'
 */
router.get('/:accountId/statement', authenticate, [
  param('accountId')
    .isUUID()
    .withMessage('Valid account ID is required'),
  query('startDate')
    .optional()
    .isISO8601()
    .withMessage('Start date must be a valid date'),
  query('endDate')
    .optional()
    .isISO8601()
    .withMessage('End date must be a valid date'),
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

    const options = {
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 50
    };

    const statement = await accountService.getAccountStatement(req.user.id, req.params.accountId, options);

    res.json({
      success: true,
      message: 'Statement generated successfully',
      data: statement,
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error generating statement:`, error);
    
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
      message: 'Failed to generate statement',
      error: 'STATEMENT_GENERATION_FAILED',
      requestId: req.requestId
    });
  }
});

module.exports = router;
