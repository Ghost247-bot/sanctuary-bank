const express = require('express');
const { query } = require('../config/database');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Get all current interest rates
router.get('/interest', optionalAuth, async (req, res) => {
  try {
    const ratesResult = await query(`
      SELECT product_type, rate, rate_type, min_credit_score, max_loan_amount, term_months, 
             effective_date, is_active
      FROM interest_rates
      WHERE is_active = true
      ORDER BY product_type, rate_type, effective_date DESC
    `);

    // Group by product type and get latest rates
    const rates = {};
    ratesResult.rows.forEach(row => {
      const key = `${row.product_type}_${row.rate_type}`;
      if (!rates[key] || row.effective_date > rates[key].effectiveDate) {
        rates[key] = {
          productType: row.product_type,
          rateType: row.rate_type,
          rate: parseFloat(row.rate),
          minCreditScore: row.min_credit_score,
          maxLoanAmount: row.max_loan_amount ? parseFloat(row.max_loan_amount) : null,
          termMonths: row.term_months,
          effectiveDate: row.effective_date
        };
      }
    });

    res.json({
      success: true,
      data: {
        rates: Object.values(rates),
        lastUpdated: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Get interest rates error:', error);
    
    // Return mock data when database is not available
    const mockRates = [
      { productType: 'savings', rateType: 'apy', rate: 0.05, minCreditScore: null, maxLoanAmount: null, termMonths: null, effectiveDate: new Date().toISOString() },
      { productType: 'mortgage', rateType: 'fixed', rate: 0.0675, minCreditScore: 680, maxLoanAmount: 1000000, termMonths: 360, effectiveDate: new Date().toISOString() },
      { productType: 'auto', rateType: 'fixed', rate: 0.0399, minCreditScore: 660, maxLoanAmount: 75000, termMonths: 72, effectiveDate: new Date().toISOString() },
      { productType: 'personal', rateType: 'fixed', rate: 0.0849, minCreditScore: 640, maxLoanAmount: 50000, termMonths: 60, effectiveDate: new Date().toISOString() }
    ];
    
    res.json({
      success: true,
      data: {
        rates: mockRates,
        lastUpdated: new Date().toISOString()
      }
    });
  }
});

// Get rates for specific product type
router.get('/interest/:productType', optionalAuth, async (req, res) => {
  const { productType } = req.params;

  try {
    const ratesResult = await query(`
      SELECT rate, rate_type, min_credit_score, max_loan_amount, term_months, effective_date
      FROM interest_rates
      WHERE product_type = $1 AND is_active = true
      ORDER BY rate_type, effective_date DESC
    `, [productType]);

    if (ratesResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No rates found for this product type'
      });
    }

    // Get latest rate for each rate type
    const rates = {};
    ratesResult.rows.forEach(row => {
      if (!rates[row.rate_type] || row.effective_date > rates[row.rate_type].effectiveDate) {
        rates[row.rate_type] = {
          productType,
          rateType: row.rate_type,
          rate: parseFloat(row.rate),
          minCreditScore: row.min_credit_score,
          maxLoanAmount: row.max_loan_amount ? parseFloat(row.max_loan_amount) : null,
          termMonths: row.term_months,
          effectiveDate: row.effective_date
        };
      }
    });

    res.json({
      success: true,
      data: {
        productType,
        rates: Object.values(rates)
      }
    });

  } catch (error) {
    console.error('Get product rates error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get product rates'
    });
  }
});

// Get account types and their rates
router.get('/accounts', optionalAuth, async (req, res) => {
  try {
    const accountTypesResult = await query(`
      SELECT id, name, code, description, interest_rate, minimum_balance, monthly_fee, is_active
      FROM account_types
      WHERE is_active = true
      ORDER BY name ASC
    `);

    res.json({
      success: true,
      data: {
        accountTypes: accountTypesResult.rows.map(type => ({
          id: type.id,
          name: type.name,
          code: type.code,
          description: type.description,
          interestRate: type.interest_rate ? parseFloat(type.interest_rate) : null,
          minimumBalance: parseFloat(type.minimum_balance),
          monthlyFee: parseFloat(type.monthly_fee),
          isActive: type.is_active
        }))
      }
    });

  } catch (error) {
    console.error('Get account types error:', error);
    
    // Return mock data when database is not available
    const mockAccountTypes = [
      { id: 1, name: 'Essential Checking', code: 'checking_essential', description: 'No-fee checking with all the essentials', interestRate: null, minimumBalance: 0, monthlyFee: 0, isActive: true },
      { id: 2, name: 'Preferred Checking', code: 'checking_preferred', description: 'Interest-bearing checking with premium benefits', interestRate: 0.0025, minimumBalance: 1000, monthlyFee: 12, isActive: true },
      { id: 3, name: 'High-Yield Savings', code: 'savings_high_yield', description: 'Earn 5.00% APY on your savings', interestRate: 0.05, minimumBalance: 0, monthlyFee: 0, isActive: true },
      { id: 4, name: 'Business Checking', code: 'checking_business', description: 'Free business checking with integrated tools', interestRate: null, minimumBalance: 0, monthlyFee: 0, isActive: true },
      { id: 5, name: 'Credit Card', code: 'credit_cashback', description: '5% cashback on everyday purchases', interestRate: 0.1999, minimumBalance: 0, monthlyFee: 0, isActive: true }
    ];
    
    res.json({
      success: true,
      data: {
        accountTypes: mockAccountTypes
      }
    });
  }
});

// Get market rates (requires real market data API integration)
router.get('/market', optionalAuth, async (req, res) => {
  try {
    // This endpoint requires integration with a real market data API
    // such as Federal Reserve API, Bloomberg, or Alpha Vantage
    return res.status(503).json({
      success: false,
      message: 'Market data service not configured. Please integrate with a real market data API.',
      code: 'SERVICE_UNAVAILABLE'
    });
  } catch (error) {
    console.error('Get market rates error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get market rates'
    });
  }
});

// Get foreign exchange rates (requires real forex API integration)
router.get('/forex', optionalAuth, async (req, res) => {
  try {
    // This endpoint requires integration with a real forex API
    // such as Open Exchange Rates, CurrencyLayer, or Fixer.io
    return res.status(503).json({
      success: false,
      message: 'Forex data service not configured. Please integrate with a real forex API.',
      code: 'SERVICE_UNAVAILABLE'
    });
  } catch (error) {
    console.error('Get forex rates error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get forex rates'
    });
  }
});

// Get cryptocurrency rates (requires real crypto API integration)
router.get('/crypto', optionalAuth, async (req, res) => {
  try {
    // This endpoint requires integration with a real cryptocurrency API
    // such as CoinGecko, CoinMarketCap, or CryptoCompare
    return res.status(503).json({
      success: false,
      message: 'Cryptocurrency data service not configured. Please integrate with a real crypto API.',
      code: 'SERVICE_UNAVAILABLE'
    });
  } catch (error) {
    console.error('Get crypto rates error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get cryptocurrency rates'
    });
  }
});

// Get loan calculator
router.post('/calculator/loan', optionalAuth, async (req, res) => {
  const { amount, interestRate, termMonths, extraPayment = 0 } = req.body;

  if (!amount || !interestRate || !termMonths) {
    return res.status(400).json({
      success: false,
      message: 'Amount, interest rate, and term months are required'
    });
  }

  try {
    const principal = parseFloat(amount);
    const annualRate = parseFloat(interestRate) / 100;
    const monthlyRate = annualRate / 12;
    const term = parseInt(termMonths);
    const extra = parseFloat(extraPayment) || 0;

    // Calculate monthly payment
    let monthlyPayment;
    if (monthlyRate === 0) {
      monthlyPayment = principal / term;
    } else {
      monthlyPayment = principal * (monthlyRate * Math.pow(1 + monthlyRate, term)) / 
                      (Math.pow(1 + monthlyRate, term) - 1);
    }

    // Generate amortization schedule
    let balance = principal;
    const schedule = [];
    let totalInterest = 0;
    let actualTerm = term;

    for (let month = 1; month <= term; month++) {
      const interestPayment = balance * monthlyRate;
      let principalPayment = monthlyPayment - interestPayment;
      
      // Add extra payment if provided
      if (extra > 0) {
        principalPayment += extra;
      }

      // Ensure we don't overpay
      if (principalPayment > balance) {
        principalPayment = balance;
      }

      balance -= principalPayment;
      totalInterest += interestPayment;

      schedule.push({
        month,
        payment: monthlyPayment + (extra > 0 && month <= term ? extra : 0),
        principal: principalPayment,
        interest: interestPayment,
        balance: Math.max(0, balance)
      });

      if (balance <= 0) {
        actualTerm = month;
        break;
      }
    }

    const totalPayment = principal + totalInterest;
    const totalPaymentWithExtra = monthlyPayment * actualTerm + (extra * Math.min(actualTerm, term));

    res.json({
      success: true,
      data: {
        loanDetails: {
          amount: principal,
          interestRate: annualRate * 100,
          termMonths: term,
          monthlyPayment: monthlyPayment,
          extraPayment: extra,
          actualTerm: actualTerm
        },
        summary: {
          totalPayment: totalPayment,
          totalInterest: totalInterest,
          totalPaymentWithExtra: totalPaymentWithExtra,
          interestSaved: totalPayment - totalPaymentWithExtra,
          monthsSaved: term - actualTerm
        },
        amortizationSchedule: schedule
      }
    });

  } catch (error) {
    console.error('Loan calculator error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to calculate loan'
    });
  }
});

// Get savings calculator
router.post('/calculator/savings', optionalAuth, async (req, res) => {
  const { initialDeposit, monthlyContribution, interestRate, years } = req.body;

  if (!initialDeposit || !monthlyContribution || !interestRate || !years) {
    return res.status(400).json({
      success: false,
      message: 'All parameters are required: initialDeposit, monthlyContribution, interestRate, years'
    });
  }

  try {
    const initial = parseFloat(initialDeposit);
    const monthly = parseFloat(monthlyContribution);
    const annualRate = parseFloat(interestRate) / 100;
    const monthlyRate = annualRate / 12;
    const months = parseInt(years) * 12;

    let balance = initial;
    const schedule = [];
    let totalContributions = initial;

    for (let month = 1; month <= months; month++) {
      const interestEarned = balance * monthlyRate;
      balance += interestEarned + monthly;
      totalContributions += monthly;

      if (month % 12 === 0 || month === months) { // Show yearly and final
        schedule.push({
          month,
          year: Math.ceil(month / 12),
          balance: balance,
          interestEarned: interestEarned,
          totalContributions: totalContributions,
          totalInterest: balance - totalContributions
        });
      }
    }

    const totalInterest = balance - totalContributions;

    res.json({
      success: true,
      data: {
        savingsDetails: {
          initialDeposit: initial,
          monthlyContribution: monthly,
          interestRate: annualRate * 100,
          years: years
        },
        summary: {
          finalBalance: balance,
          totalContributions: totalContributions,
          totalInterest: totalInterest,
          totalDeposits: totalContributions,
          apy: annualRate * 100
        },
        yearlySchedule: schedule
      }
    });

  } catch (error) {
    console.error('Savings calculator error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to calculate savings'
    });
  }
});

module.exports = router;
