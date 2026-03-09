const express = require('express');
const { query } = require('../config/database');
const { authenticate, requireKYC } = require('../middleware/auth');
const { validate, schemas, validateUUID } = require('../middleware/validation');

const router = express.Router();

// Market data service (requires real market data API integration)
const getMarketData = async (symbol) => {
  // This function requires integration with a real market data API
  // such as Alpha Vantage, IEX Cloud, or Yahoo Finance API
  throw new Error('Market data service not configured. Please integrate with a real market data API.');
};

// Shared handler used by both /portfolios and /portfolio
const getPortfoliosHandler = async (req, res) => {
  try {
    const portfoliosResult = await query(`
      SELECT id, name, type, total_value, total_invested, risk_score, is_active, created_at, updated_at
      FROM investment_portfolios
      WHERE user_id = $1
      ORDER BY created_at DESC
    `, [req.user.id]);

    const portfolios = await Promise.all(
      portfoliosResult.rows.map(async (portfolio) => {
        const holdingsResult = await query(`
          SELECT symbol, company_name, quantity, average_cost, current_price, current_value, sector
          FROM investment_holdings
          WHERE portfolio_id = $1
          ORDER BY current_value DESC
        `, [portfolio.id]);

        return {
          id: portfolio.id,
          name: portfolio.name,
          type: portfolio.type,
          totalValue: parseFloat(portfolio.total_value),
          totalInvested: parseFloat(portfolio.total_invested),
          totalReturn: parseFloat(portfolio.total_value) - parseFloat(portfolio.total_invested),
          totalReturnPercent: parseFloat(portfolio.total_invested) > 0
            ? ((parseFloat(portfolio.total_value) - parseFloat(portfolio.total_invested)) / parseFloat(portfolio.total_invested)) * 100
            : 0,
          riskScore: portfolio.risk_score,
          isActive: portfolio.is_active,
          createdAt: portfolio.created_at,
          updatedAt: portfolio.updated_at,
          holdings: holdingsResult.rows.map(holding => ({
            symbol: holding.symbol,
            companyName: holding.company_name,
            quantity: parseFloat(holding.quantity),
            averageCost: parseFloat(holding.average_cost),
            currentPrice: parseFloat(holding.current_price),
            currentValue: parseFloat(holding.current_value),
            sector: holding.sector,
            unrealizedGain: parseFloat(holding.current_value) - (parseFloat(holding.quantity) * parseFloat(holding.average_cost)),
            unrealizedGainPercent: ((parseFloat(holding.current_price) - parseFloat(holding.average_cost)) / parseFloat(holding.average_cost)) * 100
          }))
        };
      })
    );

    res.json({
      success: true,
      data: {
        portfolios,
        totalInvested: portfolios.reduce((sum, p) => sum + p.totalInvested, 0),
        totalValue: portfolios.reduce((sum, p) => sum + p.totalValue, 0)
      }
    });

  } catch (error) {
    console.error('Get portfolios error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get portfolios'
    });
  }
};

// GET /api/investments/portfolios  — canonical path
router.get('/portfolios', authenticate, getPortfoliosHandler);

// GET /api/investments/portfolio   — alias used by frontend api.js
router.get('/portfolio', authenticate, getPortfoliosHandler);

// Get specific portfolio
router.get('/portfolios/:id', authenticate, validateUUID('id'), async (req, res) => {
  try {
    const portfolioResult = await query(`
      SELECT id, name, type, total_value, total_invested, risk_score, is_active, created_at, updated_at
      FROM investment_portfolios
      WHERE id = $1 AND user_id = $2
    `, [req.params.id, req.user.id]);

    if (portfolioResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Portfolio not found'
      });
    }

    const portfolio = portfolioResult.rows[0];

    // Get holdings
    const holdingsResult = await query(`
      SELECT symbol, company_name, quantity, average_cost, current_price, current_value, sector, created_at
      FROM investment_holdings
      WHERE portfolio_id = $1
      ORDER BY current_value DESC
    `, [portfolio.id]);

    // Get portfolio performance over time (requires historical data)
    // In production, this would come from a real market data API with historical pricing
    const performanceData = [];

    res.json({
      success: true,
      data: {
        id: portfolio.id,
        name: portfolio.name,
        type: portfolio.type,
        totalValue: parseFloat(portfolio.total_value),
        totalInvested: parseFloat(portfolio.total_invested),
        totalReturn: parseFloat(portfolio.total_value) - parseFloat(portfolio.total_invested),
        totalReturnPercent: parseFloat(portfolio.total_invested) > 0 
          ? ((parseFloat(portfolio.total_value) - parseFloat(portfolio.total_invested)) / parseFloat(portfolio.total_invested)) * 100
          : 0,
        riskScore: portfolio.risk_score,
        isActive: portfolio.is_active,
        createdAt: portfolio.created_at,
        updatedAt: portfolio.updated_at,
        holdings: holdingsResult.rows.map(holding => ({
          symbol: holding.symbol,
          companyName: holding.company_name,
          quantity: parseFloat(holding.quantity),
          averageCost: parseFloat(holding.average_cost),
          currentPrice: parseFloat(holding.current_price),
          currentValue: parseFloat(holding.current_value),
          sector: holding.sector,
          unrealizedGain: parseFloat(holding.current_value) - (parseFloat(holding.quantity) * parseFloat(holding.average_cost)),
          unrealizedGainPercent: ((parseFloat(holding.current_price) - parseFloat(holding.average_cost)) / parseFloat(holding.average_cost)) * 100,
          createdAt: holding.created_at
        })),
        performance: performanceData
      }
    });

  } catch (error) {
    console.error('Get portfolio error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get portfolio'
    });
  }
});

// Create new portfolio
router.post('/portfolios', authenticate, requireKYC, validate(schemas.createPortfolio), async (req, res) => {
  const { name, type, initialInvestment } = req.body;

  try {
    // Create portfolio
    const newPortfolioResult = await query(`
      INSERT INTO investment_portfolios (user_id, name, type, total_value, total_invested, risk_score)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, name, type, total_value, total_invested, risk_score, created_at
    `, [
      req.user.id,
      name,
      type,
      initialInvestment,
      initialInvestment,
      type === 'conservative' ? 3 : type === 'moderate' ? 5 : 8
    ]);

    const newPortfolio = newPortfolioResult.rows[0];

    // Log portfolio creation
    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      req.user.id,
      'PORTFOLIO_CREATED',
      'portfolio',
      newPortfolio.id,
      JSON.stringify({ name, type, initialInvestment }),
      req.ip,
      req.get('User-Agent')
    ]);

    // Send notification
    await query(`
      INSERT INTO notifications (user_id, title, message, type, priority)
      VALUES ($1, $2, $3, $4, $5)
    `, [
      req.user.id,
      'Portfolio Created',
      `Your ${type} investment portfolio "${name}" has been created successfully.`,
      'investment',
      'medium'
    ]);

    res.status(201).json({
      success: true,
      message: 'Portfolio created successfully',
      data: {
        id: newPortfolio.id,
        name: newPortfolio.name,
        type: newPortfolio.type,
        totalValue: parseFloat(newPortfolio.total_value),
        totalInvested: parseFloat(newPortfolio.total_invested),
        riskScore: newPortfolio.risk_score,
        createdAt: newPortfolio.created_at
      }
    });

  } catch (error) {
    console.error('Create portfolio error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create portfolio'
    });
  }
});

// Execute trade (buy/sell)
router.post('/trade', authenticate, requireKYC, validate(schemas.trade), async (req, res) => {
  const { portfolioId, symbol, quantity, action, price } = req.body;

  try {
    // Check if portfolio exists and belongs to user
    const portfolioResult = await query(
      'SELECT id, name FROM investment_portfolios WHERE id = $1 AND user_id = $2 AND is_active = true',
      [portfolioId, req.user.id]
    );

    if (portfolioResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Portfolio not found or not active'
      });
    }

    // Get market data
    const marketData = await getMarketData(symbol);
    const tradePrice = price || marketData.price;
    const totalCost = quantity * tradePrice;

    // Start transaction
    await query('BEGIN');

    try {
      if (action === 'buy') {
        // Check if holding already exists
        const existingHoldingResult = await query(
          'SELECT id, quantity, average_cost FROM investment_holdings WHERE portfolio_id = $1 AND symbol = $2',
          [portfolioId, symbol]
        );

        if (existingHoldingResult.rows.length > 0) {
          // Update existing holding
          const existing = existingHoldingResult.rows[0];
          const newQuantity = parseFloat(existing.quantity) + quantity;
          const newAverageCost = ((parseFloat(existing.quantity) * parseFloat(existing.average_cost)) + totalCost) / newQuantity;

          await query(`
            UPDATE investment_holdings 
            SET quantity = $1, average_cost = $2, current_price = $3, current_value = $4, updated_at = NOW()
            WHERE id = $5
          `, [newQuantity, newAverageCost, tradePrice, newQuantity * tradePrice, existing.id]);
        } else {
          // Create new holding
          await query(`
            INSERT INTO investment_holdings (portfolio_id, symbol, company_name, quantity, average_cost, current_price, current_value)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
          `, [portfolioId, symbol, symbol, quantity, tradePrice, tradePrice, totalCost]);
        }

        // Update portfolio total value
        await query(`
          UPDATE investment_portfolios 
          SET total_value = total_value + $1, total_invested = total_invested + $1, updated_at = NOW()
          WHERE id = $2
        `, [totalCost, portfolioId]);

      } else if (action === 'sell') {
        // Check if holding exists and has enough quantity
        const holdingResult = await query(
          'SELECT id, quantity, average_cost FROM investment_holdings WHERE portfolio_id = $1 AND symbol = $2',
          [portfolioId, symbol]
        );

        if (holdingResult.rows.length === 0) {
          await query('ROLLBACK');
          return res.status(400).json({
            success: false,
            message: 'No holding found for this symbol'
          });
        }

        const holding = holdingResult.rows[0];

        if (parseFloat(holding.quantity) < quantity) {
          await query('ROLLBACK');
          return res.status(400).json({
            success: false,
            message: 'Insufficient quantity to sell'
          });
        }

        const newQuantity = parseFloat(holding.quantity) - quantity;
        const realizedGain = (tradePrice - parseFloat(holding.average_cost)) * quantity;

        if (newQuantity > 0) {
          // Update holding with reduced quantity
          await query(`
            UPDATE investment_holdings 
            SET quantity = $1, current_price = $2, current_value = $3, updated_at = NOW()
            WHERE id = $4
          `, [newQuantity, tradePrice, newQuantity * tradePrice, holding.id]);
        } else {
          // Remove holding completely
          await query('DELETE FROM investment_holdings WHERE id = $1', [holding.id]);
        }

        // Update portfolio totals
        await query(`
          UPDATE investment_portfolios 
          SET total_value = total_value - $1, updated_at = NOW()
          WHERE id = $2
        `, [totalCost, portfolioId]);
      }

      await query('COMMIT');

      // Log trade
      await query(`
        INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        req.user.id,
        action === 'buy' ? 'STOCK_BOUGHT' : 'STOCK_SOLD',
        'holding',
        portfolioId,
        JSON.stringify({ symbol, quantity, price: tradePrice, totalCost, action }),
        req.ip,
        req.get('User-Agent')
      ]);

      // Send notification
      await query(`
        INSERT INTO notifications (user_id, title, message, type, priority)
        VALUES ($1, $2, $3, $4, $5)
      `, [
        req.user.id,
        `Trade Executed: ${action.toUpperCase()} ${symbol}`,
        `Successfully ${action === 'buy' ? 'bought' : 'sold'} ${quantity} shares of ${symbol} at $${tradePrice.toFixed(2)}.`,
        'investment',
        'medium'
      ]);

      res.status(201).json({
        success: true,
        message: `Trade executed successfully`,
        data: {
          action,
          symbol,
          quantity,
          price: tradePrice,
          totalCost,
          portfolioId
        }
      });

    } catch (error) {
      await query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Trade error:', error);
    res.status(500).json({
      success: false,
      message: 'Trade failed'
    });
  }
});

// Get market data for symbols
router.get('/market/:symbols', authenticate, async (req, res) => {
  const { symbols } = req.params;
  
  if (!symbols) {
    return res.status(400).json({
      success: false,
      message: 'Symbols parameter is required'
    });
  }

  try {
    const symbolList = symbols.split(',').map(s => s.trim().toUpperCase());
    const marketData = await Promise.all(
      symbolList.map(async (symbol) => {
        return await getMarketData(symbol);
      })
    );

    res.json({
      success: true,
      data: {
        marketData
      }
    });

  } catch (error) {
    console.error('Get market data error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get market data'
    });
  }
});

// Get portfolio performance summary
router.get('/performance/summary', authenticate, async (req, res) => {
  try {
    const portfoliosResult = await query(`
      SELECT type, SUM(total_value) as total_value, SUM(total_invested) as total_invested, COUNT(*) as count
      FROM investment_portfolios
      WHERE user_id = $1 AND is_active = true
      GROUP BY type
    `, [req.user.id]);

    const summary = {
      totalInvested: 0,
      totalValue: 0,
      totalReturn: 0,
      totalReturnPercent: 0,
      byType: {}
    };

    portfoliosResult.rows.forEach(row => {
      const value = parseFloat(row.total_value);
      const invested = parseFloat(row.total_invested);
      const returnAmount = value - invested;
      const returnPercent = invested > 0 ? (returnAmount / invested) * 100 : 0;

      summary.totalInvested += invested;
      summary.totalValue += value;
      summary.byType[row.type] = {
        totalInvested: invested,
        totalValue: value,
        totalReturn: returnAmount,
        totalReturnPercent: returnPercent,
        count: parseInt(row.count)
      };
    });

    summary.totalReturn = summary.totalValue - summary.totalInvested;
    summary.totalReturnPercent = summary.totalInvested > 0 
      ? (summary.totalReturn / summary.totalInvested) * 100 
      : 0;

    res.json({
      success: true,
      data: summary
    });

  } catch (error) {
    console.error('Get performance summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get performance summary'
    });
  }
});

module.exports = router;
