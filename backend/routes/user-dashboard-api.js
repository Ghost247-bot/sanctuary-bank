const express = require('express');
const { query } = require('../config/database');
const { authenticate, requireUser } = require('../middleware/role-auth');

const router = express.Router();

// All routes require authentication and user role
router.use(authenticate);
router.use(requireUser);

// ── GET USER DASHBOARD SUMMARY ──────────────────────────────────────────────
router.get('/summary', async (req, res) => {
  try {
    const userResult = await query(`
      SELECT 
        u.id, u.email, u.first_name, u.last_name, u.phone,
        u.is_active, u.kyc_status, u.created_at,
        COALESCE(ur.name, 'customer') AS role
      FROM users u
      LEFT JOIN user_roles ur ON ur.id = u.role_id
      WHERE u.id = $1
    `, [req.user.id]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const user = userResult.rows[0];

    // Get account summary
    const accountsResult = await query(`
      SELECT 
        COUNT(*) as total_accounts,
        COALESCE(SUM(balance), 0) as total_balance
      FROM accounts
      WHERE user_id = $1 AND status = 'active'
    `, [req.user.id]);

    const accountsSummary = accountsResult.rows[0];

    // Get recent transactions count
    const transactionsResult = await query(`
      SELECT COUNT(*) as recent_transactions
      FROM transactions t
      LEFT JOIN accounts fa ON t.from_account_id = fa.id
      LEFT JOIN accounts ta ON t.to_account_id = ta.id
      WHERE (fa.user_id = $1 OR ta.user_id = $1) AND t.created_at > NOW() - INTERVAL '30 days'
    `, [req.user.id]);

    const transactionsSummary = transactionsResult.rows[0];

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          phone: user.phone,
          role: user.role,
          kycStatus: user.kyc_status,
          createdAt: user.created_at,
          isActive: user.is_active
        },
        summary: {
          totalAccounts: parseInt(accountsSummary.total_accounts),
          totalBalance: parseFloat(accountsSummary.total_balance),
          recentTransactions: parseInt(transactionsSummary.recent_transactions)
        }
      }
    });

  } catch (error) {
    console.error('Get user dashboard summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get dashboard summary'
    });
  }
});

// ── POST USER DASHBOARD CARDS ───────────────────────────────────────────────
router.post('/cards', async (req, res) => {
  try {
    const { account_id, card_type, cardholder_name } = req.body;

    if (!account_id || !card_type || !cardholder_name) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: account_id, card_type, cardholder_name'
      });
    }

    if (!['debit', 'credit'].includes(card_type)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid card_type. Must be debit or credit'
      });
    }

    const accountResult = await query(
      'SELECT id FROM accounts WHERE id = $1 AND user_id = $2',
      [account_id, req.user.id]
    );

    if (accountResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    const cardNumber = '4' + Array(15).fill(0).map(() => Math.floor(Math.random() * 10)).join('');
    const cvv = Math.floor(100 + Math.random() * 900).toString();
    const expiryDate = new Date();
    expiryDate.setFullYear(expiryDate.getFullYear() + 3);

    const result = await query(`
      INSERT INTO cards (
        account_id, card_number, cardholder_name, expiry_date, cvv,
        card_type, brand, status, daily_limit, monthly_limit
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'visa', 'active', 1000, 5000)
      RETURNING id, account_id, cardholder_name, card_type, brand, status,
                daily_limit, monthly_limit, expiry_date, created_at,
                CONCAT('****', RIGHT(card_number, 4)) as masked_number
    `, [account_id, cardNumber, cardholder_name, expiryDate, cvv, card_type]);

    res.status(201).json({
      success: true,
      message: 'Card created successfully',
      data: {
        card: {
          ...result.rows[0],
          daily_limit: parseFloat(result.rows[0].daily_limit),
          monthly_limit: parseFloat(result.rows[0].monthly_limit)
        }
      }
    });
  } catch (error) {
    console.error('Create dashboard card error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create card'
    });
  }
});

// ── GET USER PROFILE ────────────────────────────────────────────────────────
router.get('/profile', async (req, res) => {
  try {
    const userResult = await query(`
      SELECT 
        id, email, first_name, last_name, phone, date_of_birth, created_at
      FROM users
      WHERE id = $1
    `, [req.user.id]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const user = userResult.rows[0];

    res.json({
      success: true,
      data: {
        profile: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          phone: user.phone,
          dateOfBirth: user.date_of_birth,
          createdAt: user.created_at
        }
      }
    });

  } catch (error) {
    console.error('Get user profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get profile'
    });
  }
});

// ── UPDATE USER PROFILE ─────────────────────────────────────────────────────
router.patch('/profile', async (req, res) => {
  try {
    const { firstName, lastName, phone } = req.body;
    
    const updates = [];
    const params = [];
    let paramCount = 0;

    if (firstName) {
      paramCount++;
      updates.push(`first_name = $${paramCount}`);
      params.push(firstName);
    }

    if (lastName) {
      paramCount++;
      updates.push(`last_name = $${paramCount}`);
      params.push(lastName);
    }

    if (phone) {
      paramCount++;
      updates.push(`phone = $${paramCount}`);
      params.push(phone);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields to update'
      });
    }

    paramCount++;
    updates.push(`updated_at = NOW()`);
    params.push(req.user.id);

    const result = await query(`
      UPDATE users
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, email, first_name, last_name, phone
    `, params);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const user = result.rows[0];

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        profile: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          phone: user.phone
        }
      }
    });

  } catch (error) {
    console.error('Update user profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
});

// ── GET USER ACCOUNTS ───────────────────────────────────────────────────────
router.get('/accounts', async (req, res) => {
  try {
    const accountsResult = await query(`
      SELECT 
        a.id, a.account_number, a.nickname, a.balance, a.status,
        a.is_primary, a.created_at,
        at.name as account_type_name,
        at.code as account_type_code
      FROM accounts a
      LEFT JOIN account_types at ON a.account_type_id = at.id
      WHERE a.user_id = $1
      ORDER BY a.is_primary DESC, a.created_at DESC
    `, [req.user.id]);

    res.json({
      success: true,
      data: {
        accounts: accountsResult.rows.map(account => ({
          id: account.id,
          accountNumber: account.account_number,
          nickname: account.nickname,
          balance: parseFloat(account.balance),
          status: account.status,
          isPrimary: account.is_primary,
          accountType: {
            name: account.account_type_name,
            code: account.account_type_code
          },
          createdAt: account.created_at
        }))
      }
    });

  } catch (error) {
    console.error('Get user accounts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get accounts'
    });
  }
});

// ── GET USER RECENT TRANSACTIONS ────────────────────────────────────────────
router.get('/transactions/recent', async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const transactionsResult = await query(`
      SELECT 
        t.id, t.type, t.amount, t.description, t.status, t.created_at,
        fa.account_number as from_account_number,
        ta.account_number as to_account_number
      FROM transactions t
      LEFT JOIN accounts fa ON t.from_account_id = fa.id
      LEFT JOIN accounts ta ON t.to_account_id = ta.id
      WHERE (fa.user_id = $1 OR ta.user_id = $1)
      ORDER BY t.created_at DESC
      LIMIT $2
    `, [req.user.id, limit]);

    res.json({
      success: true,
      data: {
        transactions: transactionsResult.rows.map(tx => ({
          id: tx.id,
          type: tx.type,
          amount: parseFloat(tx.amount),
          description: tx.description,
          status: tx.status,
          createdAt: tx.created_at,
          fromAccount: tx.from_account_number || null,
          toAccount: tx.to_account_number || null
        }))
      }
    });

  } catch (error) {
    console.error('Get recent transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get transactions'
    });
  }
});

// ── GET USER DASHBOARD INVESTMENTS ──────────────────────────────────────────
router.get('/investments', async (req, res) => {
  try {
    const portfoliosResult = await query(`
      SELECT 
        id, name, type, total_value, total_invested, risk_score, is_active, created_at, updated_at
      FROM investment_portfolios
      WHERE user_id = $1
      ORDER BY created_at DESC
    `, [req.user.id]);

    const portfolios = await Promise.all(
      portfoliosResult.rows.map(async (portfolio) => {
        const holdingsResult = await query(`
          SELECT 
            id, symbol, company_name, quantity, average_cost, current_price, current_value, sector
          FROM investment_holdings
          WHERE portfolio_id = $1
          ORDER BY current_value DESC
        `, [portfolio.id]);

        const totalValue = parseFloat(portfolio.total_value);
        const totalInvested = parseFloat(portfolio.total_invested);
        const totalReturn = totalValue - totalInvested;
        const totalReturnPercent = totalInvested > 0 ? (totalReturn / totalInvested) * 100 : 0;

        return {
          id: portfolio.id,
          name: portfolio.name,
          type: portfolio.type,
          totalValue,
          totalInvested,
          totalReturn,
          totalReturnPercent,
          riskScore: portfolio.risk_score,
          isActive: portfolio.is_active,
          createdAt: portfolio.created_at,
          updatedAt: portfolio.updated_at,
          holdings: holdingsResult.rows.map(holding => ({
            id: holding.id,
            symbol: holding.symbol,
            companyName: holding.company_name,
            quantity: parseFloat(holding.quantity),
            averageCost: parseFloat(holding.average_cost),
            currentPrice: parseFloat(holding.current_price || holding.average_cost),
            currentValue: parseFloat(holding.current_value),
            sector: holding.sector,
            unrealizedGain: parseFloat(holding.current_value) - (parseFloat(holding.quantity) * parseFloat(holding.average_cost)),
            unrealizedGainPercent: parseFloat(holding.average_cost) > 0 
              ? ((parseFloat(holding.current_price || holding.average_cost) - parseFloat(holding.average_cost)) / parseFloat(holding.average_cost)) * 100
              : 0
          }))
        };
      })
    );

    const summary = {
      totalInvested: portfolios.reduce((sum, p) => sum + p.totalInvested, 0),
      totalValue: portfolios.reduce((sum, p) => sum + p.totalValue, 0),
      totalReturn: portfolios.reduce((sum, p) => sum + p.totalReturn, 0),
      totalReturnPercent: 0,
      portfolioCount: portfolios.length
    };

    if (summary.totalInvested > 0) {
      summary.totalReturnPercent = (summary.totalReturn / summary.totalInvested) * 100;
    }

    res.json({
      success: true,
      data: {
        portfolio: portfolios[0] || null,
        holdings: portfolios[0]?.holdings || [],
        summary
      }
    });

  } catch (error) {
    console.error('Get dashboard investments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get investments'
    });
  }
});

// ── GET USER DASHBOARD CARDS ────────────────────────────────────────────────
router.get('/cards', async (req, res) => {
  try {
    const cardsResult = await query(`
      SELECT 
        c.id, c.card_number, c.cardholder_name, c.expiry_date, c.card_type, 
        c.brand, c.status, c.daily_limit, c.monthly_limit, c.is_contactless, c.created_at,
        a.id as account_id, a.account_number, a.nickname as account_nickname, a.balance
      FROM cards c
      INNER JOIN accounts a ON c.account_id = a.id
      WHERE a.user_id = $1
      ORDER BY c.created_at DESC
    `, [req.user.id]);

    const cards = cardsResult.rows.map(card => {
      const maskedNumber = card.card_number.slice(-4).padStart(card.card_number.length, '*');
      
      return {
        id: card.id,
        cardNumber: maskedNumber,
        lastFour: card.card_number.slice(-4),
        cardholderName: card.cardholder_name,
        expiryDate: card.expiry_date,
        cardType: card.card_type,
        brand: card.brand,
        status: card.status,
        dailyLimit: parseFloat(card.daily_limit),
        monthlyLimit: parseFloat(card.monthly_limit),
        isContactless: card.is_contactless,
        createdAt: card.created_at,
        account: {
          id: card.account_id,
          accountNumber: card.account_number,
          nickname: card.account_nickname,
          balance: parseFloat(card.balance)
        }
      };
    });

    res.json({
      success: true,
      data: {
        cards
      }
    });

  } catch (error) {
    console.error('Get dashboard cards error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get cards'
    });
  }
});

// ── GET USER DASHBOARD LOANS ────────────────────────────────────────────────
router.get('/loans', async (req, res) => {
  try {
    const loansResult = await query(`
      SELECT 
        id, loan_type, amount, interest_rate, term_months, monthly_payment, 
        balance, status, purpose, application_date, approved_date, 
        first_payment_date, maturity_date, created_at
      FROM loans
      WHERE user_id = $1
      ORDER BY created_at DESC
    `, [req.user.id]);

    const loans = await Promise.all(
      loansResult.rows.map(async (loan) => {
        const paymentsResult = await query(`
          SELECT COUNT(*) as payment_count, COALESCE(SUM(amount), 0) as total_paid
          FROM loan_payments
          WHERE loan_id = $1 AND status = 'completed'
        `, [loan.id]);

        const paymentInfo = paymentsResult.rows[0];
        const amount = parseFloat(loan.amount);
        const balance = parseFloat(loan.balance);
        const paidAmount = amount - balance;
        const progressPercent = amount > 0 ? (paidAmount / amount) * 100 : 0;

        return {
          id: loan.id,
          loanType: loan.loan_type,
          amount,
          interestRate: parseFloat(loan.interest_rate),
          termMonths: loan.term_months,
          monthlyPayment: parseFloat(loan.monthly_payment),
          balance,
          paidAmount,
          progressPercent,
          status: loan.status,
          purpose: loan.purpose,
          applicationDate: loan.application_date,
          approvedDate: loan.approved_date,
          firstPaymentDate: loan.first_payment_date,
          maturityDate: loan.maturity_date,
          createdAt: loan.created_at,
          paymentCount: parseInt(paymentInfo.payment_count),
          totalPaid: parseFloat(paymentInfo.total_paid)
        };
      })
    );

    const summary = {
      totalLoans: loans.length,
      totalBorrowed: loans.reduce((sum, l) => sum + l.amount, 0),
      totalBalance: loans.reduce((sum, l) => sum + l.balance, 0),
      totalPaid: loans.reduce((sum, l) => sum + l.paidAmount, 0),
      activeLoans: loans.filter(l => l.status === 'active').length,
      monthlyPaymentTotal: loans.filter(l => l.status === 'active').reduce((sum, l) => sum + l.monthlyPayment, 0)
    };

    res.json({
      success: true,
      data: {
        loans,
        summary
      }
    });

  } catch (error) {
    console.error('Get dashboard loans error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get loans'
    });
  }
});

// ── GET USER DASHBOARD BILLS ────────────────────────────────────────────────
router.get('/bills', async (req, res) => {
  try {
    const billsResult = await query(`
      SELECT 
        b.id, b.payee_name, b.amount, b.due_date, b.frequency, b.category, 
        b.status, b.auto_pay, b.description, b.created_at,
        a.id as account_id, a.account_number, a.nickname as account_nickname
      FROM bills b
      LEFT JOIN accounts a ON b.account_id = a.id
      WHERE b.user_id = $1
      ORDER BY b.due_date ASC
    `, [req.user.id]);

    const bills = billsResult.rows.map(bill => ({
      id: bill.id,
      payeeName: bill.payee_name,
      amount: parseFloat(bill.amount),
      dueDate: bill.due_date,
      frequency: bill.frequency,
      category: bill.category,
      status: bill.status,
      autoPay: bill.auto_pay,
      description: bill.description,
      createdAt: bill.created_at,
      account: bill.account_id ? {
        id: bill.account_id,
        accountNumber: bill.account_number,
        nickname: bill.account_nickname
      } : null
    }));

    const now = new Date();
    const summary = {
      totalBills: bills.length,
      pendingBills: bills.filter(b => b.status === 'pending').length,
      overdueBills: bills.filter(b => b.status === 'overdue').length,
      paidBills: bills.filter(b => b.status === 'paid').length,
      totalPending: bills.filter(b => b.status === 'pending').reduce((sum, b) => sum + b.amount, 0),
      totalOverdue: bills.filter(b => b.status === 'overdue').reduce((sum, b) => sum + b.amount, 0),
      upcomingDue: bills.filter(b => {
        const dueDate = new Date(b.dueDate);
        const daysUntilDue = Math.ceil((dueDate - now) / (1000 * 60 * 60 * 24));
        return b.status === 'pending' && daysUntilDue <= 7 && daysUntilDue >= 0;
      }).length
    };

    res.json({
      success: true,
      data: {
        bills,
        summary
      }
    });

  } catch (error) {
    console.error('Get dashboard bills error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get bills'
    });
  }
});

// ── POST USER DASHBOARD TRANSFER ────────────────────────────────────────────
router.post('/transfer', async (req, res) => {
  try {
    const { from_account_id, to_account_id, amount, description } = req.body;

    if (!from_account_id || !to_account_id || !amount) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: from_account_id, to_account_id, amount'
      });
    }

    if (parseFloat(amount) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Transfer amount must be greater than zero'
      });
    }

    if (from_account_id === to_account_id) {
      return res.status(400).json({
        success: false,
        message: 'Cannot transfer to the same account'
      });
    }

    await query('BEGIN');

    try {
      const fromAccountResult = await query(
        'SELECT id, account_number, balance, status FROM accounts WHERE id = $1 AND user_id = $2',
        [from_account_id, req.user.id]
      );

      if (fromAccountResult.rows.length === 0) {
        await query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Source account not found or does not belong to you'
        });
      }

      const fromAccount = fromAccountResult.rows[0];

      if (fromAccount.status !== 'active') {
        await query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: 'Source account is not active'
        });
      }

      if (parseFloat(fromAccount.balance) < parseFloat(amount)) {
        await query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: 'Insufficient balance in source account'
        });
      }

      const toAccountResult = await query(
        'SELECT id, account_number, status FROM accounts WHERE id = $1',
        [to_account_id]
      );

      if (toAccountResult.rows.length === 0) {
        await query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Destination account not found'
        });
      }

      const toAccount = toAccountResult.rows[0];

      if (toAccount.status !== 'active') {
        await query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: 'Destination account is not active'
        });
      }

      await query(
        'UPDATE accounts SET balance = balance - $1, updated_at = NOW() WHERE id = $2',
        [amount, from_account_id]
      );

      await query(
        'UPDATE accounts SET balance = balance + $1, updated_at = NOW() WHERE id = $2',
        [amount, to_account_id]
      );

      const referenceNumber = `TXN${Date.now()}${Math.random().toString(36).substring(2, 9).toUpperCase()}`;

      const transactionResult = await query(`
        INSERT INTO transactions 
          (from_account_id, to_account_id, amount, type, description, status, reference_number, completed_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
        RETURNING id, amount, type, description, status, reference_number, created_at, completed_at
      `, [
        from_account_id,
        to_account_id,
        amount,
        'transfer',
        description || 'Transfer between accounts',
        'completed',
        referenceNumber
      ]);

      const transaction = transactionResult.rows[0];

      await query('COMMIT');

      await query(`
        INSERT INTO notifications (user_id, title, message, type, priority)
        VALUES ($1, $2, $3, $4, $5)
      `, [
        req.user.id,
        'Transfer Completed',
        `Successfully transferred $${parseFloat(amount).toFixed(2)} from ${fromAccount.account_number} to ${toAccount.account_number}`,
        'transaction',
        'medium'
      ]);

      res.status(201).json({
        success: true,
        message: 'Transfer completed successfully',
        data: {
          transaction: {
            id: transaction.id,
            amount: parseFloat(transaction.amount),
            type: transaction.type,
            description: transaction.description,
            status: transaction.status,
            referenceNumber: transaction.reference_number,
            createdAt: transaction.created_at,
            completedAt: transaction.completed_at
          },
          fromAccount: {
            id: fromAccount.id,
            accountNumber: fromAccount.account_number
          },
          toAccount: {
            id: toAccount.id,
            accountNumber: toAccount.account_number
          }
        }
      });

    } catch (error) {
      await query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Dashboard transfer error:', error);
    res.status(500).json({
      success: false,
      message: 'Transfer failed'
    });
  }
});

// ── GET USER DASHBOARD BANNERS ──────────────────────────────────────────────
router.get('/banners', async (req, res) => {
  try {
    const now = new Date();

    const bannersResult = await query(`
      SELECT DISTINCT
        b.id, b.title, b.subtitle, b.description, b.image_url, b.cta_text, 
        b.link_url, b.sort_order, b.created_at
      FROM dashboard_banners b
      LEFT JOIN dashboard_banner_targets bt ON b.id = bt.banner_id
      LEFT JOIN users u ON u.id = $1
      LEFT JOIN user_roles ur ON ur.id = u.role_id
      WHERE b.is_active = true
        AND (b.start_date IS NULL OR b.start_date <= $2)
        AND (b.end_date IS NULL OR b.end_date >= $2)
        AND (
          b.target_type = 'all_users'
          OR (b.target_type = 'specific_users' AND bt.user_id = $1)
          OR (b.target_type = 'role_based' AND bt.role = COALESCE(ur.name, 'customer'))
        )
      ORDER BY b.sort_order ASC, b.created_at DESC
    `, [req.user.id, now]);

    const banners = bannersResult.rows.map(banner => ({
      id: banner.id,
      title: banner.title,
      subtitle: banner.subtitle,
      description: banner.description,
      imageUrl: banner.image_url,
      ctaText: banner.cta_text,
      linkUrl: banner.link_url,
      sortOrder: banner.sort_order,
      createdAt: banner.created_at
    }));

    res.json({
      success: true,
      data: {
        banners
      }
    });

  } catch (error) {
    console.error('Get dashboard banners error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get banners'
    });
  }
});

module.exports = router;
