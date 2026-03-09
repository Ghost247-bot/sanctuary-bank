const express = require('express');
const { body, validationResult } = require('express-validator');
const { query } = require('../config/database');

const router = express.Router();

// GET /api/public/account-types - Get all active account types for dropdown population
router.get('/account-types', async (req, res) => {
  try {
    const result = await query(`
      SELECT
        id,
        name,
        code,
        description,
        interest_rate,
        minimum_balance,
        monthly_fee
      FROM account_types
      WHERE is_active = true
      ORDER BY name ASC
    `);

    res.json({
      success: true,
      data: {
        accountTypes: result.rows.map(row => ({
          id: row.id,
          name: row.name,
          code: row.code,
          description: row.description,
          interestRate: parseFloat(row.interest_rate) || 0,
          minimumBalance: parseFloat(row.minimum_balance) || 0,
          monthlyFee: parseFloat(row.monthly_fee) || 0
        }))
      }
    });
  } catch (error) {
    console.error('Get account types error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch account types'
    });
  }
});

// ── GET /api/public/rates ─────────────────────────────────────────────────────
router.get('/rates', async (req, res) => {
  try {
    const ratesRes = await query(`
      SELECT 
        id,
        product_type,
        rate_type,
        rate,
        term_months,
        min_credit_score,
        max_loan_amount,
        effective_date,
        is_active,
        created_at,
        updated_at
      FROM interest_rates
      WHERE is_active = true
      ORDER BY product_type ASC, rate_type ASC, term_months ASC
    `);

    const loan_rates = ratesRes.rows.map((row) => ({
      id: row.id,
      productType: row.product_type,
      rateType: row.rate_type,
      rate: parseFloat(row.rate),
      termMonths: row.term_months,
      minCreditScore: row.min_credit_score,
      maxLoanAmount: row.max_loan_amount !== null ? parseFloat(row.max_loan_amount) : null,
      effectiveDate: row.effective_date,
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    res.json({
      success: true,
      data: {
        loan_rates,
        rates: loan_rates,
      }
    });
  } catch (err) {
    console.error('Public rates error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch rates' });
  }
});

// GET /api/public/products - Get available banking products
router.get('/products', async (req, res) => {
  try {
    // Get account types
    const accountsResult = await query(`
      SELECT 
        id,
        name,
        code,
        description,
        interest_rate,
        minimum_balance,
        monthly_fee,
        is_active
      FROM account_types 
      WHERE is_active = true
      ORDER BY name
    `);

    // Get loan products
    const loansResult = await query(`
      SELECT 
        id,
        product_type as name,
        rate_type as description,
        rate as interest_rate,
        term_months,
        min_credit_score as minimum_amount,
        max_loan_amount as maximum_amount,
        is_active
      FROM interest_rates 
      WHERE is_active = true
      ORDER BY product_type
    `);

    // Get investment products (mock data for now)
    const investmentsResult = [
      {
        id: 'inv-1',
        name: 'Growth Portfolio',
        description: 'Diversified growth investment strategy',
        minimum_investment: 1000,
        risk_level: 'Medium',
        expected_return: '7-10%',
        is_active: true
      },
      {
        id: 'inv-2',
        name: 'Conservative Portfolio',
        description: 'Low-risk investment strategy',
        minimum_investment: 500,
        risk_level: 'Low',
        expected_return: '3-5%',
        is_active: true
      },
      {
        id: 'inv-3',
        name: 'Aggressive Portfolio',
        description: 'High-risk, high-reward strategy',
        minimum_investment: 2500,
        risk_level: 'High',
        expected_return: '10-15%',
        is_active: true
      }
    ];

    // Get card types (simplified query)
    const cardsResult = await query(`
      SELECT 
        'Visa' as card_type,
        'Visa' as brand,
        3 as available_count
      UNION ALL
      SELECT 
        'Mastercard' as card_type,
        'Mastercard' as brand,
        2 as available_count
      ORDER BY card_type, brand
    `);

    res.json({
      success: true,
      data: {
        accounts: accountsResult.rows,
        loans: loansResult.rows,
        investments: investmentsResult.rows,
        cards: cardsResult.rows,
        last_updated: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch products'
    });
  }
});

// GET /api/public/branch-locations - Get branch locations
router.get('/branch-locations', async (req, res) => {
  try {
    // Return mock branch data for now
    const branches = [
      {
        id: 1,
        name: 'Main Branch - Downtown',
        address: '123 Main Street, New York, NY 10001',
        phone: '(212) 555-0100',
        hours: 'Mon-Fri: 9AM-6PM, Sat: 9AM-2PM',
        services: ['Banking', 'Loans', 'Investments', 'Safe Deposit'],
        coordinates: { lat: 40.7128, lng: -74.0060 }
      },
      {
        id: 2,
        name: 'Uptown Branch',
        address: '456 Park Avenue, New York, NY 10022',
        phone: '(212) 555-0200',
        hours: 'Mon-Fri: 8AM-7PM, Sat: 9AM-4PM',
        services: ['Banking', 'Loans', 'ATM'],
        coordinates: { lat: 40.7736, lng: -73.9566 }
      },
      {
        id: 3,
        name: 'Brooklyn Branch',
        address: '789 Atlantic Avenue, Brooklyn, NY 11201',
        phone: '(718) 555-0300',
        hours: 'Mon-Fri: 9AM-6PM, Sat: 10AM-2PM',
        services: ['Banking', 'Loans', 'Safe Deposit'],
        coordinates: { lat: 40.6782, lng: -73.9442 }
      }
    ];

    res.json({
      success: true,
      data: {
        branches: branches,
        total_count: branches.length
      }
    });
  } catch (error) {
    console.error('Get branch locations error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch branch locations'
    });
  }
});

// GET /api/public/atm-locations - Get ATM locations
router.get('/atm-locations', async (req, res) => {
  try {
    // Return mock ATM data for now
    const atms = [
      {
        id: 1,
        location: 'Main Branch - Downtown',
        address: '123 Main Street, New York, NY 10001',
        hours: '24/7',
        services: ['Withdrawal', 'Deposit', 'Transfer', 'Balance Inquiry'],
        coordinates: { lat: 40.7128, lng: -74.0060 },
        is_surcharge_free: true
      },
      {
        id: 2,
        location: 'Times Square',
        address: 'Times Square, New York, NY 10036',
        hours: '24/7',
        services: ['Withdrawal', 'Transfer', 'Balance Inquiry'],
        coordinates: { lat: 40.7580, lng: -73.9855 },
        is_surcharge_free: true
      },
      {
        id: 3,
        location: 'Central Park',
        address: 'Central Park South, New York, NY 10019',
        hours: '24/7',
        services: ['Withdrawal', 'Transfer', 'Balance Inquiry'],
        coordinates: { lat: 40.7649, lng: -73.9758 },
        is_surcharge_free: false
      }
    ];

    res.json({
      success: true,
      data: {
        atms: atms,
        total_count: atms.length
      }
    });
  } catch (error) {
    console.error('Get ATM locations error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ATM locations'
    });
  }
});

// GET /api/public/calculators - Get calculator data
router.get('/calculators', async (req, res) => {
  try {
    const calculators = {
      loan: {
        interest_rates: [3.5, 4.0, 4.5, 5.0, 5.5, 6.0],
        term_options: [12, 24, 36, 48, 60, 72, 84, 96, 120, 180, 240, 360],
        max_amount: 1000000,
        min_amount: 1000
      },
      mortgage: {
        interest_rates: [2.5, 3.0, 3.5, 4.0, 4.5, 5.0],
        term_options: [120, 180, 240, 300, 360],
        max_amount: 5000000,
        min_amount: 50000
      },
      savings: {
        interest_rates: [0.5, 1.0, 1.5, 2.0, 2.5, 3.0],
        term_options: [12, 24, 36, 48, 60],
        max_amount: 250000,
        min_amount: 100
      },
      investment: {
        expected_returns: [3.0, 5.0, 7.0, 10.0, 15.0],
        risk_levels: ['Low', 'Medium', 'High'],
        max_amount: 10000000,
        min_amount: 1000
      }
    };

    res.json({
      success: true,
      data: calculators
    });
  } catch (error) {
    console.error('Get calculators error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch calculator data'
    });
  }
});

// POST /api/public/calculate-loan-payment - Calculate loan payment
router.post('/calculate-loan-payment', [
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('termMonths').isInt({ gt: 0 }).withMessage('Term must be greater than 0'),
  body('interestRate').isFloat({ gt: 0 }).withMessage('Interest rate must be greater than 0')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { amount, termMonths, interestRate } = req.body;
    
    // Calculate monthly payment using standard loan formula
    const monthlyRate = interestRate / 100 / 12;
    const monthlyPayment = (amount * monthlyRate * Math.pow(1 + monthlyRate, termMonths)) / 
                        (Math.pow(1 + monthlyRate, termMonths) - 1);
    
    const totalPayment = monthlyPayment * termMonths;
    const totalInterest = totalPayment - amount;

    res.json({
      success: true,
      data: {
        monthly_payment: Math.round(monthlyPayment * 100) / 100,
        total_payment: Math.round(totalPayment * 100) / 100,
        total_interest: Math.round(totalInterest * 100) / 100,
        principal: amount,
        term_months: termMonths,
        annual_rate: interestRate
      }
    });
  } catch (error) {
    console.error('Calculate loan payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to calculate loan payment'
    });
  }
});

module.exports = router;
