const express = require('express');
const { authenticateUser: authenticate } = require('../middleware/user-auth');
const investmentService = require('../services/investmentService');
const { body, param, query } = require('express-validator');

const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     PortfolioRequest:
 *       type: object
 *       required:
 *         - name
 *       properties:
 *         name:
 *           type: string
 *           minLength: 2
 *           maxLength: 100
 *           description: Portfolio name
 *         description:
 *           type: string
 *           maxLength: 500
 *           description: Portfolio description
 *         riskTolerance:
 *           type: string
 *           enum: [conservative, moderate, aggressive]
 *           default: moderate
 *           description: Risk tolerance level
 *         investmentGoal:
 *           type: string
 *           enum: [growth, income, balanced]
 *           default: growth
 *           description: Investment goal
 *         targetAmount:
 *           type: string
 *           pattern: ^\d+(\.\d{1,2})?$
 *           description: Target investment amount
 * 
 *     BuyOrderRequest:
 *       type: object
 *       required:
 *         - securityId
 *         - quantity
 *       properties:
 *         securityId:
 *           type: string
 *           format: uuid
 *           description: Security ID to buy
 *         quantity:
 *           type: integer
 *           minimum: 1
 *           description: Number of shares/units
 *         orderType:
 *           type: string
 *           enum: [market, limit]
 *           default: market
 *           description: Order type
 *         limitPrice:
 *           type: string
 *           pattern: ^\d+(\.\d{1,2})?$
 *           description: Limit price (required for limit orders)
 * 
 *     SellOrderRequest:
 *       type: object
 *       required:
 *         - securityId
 *         - quantity
 *       properties:
 *         securityId:
 *           type: string
 *           format: uuid
 *           description: Security ID to sell
 *         quantity:
 *           type: integer
 *           minimum: 1
 *           description: Number of shares/units
 *         orderType:
 *           type: string
 *           enum: [market, limit]
 *           default: market
 *           description: Order type
 *         limitPrice:
 *           type: string
 *           pattern: ^\d+(\.\d{1,2})?$
 *           description: Limit price (required for limit orders)
 */

/**
 * @swagger
 * /api/investments/portfolio:
 *   post:
 *     summary: Create investment portfolio
 *     tags: [Investments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PortfolioRequest'
 *     responses:
 *       201:
 *         description: Portfolio created successfully
 *       400:
 *         $ref: '#/components/schemas/ValidationError'
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       409:
 *         description: User already has a portfolio
 */
router.post('/portfolio', authenticate, [
  body('name')
    .isLength({ min: 2, max: 100 })
    .withMessage('Portfolio name must be between 2 and 100 characters'),
  body('description')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Description must be less than 500 characters'),
  body('riskTolerance')
    .optional()
    .isIn(['conservative', 'moderate', 'aggressive'])
    .withMessage('Risk tolerance must be conservative, moderate, or aggressive'),
  body('investmentGoal')
    .optional()
    .isIn(['growth', 'income', 'balanced'])
    .withMessage('Investment goal must be growth, income, or balanced'),
  body('targetAmount')
    .optional()
    .matches(/^\d+(\.\d{1,2})?$/)
    .withMessage('Target amount must be a valid monetary amount')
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

    const portfolio = await investmentService.createPortfolio(req.user.id, req.body);

    res.status(201).json({
      success: true,
      message: 'Portfolio created successfully',
      data: { portfolio },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error creating portfolio:`, error);
    
    if (error.message === 'User already has an investment portfolio') {
      return res.status(409).json({
        success: false,
        message: 'You already have an investment portfolio',
        error: 'PORTFOLIO_EXISTS',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to create portfolio',
      error: 'PORTFOLIO_CREATION_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/investments/portfolio:
 *   get:
 *     summary: Get user's investment portfolio
 *     tags: [Investments]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Portfolio retrieved successfully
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
 *                     portfolio:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         name:
 *                           type: string
 *                         totalValue:
 *                           type: string
 *                         totalReturn:
 *                           type: string
 *                         totalReturnPercent:
 *                           type: string
 *                     holdings:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           symbol:
 *                             type: string
 *                           quantity:
 *                             type: integer
 *                           averageCost:
 *                             type: string
 *                           currentPrice:
 *                             type: string
 *                           currentValue:
 *                             type: string
 *                           totalReturn:
 *                             type: string
 *                     assetAllocation:
 *                       type: object
 *                     performance:
 *                       type: object
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         description: Portfolio not found
 */
router.get('/portfolio', authenticate, async (req, res) => {
  try {
    const portfolio = await investmentService.getUserPortfolio(req.user.id);

    res.json({
      success: true,
      message: 'Portfolio retrieved successfully',
      data: portfolio,
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error getting portfolio:`, error);
    
    if (error.message === 'Investment portfolio not found') {
      return res.status(404).json({
        success: false,
        message: 'Investment portfolio not found',
        error: 'PORTFOLIO_NOT_FOUND',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to retrieve portfolio',
      error: 'PORTFOLIO_RETRIEVAL_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/investments/securities:
 *   get:
 *     summary: Get available securities
 *     tags: [Investments]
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
 *           default: 50
 *         description: Items per page
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [stock, bond, mutual_fund, etf]
 *         description: Security type filter
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search term for symbol or name
 *     responses:
 *       200:
 *         description: Securities retrieved successfully
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 */
router.get('/securities', authenticate, [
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
    .isIn(['stock', 'bond', 'mutual_fund', 'etf'])
    .withMessage('Type must be stock, bond, mutual_fund, or etf')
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
      limit: parseInt(req.query.limit) || 50,
      type: req.query.type,
      search: req.query.search
    };

    const result = await investmentService.getAvailableSecurities(options);

    res.json({
      success: true,
      message: 'Securities retrieved successfully',
      data: result,
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error getting securities:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve securities',
      error: 'SECURITIES_RETRIEVAL_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/investments/buy:
 *   post:
 *     summary: Buy security
 *     tags: [Investments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/BuyOrderRequest'
 *     responses:
 *       201:
 *         description: Security purchased successfully
 *       400:
 *         $ref: '#/components/schemas/ValidationError'
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         description: Portfolio or security not found
 *       409:
 *         description: Insufficient funds or market conditions
 */
router.post('/buy', authenticate, [
  body('securityId')
    .isUUID()
    .withMessage('Valid security ID is required'),
  body('quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be a positive integer'),
  body('orderType')
    .optional()
    .isIn(['market', 'limit'])
    .withMessage('Order type must be market or limit'),
  body('limitPrice')
    .if(body('orderType').equals('limit'))
    .matches(/^\d+(\.\d{1,2})?$/)
    .withMessage('Limit price must be a valid monetary amount')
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

    if (req.body.orderType === 'limit' && !req.body.limitPrice) {
      return res.status(400).json({
        success: false,
        message: 'Limit price is required for limit orders',
        error: 'LIMIT_PRICE_REQUIRED',
        requestId: req.requestId
      });
    }

    const result = await investmentService.buySecurity(req.user.id, req.body);

    res.status(201).json({
      success: true,
      message: result.message,
      data: { order: result.order },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error buying security:`, error);
    
    if (error.message === 'Investment portfolio not found') {
      return res.status(404).json({
        success: false,
        message: 'Investment portfolio not found',
        error: 'PORTFOLIO_NOT_FOUND',
        requestId: req.requestId
      });
    }

    if (error.message === 'Security not found or inactive') {
      return res.status(404).json({
        success: false,
        message: 'Security not found or inactive',
        error: 'SECURITY_NOT_FOUND',
        requestId: req.requestId
      });
    }

    if (error.message === 'Insufficient funds for this investment') {
      return res.status(409).json({
        success: false,
        message: 'Insufficient funds for this investment',
        error: 'INSUFFICIENT_FUNDS',
        requestId: req.requestId
      });
    }

    if (error.message === 'Market price is above limit price') {
      return res.status(409).json({
        success: false,
        message: 'Market price is above limit price',
        error: 'LIMIT_PRICE_EXCEEDED',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to buy security',
      error: 'BUY_ORDER_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/investments/sell:
 *   post:
 *     summary: Sell security
 *     tags: [Investments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SellOrderRequest'
 *     responses:
 *       201:
 *         description: Security sold successfully
 *       400:
 *         $ref: '#/components/schemas/ValidationError'
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         description: Portfolio, security, or holding not found
 *       409:
 *         description: Insufficient quantity or market conditions
 */
router.post('/sell', authenticate, [
  body('securityId')
    .isUUID()
    .withMessage('Valid security ID is required'),
  body('quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be a positive integer'),
  body('orderType')
    .optional()
    .isIn(['market', 'limit'])
    .withMessage('Order type must be market or limit'),
  body('limitPrice')
    .if(body('orderType').equals('limit'))
    .matches(/^\d+(\.\d{1,2})?$/)
    .withMessage('Limit price must be a valid monetary amount')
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

    if (req.body.orderType === 'limit' && !req.body.limitPrice) {
      return res.status(400).json({
        success: false,
        message: 'Limit price is required for limit orders',
        error: 'LIMIT_PRICE_REQUIRED',
        requestId: req.requestId
      });
    }

    const result = await investmentService.sellSecurity(req.user.id, req.body);

    res.status(201).json({
      success: true,
      message: result.message,
      data: { order: result.order },
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error selling security:`, error);
    
    if (error.message === 'Investment portfolio not found') {
      return res.status(404).json({
        success: false,
        message: 'Investment portfolio not found',
        error: 'PORTFOLIO_NOT_FOUND',
        requestId: req.requestId
      });
    }

    if (error.message === 'Security not found or inactive') {
      return res.status(404).json({
        success: false,
        message: 'Security not found or inactive',
        error: 'SECURITY_NOT_FOUND',
        requestId: req.requestId
      });
    }

    if (error.message === 'No holding found for this security') {
      return res.status(404).json({
        success: false,
        message: 'No holding found for this security',
        error: 'HOLDING_NOT_FOUND',
        requestId: req.requestId
      });
    }

    if (error.message === 'Insufficient quantity to sell') {
      return res.status(409).json({
        success: false,
        message: 'Insufficient quantity to sell',
        error: 'INSUFFICIENT_QUANTITY',
        requestId: req.requestId
      });
    }

    if (error.message === 'Market price is below limit price') {
      return res.status(409).json({
        success: false,
        message: 'Market price is below limit price',
        error: 'LIMIT_PRICE_NOT_MET',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to sell security',
      error: 'SELL_ORDER_FAILED',
      requestId: req.requestId
    });
  }
});

/**
 * @swagger
 * /api/investments/portfolio/performance:
 *   get:
 *     summary: Get portfolio performance data
 *     tags: [Investments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: period
 *         schema:
 *           type: string
 *           enum: [1D, 1W, 1M, 3M, 6M, 1Y, ALL]
 *           default: 1M
 *         description: Time period for performance data
 *     responses:
 *       200:
 *         description: Performance data retrieved successfully
 *       401:
 *         $ref: '#/components/schemas/UnauthorizedError'
 *       404:
 *         description: Portfolio not found
 */
router.get('/portfolio/performance', authenticate, [
  query('period')
    .optional()
    .isIn(['1D', '1W', '1M', '3M', '6M', '1Y', 'ALL'])
    .withMessage('Period must be 1D, 1W, 1M, 3M, 6M, 1Y, or ALL')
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

    // Get user's portfolio first
    const portfolio = await investmentService.getUserPortfolio(req.user.id);
    
    const options = {
      period: req.query.period || '1M'
    };

    const performance = await investmentService.getPortfolioPerformance(portfolio.portfolio.id, options);

    res.json({
      success: true,
      message: 'Performance data retrieved successfully',
      data: performance,
      requestId: req.requestId
    });

  } catch (error) {
    console.error(`[${req.requestId}] Error getting performance data:`, error);
    
    if (error.message === 'Investment portfolio not found') {
      return res.status(404).json({
        success: false,
        message: 'Investment portfolio not found',
        error: 'PORTFOLIO_NOT_FOUND',
        requestId: req.requestId
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to retrieve performance data',
      error: 'PERFORMANCE_DATA_FAILED',
      requestId: req.requestId
    });
  }
});

module.exports = router;
