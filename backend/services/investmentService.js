const { query } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class InvestmentService {
  /**
   * Create investment portfolio for user
   * @param {string} userId - User ID
   * @param {object} portfolioData - Portfolio information
   * @returns {object} - Created portfolio
   */
  async createPortfolio(userId, portfolioData) {
    const {
      name,
      description,
      riskTolerance = 'moderate',
      investmentGoal = 'growth',
      targetAmount = null
    } = portfolioData;

    try {
      // Check if user already has a portfolio
      const existingPortfolioResult = await query(
        'SELECT id FROM investment_portfolios WHERE user_id = $1',
        [userId]
      );

      if (existingPortfolioResult.rows.length > 0) {
        throw new Error('User already has an investment portfolio');
      }

      // Create portfolio
      const result = await query(
        `INSERT INTO investment_portfolios 
         (user_id, name, description, risk_tolerance, investment_goal, target_amount, 
          total_value, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, 0.00, NOW(), NOW())
         RETURNING *`,
        [userId, name, description, riskTolerance, investmentGoal, targetAmount]
      );

      const portfolio = result.rows[0];

      // Log portfolio creation
      await this.logInvestmentAction(userId, portfolio.id, 'CREATE_PORTFOLIO', {
        name,
        riskTolerance,
        investmentGoal
      });

      return portfolio;

    } catch (error) {
      console.error('Error creating portfolio:', error);
      throw error;
    }
  }

  /**
   * Get user's investment portfolio
   * @param {string} userId - User ID
   * @returns {object} - Portfolio with holdings
   */
  async getUserPortfolio(userId) {
    try {
      // Get portfolio
      const portfolioResult = await query(
        'SELECT * FROM investment_portfolios WHERE user_id = $1',
        [userId]
      );

      if (portfolioResult.rows.length === 0) {
        // Return empty portfolio structure instead of throwing error
        return {
          portfolio: null,
          holdings: [],
          summary: {
            totalValue: 0,
            totalInvested: 0,
            totalGainLoss: 0,
            totalGainLossPercent: 0,
            holdingsCount: 0
          }
        };
      }

      const portfolio = portfolioResult.rows[0];

      // Get holdings with current prices
      const holdingsResult = await query(
        `SELECT ih.*, s.current_price, s.price_change_24h, s.price_change_percent_24h,
                (ih.quantity * s.current_price) as current_value
         FROM investment_holdings ih
         LEFT JOIN securities s ON ih.security_id = s.id
         WHERE ih.portfolio_id = $1
         ORDER BY ih.created_at DESC`,
        [portfolio.id]
      );

      const holdings = holdingsResult.rows.map(holding => ({
        id: holding.id,
        securityId: holding.security_id,
        securityType: holding.security_type,
        symbol: holding.symbol,
        quantity: holding.quantity,
        averageCost: holding.average_cost,
        currentPrice: holding.current_price,
        currentValue: holding.current_value,
        totalReturn: holding.current_value - (holding.quantity * holding.average_cost),
        totalReturnPercent: ((holding.current_value - (holding.quantity * holding.average_cost)) / (holding.quantity * holding.average_cost)) * 100,
        priceChange24h: holding.price_change_24h,
        priceChangePercent24h: holding.price_change_percent_24h,
        purchasedAt: holding.created_at
      }));

      // Calculate portfolio totals
      const totalValue = holdings.reduce((sum, holding) => sum + parseFloat(holding.currentValue || 0), 0);
      const totalCost = holdings.reduce((sum, holding) => sum + (holding.quantity * holding.average_cost), 0);
      const totalReturn = totalValue - totalCost;
      const totalReturnPercent = totalCost > 0 ? (totalReturn / totalCost) * 100 : 0;

      // Get asset allocation
      const assetAllocation = this.calculateAssetAllocation(holdings);

      // Get performance data
      const performance = await this.getPortfolioPerformance(portfolio.id);

      return {
        portfolio: {
          ...portfolio,
          totalValue,
          totalCost,
          totalReturn,
          totalReturnPercent,
          holdingsCount: holdings.length
        },
        holdings,
        assetAllocation,
        performance
      };

    } catch (error) {
      console.error('Error getting user portfolio:', error);
      throw error;
    }
  }

  /**
   * Buy security for portfolio
   * @param {string} userId - User ID
   * @param {object} orderData - Order information
   * @returns {object} - Order result
   */
  async buySecurity(userId, orderData) {
    const {
      securityId,
      quantity,
      orderType = 'market', // market, limit
      limitPrice = null
    } = orderData;

    const client = await query.getClient();

    try {
      await client.query('BEGIN');

      // Get user's portfolio
      const portfolioResult = await client.query(
        'SELECT * FROM investment_portfolios WHERE user_id = $1',
        [userId]
      );

      if (portfolioResult.rows.length === 0) {
        throw new Error('Investment portfolio not found');
      }

      const portfolio = portfolioResult.rows[0];

      // Get security details
      const securityResult = await client.query(
        'SELECT * FROM securities WHERE id = $1 AND is_active = true',
        [securityId]
      );

      if (securityResult.rows.length === 0) {
        throw new Error('Security not found or inactive');
      }

      const security = securityResult.rows[0];
      const currentPrice = parseFloat(security.current_price);
      const orderPrice = orderType === 'limit' ? parseFloat(limitPrice) : currentPrice;

      if (orderType === 'limit' && limitPrice && currentPrice > limitPrice) {
        throw new Error('Market price is above limit price');
      }

      const totalCost = quantity * orderPrice;

      // Check if user has sufficient funds
      const accountResult = await client.query(
        'SELECT * FROM accounts WHERE user_id = $1 AND status = $2 ORDER BY is_primary DESC LIMIT 1',
        [userId, 'active']
      );

      if (accountResult.rows.length === 0) {
        throw new Error('No active account found');
      }

      const account = accountResult.rows[0];
      const availableBalance = parseFloat(account.available_balance);

      if (availableBalance < totalCost) {
        throw new Error('Insufficient funds for this investment');
      }

      // Create investment order
      const orderResult = await client.query(
        `INSERT INTO investment_orders 
         (user_id, portfolio_id, security_id, order_type, quantity, price, total_amount, 
          status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', NOW(), NOW())
         RETURNING *`,
        [userId, portfolio.id, securityId, orderType, quantity, orderPrice, totalCost]
      );

      const order = orderResult.rows[0];

      // Process the order
      await this.processInvestmentOrder(client, order, account, security);

      await client.query('COMMIT');

      // Log purchase
      await this.logInvestmentAction(userId, order.id, 'BUY_SECURITY', {
        securityId,
        symbol: security.symbol,
        quantity,
        price: orderPrice,
        totalCost
      });

      return {
        order,
        message: 'Security purchased successfully'
      };

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error buying security:', error);
      throw error;
    }
  }

  /**
   * Sell security from portfolio
   * @param {string} userId - User ID
   * @param {object} orderData - Order information
   * @returns {object} - Order result
   */
  async sellSecurity(userId, orderData) {
    const {
      securityId,
      quantity,
      orderType = 'market',
      limitPrice = null
    } = orderData;

    const client = await query.getClient();

    try {
      await client.query('BEGIN');

      // Get user's portfolio
      const portfolioResult = await client.query(
        'SELECT * FROM investment_portfolios WHERE user_id = $1',
        [userId]
      );

      if (portfolioResult.rows.length === 0) {
        throw new Error('Investment portfolio not found');
      }

      const portfolio = portfolioResult.rows[0];

      // Get current holding
      const holdingResult = await client.query(
        'SELECT * FROM investment_holdings WHERE portfolio_id = $1 AND security_id = $2',
        [portfolio.id, securityId]
      );

      if (holdingResult.rows.length === 0) {
        throw new Error('No holding found for this security');
      }

      const holding = holdingResult.rows[0];

      if (holding.quantity < quantity) {
        throw new Error('Insufficient quantity to sell');
      }

      // Get security details
      const securityResult = await client.query(
        'SELECT * FROM securities WHERE id = $1 AND is_active = true',
        [securityId]
      );

      if (securityResult.rows.length === 0) {
        throw new Error('Security not found or inactive');
      }

      const security = securityResult.rows[0];
      const currentPrice = parseFloat(security.current_price);
      const orderPrice = orderType === 'limit' ? parseFloat(limitPrice) : currentPrice;

      if (orderType === 'limit' && limitPrice && currentPrice < limitPrice) {
        throw new Error('Market price is below limit price');
      }

      const totalValue = quantity * orderPrice;

      // Create investment order
      const orderResult = await client.query(
        `INSERT INTO investment_orders 
         (user_id, portfolio_id, security_id, order_type, quantity, price, total_amount, 
          status, created_at, updated_at)
         VALUES ($1, $2, $3, 'sell', $4, $5, $6, 'pending', NOW(), NOW())
         RETURNING *`,
        [userId, portfolio.id, securityId, quantity, orderPrice, totalValue]
      );

      const order = orderResult.rows[0];

      // Process the sell order
      await this.processSellOrder(client, order, account, security, holding);

      await client.query('COMMIT');

      // Log sale
      await this.logInvestmentAction(userId, order.id, 'SELL_SECURITY', {
        securityId,
        symbol: security.symbol,
        quantity,
        price: orderPrice,
        totalValue
      });

      return {
        order,
        message: 'Security sold successfully'
      };

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error selling security:', error);
      throw error;
    }
  }

  /**
   * Get available securities
   * @param {object} options - Query options
   * @returns {object} - Securities with pagination
   */
  async getAvailableSecurities(options = {}) {
    const {
      page = 1,
      limit = 50,
      type = null,
      search = null
    } = options;

    const offset = (page - 1) * limit;

    try {
      let queryText = `
        SELECT s.*, COUNT(*) OVER() as total_count
        FROM securities s
        WHERE s.is_active = true
      `;
      let queryParams = [];
      let paramIndex = 1;

      if (type) {
        queryText += ` AND s.type = $${paramIndex++}`;
        queryParams.push(type);
      }

      if (search) {
        queryText += ` AND (s.symbol ILIKE $${paramIndex++} OR s.name ILIKE $${paramIndex++})`;
        queryParams.push(`%${search}%`, `%${search}%`);
      }

      queryText += `
        ORDER BY s.market_cap DESC
        LIMIT $${paramIndex++} OFFSET $${paramIndex++}
      `;
      queryParams.push(limit, offset);

      const result = await query(queryText, queryParams);

      const totalCount = result.rows.length > 0 
        ? parseInt(result.rows[0].total_count)
        : 0;

      const securities = result.rows.map(security => ({
        id: security.id,
        symbol: security.symbol,
        name: security.name,
        type: security.type,
        currentPrice: security.current_price,
        priceChange24h: security.price_change_24h,
        priceChangePercent24h: security.price_change_percent_24h,
        marketCap: security.market_cap,
        volume24h: security.volume_24h,
        peRatio: security.pe_ratio,
        dividend: security.dividend,
        dividendYield: security.dividend_yield,
        description: security.description
      }));

      return {
        securities,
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
      console.error('Error getting available securities:', error);
      throw error;
    }
  }

  /**
   * Get portfolio performance data
   * @param {string} portfolioId - Portfolio ID
   * @param {object} options - Query options
   * @returns {object} - Performance data
   */
  async getPortfolioPerformance(portfolioId, options = {}) {
    const { period = '1M' } = options;

    try {
      // Get historical portfolio values
      const periodMap = {
        '1D': '1 day',
        '1W': '1 week',
        '1M': '1 month',
        '3M': '3 months',
        '6M': '6 months',
        '1Y': '1 year',
        'ALL': '10 years'
      };

      const timePeriod = periodMap[period] || '1 month';

      const result = await query(
        `SELECT date, portfolio_value, total_return, total_return_percent
         FROM portfolio_performance
         WHERE portfolio_id = $1 AND date >= NOW() - INTERVAL '${timePeriod}'
         ORDER BY date ASC`,
        [portfolioId]
      );

      // Calculate performance metrics
      const values = result.rows.map(row => parseFloat(row.portfolio_value));
      const returns = result.rows.map(row => parseFloat(row.total_return_percent));

      const performance = {
        period,
        data: result.rows,
        metrics: this.calculatePerformanceMetrics(values, returns)
      };

      return performance;

    } catch (error) {
      console.error('Error getting portfolio performance:', error);
      throw error;
    }
  }

  /**
   * Process investment order
   * @param {object} client - Database client
   * @param {object} order - Order details
   * @param {object} account - Account details
   * @param {object} security - Security details
   */
  async processInvestmentOrder(client, order, account, security) {
    const totalCost = parseFloat(order.total_amount);

    // Deduct from account
    await client.query(
      `UPDATE accounts 
       SET balance = balance - $1, available_balance = available_balance - $1, updated_at = NOW()
       WHERE id = $2`,
      [totalCost, account.id]
    );

    // Update or create holding
    const holdingResult = await client.query(
      'SELECT * FROM investment_holdings WHERE portfolio_id = $1 AND security_id = $2',
      [order.portfolio_id, order.security_id]
    );

    if (holdingResult.rows.length === 0) {
      // Create new holding
      await client.query(
        `INSERT INTO investment_holdings 
         (portfolio_id, security_id, security_type, symbol, quantity, average_cost, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
        [
          order.portfolio_id,
          order.security_id,
          security.type,
          security.symbol,
          order.quantity,
          order.price
        ]
      );
    } else {
      // Update existing holding
      const holding = holdingResult.rows[0];
      const newQuantity = holding.quantity + order.quantity;
      const newAverageCost = ((holding.quantity * holding.average_cost) + (order.quantity * order.price)) / newQuantity;

      await client.query(
        `UPDATE investment_holdings 
         SET quantity = $1, average_cost = $2, updated_at = NOW()
         WHERE id = $3`,
        [newQuantity, newAverageCost, holding.id]
      );
    }

    // Update portfolio total value
    await this.updatePortfolioValue(client, order.portfolio_id);

    // Update order status
    await client.query(
      `UPDATE investment_orders 
       SET status = 'completed', completed_at = NOW(), updated_at = NOW()
       WHERE id = $1`,
      [order.id]
    );
  }

  /**
   * Process sell order
   * @param {object} client - Database client
   * @param {object} order - Order details
   * @param {object} account - Account details
   * @param {object} security - Security details
   * @param {object} holding - Current holding
   */
  async processSellOrder(client, order, account, security, holding) {
    const totalValue = parseFloat(order.total_amount);

    // Add to account
    await client.query(
      `UPDATE accounts 
       SET balance = balance + $1, available_balance = available_balance + $1, updated_at = NOW()
       WHERE id = $2`,
      [totalValue, account.id]
    );

    // Update holding
    const newQuantity = holding.quantity - order.quantity;

    if (newQuantity === 0) {
      // Remove holding
      await client.query(
        'DELETE FROM investment_holdings WHERE id = $1',
        [holding.id]
      );
    } else {
      // Update holding
      await client.query(
        `UPDATE investment_holdings 
         SET quantity = $1, updated_at = NOW()
         WHERE id = $2`,
        [newQuantity, holding.id]
      );
    }

    // Update portfolio total value
    await this.updatePortfolioValue(client, order.portfolio_id);

    // Update order status
    await client.query(
      `UPDATE investment_orders 
       SET status = 'completed', completed_at = NOW(), updated_at = NOW()
       WHERE id = $1`,
      [order.id]
    );
  }

  /**
   * Update portfolio total value
   * @param {object} client - Database client
   * @param {string} portfolioId - Portfolio ID
   */
  async updatePortfolioValue(client, portfolioId) {
    const result = await client.query(
      `SELECT SUM(ih.quantity * s.current_price) as total_value
       FROM investment_holdings ih
       LEFT JOIN securities s ON ih.security_id = s.id
       WHERE ih.portfolio_id = $1`,
      [portfolioId]
    );

    const totalValue = parseFloat(result.rows[0].total_value) || 0;

    await client.query(
      `UPDATE investment_portfolios 
       SET total_value = $1, updated_at = NOW()
       WHERE id = $2`,
      [totalValue, portfolioId]
    );
  }

  /**
   * Calculate asset allocation
   * @param {array} holdings - Portfolio holdings
   * @returns {object} - Asset allocation
   */
  calculateAssetAllocation(holdings) {
    const totalValue = holdings.reduce((sum, holding) => sum + parseFloat(holding.currentValue || 0), 0);
    
    const allocation = {};
    
    holdings.forEach(holding => {
      const type = holding.securityType;
      const value = parseFloat(holding.currentValue || 0);
      
      if (!allocation[type]) {
        allocation[type] = {
          value: 0,
          percentage: 0,
          holdings: []
        };
      }
      
      allocation[type].value += value;
      allocation[type].holdings.push({
        symbol: holding.symbol,
        value: value,
        percentage: (value / totalValue) * 100
      });
    });

    // Calculate percentages
    Object.keys(allocation).forEach(type => {
      allocation[type].percentage = (allocation[type].value / totalValue) * 100;
    });

    return allocation;
  }

  /**
   * Calculate performance metrics
   * @param {array} values - Portfolio values over time
   * @param {array} returns - Returns over time
   * @returns {object} - Performance metrics
   */
  calculatePerformanceMetrics(values, returns) {
    if (values.length < 2) {
      return {
        totalReturn: 0,
        totalReturnPercent: 0,
        averageDailyReturn: 0,
        volatility: 0,
        sharpeRatio: 0,
        maxDrawdown: 0
      };
    }

    const totalReturn = values[values.length - 1] - values[0];
    const totalReturnPercent = (totalReturn / values[0]) * 100;
    const averageDailyReturn = returns.reduce((sum, ret) => sum + ret, 0) / returns.length;

    // Calculate volatility (standard deviation)
    const mean = averageDailyReturn;
    const squaredDiffs = returns.map(ret => Math.pow(ret - mean, 2));
    const variance = squaredDiffs.reduce((sum, diff) => sum + diff, 0) / returns.length;
    const volatility = Math.sqrt(variance);

    // Calculate Sharpe ratio (assuming risk-free rate of 2% annually)
    const riskFreeRate = 0.02 / 252; // Daily risk-free rate
    const sharpeRatio = volatility > 0 ? (averageDailyReturn - riskFreeRate) / volatility : 0;

    // Calculate max drawdown
    let maxDrawdown = 0;
    let peak = values[0];
    
    for (let i = 1; i < values.length; i++) {
      if (values[i] > peak) {
        peak = values[i];
      } else {
        const drawdown = (peak - values[i]) / peak;
        maxDrawdown = Math.max(maxDrawdown, drawdown);
      }
    }

    return {
      totalReturn,
      totalReturnPercent,
      averageDailyReturn,
      volatility,
      sharpeRatio,
      maxDrawdown: maxDrawdown * 100 // As percentage
    };
  }

  /**
   * Log investment action for audit purposes
   * @param {string} userId - User ID
   * @param {string} resourceId - Resource ID
   * @param {string} action - Action performed
   * @param {object} details - Action details
   */
  async logInvestmentAction(userId, resourceId, action, details = {}) {
    try {
      await query(
        `INSERT INTO audit_logs (action, resource_type, resource_id, user_id, new_values, created_at)
         VALUES ($1, 'investment', $2, $3, $4, NOW())`,
        [action, resourceId, userId, JSON.stringify(details)]
      );
    } catch (error) {
      console.error('Error logging investment action:', error);
    }
  }
}

module.exports = new InvestmentService();
