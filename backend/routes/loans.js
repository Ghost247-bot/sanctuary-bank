const express = require('express');
const { query } = require('../config/database');
const { authenticate, requireKYC, requireEmailVerification } = require('../middleware/auth');
const { validate, schemas, validateUUID } = require('../middleware/validation');

const router = express.Router();

// Calculate monthly payment using standard loan formula
const calculateMonthlyPayment = (principal, annualRate, termMonths) => {
  const monthlyRate = annualRate / 12 / 100;
  if (monthlyRate === 0) return principal / termMonths;
  
  const payment = principal * (monthlyRate * Math.pow(1 + monthlyRate, termMonths)) / 
                  (Math.pow(1 + monthlyRate, termMonths) - 1);
  return payment;
};

// Get all user loans
router.get('/', authenticate, async (req, res) => {
  try {
    const loansResult = await query(`
      SELECT id, loan_type, amount, interest_rate, term_months, monthly_payment, 
             balance, status, purpose, application_date, approved_date, 
             first_payment_date, maturity_date, created_at, updated_at
      FROM loans
      WHERE user_id = $1
      ORDER BY created_at DESC
    `, [req.user.id]);

    const loans = await Promise.all(
      loansResult.rows.map(async (loan) => {
        // Get payment history
        const paymentsResult = await query(`
          SELECT amount, principal_amount, interest_amount, payment_date, due_date, status
          FROM loan_payments
          WHERE loan_id = $1
          ORDER BY payment_date DESC
          LIMIT 12
        `, [loan.id]);

        // Calculate next payment due
        const nextPaymentResult = await query(`
          SELECT due_date, amount
          FROM loan_payments
          WHERE loan_id = $1 AND status = 'pending' AND due_date > NOW()
          ORDER BY due_date ASC
          LIMIT 1
        `, [loan.id]);

        return {
          id: loan.id,
          loanType: loan.loan_type,
          originalAmount: parseFloat(loan.amount),
          currentBalance: parseFloat(loan.balance),
          interestRate: parseFloat(loan.interest_rate),
          termMonths: parseInt(loan.term_months),
          monthlyPayment: parseFloat(loan.monthly_payment),
          status: loan.status,
          purpose: loan.purpose,
          applicationDate: loan.application_date,
          approvedDate: loan.approved_date,
          firstPaymentDate: loan.first_payment_date,
          maturityDate: loan.maturity_date,
          createdAt: loan.created_at,
          updatedAt: loan.updated_at,
          nextPayment: nextPaymentResult.rows[0] ? {
            dueDate: nextPaymentResult.rows[0].due_date,
            amount: parseFloat(nextPaymentResult.rows[0].amount)
          } : null,
          recentPayments: paymentsResult.rows.map(payment => ({
            amount: parseFloat(payment.amount),
            principalAmount: parseFloat(payment.principal_amount),
            interestAmount: parseFloat(payment.interest_amount),
            paymentDate: payment.payment_date,
            dueDate: payment.due_date,
            status: payment.status
          }))
        };
      })
    );

    res.json({
      success: true,
      data: {
        loans,
        summary: {
          totalBorrowed: loans.reduce((sum, loan) => sum + loan.originalAmount, 0),
          totalBalance: loans.reduce((sum, loan) => sum + loan.currentBalance, 0),
          activeLoans: loans.filter(loan => loan.status === 'active').length,
          pendingApplications: loans.filter(loan => loan.status === 'pending').length
        }
      }
    });

  } catch (error) {
    console.error('Get loans error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get loans'
    });
  }
});

// Get specific loan details
router.get('/:id', authenticate, validateUUID('id'), async (req, res) => {
  try {
    const loanResult = await query(`
      SELECT id, loan_type, amount, interest_rate, term_months, monthly_payment, 
             balance, status, purpose, application_date, approved_date, 
             first_payment_date, maturity_date, collateral_details, created_at, updated_at
      FROM loans
      WHERE id = $1 AND user_id = $2
    `, [req.params.id, req.user.id]);

    if (loanResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Loan not found'
      });
    }

    const loan = loanResult.rows[0];

    // Get all payments
    const paymentsResult = await query(`
      SELECT id, amount, principal_amount, interest_amount, payment_date, due_date, status, payment_method
      FROM loan_payments
      WHERE loan_id = $1
      ORDER BY due_date DESC
    `, [loan.id]);

    // Calculate loan statistics
    const totalPaid = paymentsResult.rows
      .filter(p => p.status === 'completed')
      .reduce((sum, p) => sum + parseFloat(p.amount), 0);

    const totalPrincipalPaid = paymentsResult.rows
      .filter(p => p.status === 'completed')
      .reduce((sum, p) => sum + parseFloat(p.principal_amount), 0);

    const totalInterestPaid = paymentsResult.rows
      .filter(p => p.status === 'completed')
      .reduce((sum, p) => sum + parseFloat(p.interest_amount), 0);

    const remainingPayments = paymentsResult.rows.filter(p => p.status === 'pending').length;

    res.json({
      success: true,
      data: {
        id: loan.id,
        loanType: loan.loan_type,
        originalAmount: parseFloat(loan.amount),
        currentBalance: parseFloat(loan.balance),
        interestRate: parseFloat(loan.interest_rate),
        termMonths: parseInt(loan.term_months),
        monthlyPayment: parseFloat(loan.monthly_payment),
        status: loan.status,
        purpose: loan.purpose,
        applicationDate: loan.application_date,
        approvedDate: loan.approved_date,
        firstPaymentDate: loan.first_payment_date,
        maturityDate: loan.maturity_date,
        collateralDetails: loan.collateral_details,
        createdAt: loan.created_at,
        updatedAt: loan.updated_at,
        statistics: {
          totalPaid,
          totalPrincipalPaid,
          totalInterestPaid,
          remainingPayments,
          progress: ((parseFloat(loan.amount) - parseFloat(loan.balance)) / parseFloat(loan.amount)) * 100
        },
        payments: paymentsResult.rows.map(payment => ({
          id: payment.id,
          amount: parseFloat(payment.amount),
          principalAmount: parseFloat(payment.principal_amount),
          interestAmount: parseFloat(payment.interest_amount),
          paymentDate: payment.payment_date,
          dueDate: payment.due_date,
          status: payment.status,
          paymentMethod: payment.payment_method
        }))
      }
    });

  } catch (error) {
    console.error('Get loan error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get loan'
    });
  }
});

// Apply for new loan
router.post('/apply', authenticate, requireKYC, requireEmailVerification, validate(schemas.loanApplication), async (req, res) => {
  const { loanType, amount, termMonths, purpose, collateralDetails } = req.body;

  try {
    // Get current interest rates for this loan type
    const rateResult = await query(`
      SELECT rate FROM interest_rates 
      WHERE product_type = $1 AND rate_type = 'apr' AND is_active = true
      ORDER BY effective_date DESC
      LIMIT 1
    `, [loanType]);

    let interestRate = 0.08; // Default 8% if no rate found
    
    if (rateResult.rows.length > 0) {
      interestRate = parseFloat(rateResult.rows[0].rate);
    } else {
      // Set default rates based on loan type
      const defaultRates = {
        mortgage: 0.0675,
        auto: 0.0399,
        personal: 0.0849,
        business: 0.0999,
        student: 0.0599
      };
      interestRate = defaultRates[loanType] || 0.08;
    }

    // Calculate monthly payment
    const monthlyPayment = calculateMonthlyPayment(amount, interestRate * 100, termMonths);

    // Create loan application
    const newLoanResult = await query(`
      INSERT INTO loans (user_id, loan_type, amount, interest_rate, term_months, monthly_payment, 
                         balance, purpose, collateral_details, status, application_date)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
      RETURNING id, loan_type, amount, interest_rate, term_months, monthly_payment, status, application_date
    `, [
      req.user.id, loanType, amount, interestRate, termMonths, monthlyPayment,
      amount, purpose, JSON.stringify(collateralDetails), 'pending'
    ]);

    const newLoan = newLoanResult.rows[0];

    // Log loan application
    await query(`
      INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      req.user.id,
      'LOAN_APPLICATION_SUBMITTED',
      'loan',
      newLoan.id,
      JSON.stringify({ loanType, amount, termMonths, purpose }),
      req.ip,
      req.get('User-Agent')
    ]);

    // Send notification
    await query(`
      INSERT INTO notifications (user_id, title, message, type, priority)
      VALUES ($1, $2, $3, $4, $5)
    `, [
      req.user.id,
      'Loan Application Submitted',
      `Your ${loanType} loan application for $${amount.toFixed(2)} has been submitted successfully. We'll review it within 2-3 business days.`,
      'loan',
      'high'
    ]);

    res.status(201).json({
      success: true,
      message: 'Loan application submitted successfully',
      data: {
        id: newLoan.id,
        loanType: newLoan.loan_type,
        amount: parseFloat(newLoan.amount),
        interestRate: parseFloat(newLoan.interest_rate),
        termMonths: parseInt(newLoan.term_months),
        monthlyPayment: parseFloat(newLoan.monthly_payment),
        status: newLoan.status,
        applicationDate: newLoan.application_date
      }
    });

  } catch (error) {
    console.error('Loan application error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit loan application'
    });
  }
});

// Make loan payment
router.post('/:id/pay', authenticate, validateUUID('id'), async (req, res) => {
  const { accountId, amount } = req.body;

  if (!accountId || !amount || amount <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Account ID and payment amount are required'
    });
  }

  try {
    // Check if loan exists and belongs to user
    const loanResult = await query(
      'SELECT id, balance, monthly_payment, status FROM loans WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (loanResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Loan not found'
      });
    }

    const loan = loanResult.rows[0];

    if (loan.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Loan is not active'
      });
    }

    if (amount > parseFloat(loan.balance)) {
      return res.status(400).json({
        success: false,
        message: 'Payment amount exceeds loan balance'
      });
    }

    // Check if account exists and belongs to user
    const accountResult = await query(
      'SELECT id, balance, available_balance FROM accounts WHERE id = $1 AND user_id = $2 AND status = $3',
      [accountId, req.user.id, 'active']
    );

    if (accountResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Account not found or not active'
      });
    }

    const account = accountResult.rows[0];

    if (parseFloat(account.available_balance) < amount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient funds in account'
      });
    }

    // Start transaction
    await query('BEGIN');

    try {
      // Calculate interest and principal portions (simplified)
      const interestRate = parseFloat(loan.interest_rate) / 12 / 100;
      const interestAmount = Math.min(parseFloat(loan.balance) * interestRate, amount);
      const principalAmount = amount - interestAmount;

      // Create payment record
      const paymentResult = await query(`
        INSERT INTO loan_payments (loan_id, amount, principal_amount, interest_amount, payment_date, 
                                   due_date, status, payment_method)
        VALUES ($1, $2, $3, $4, NOW(), NOW(), $5, $6)
        RETURNING id, amount, principal_amount, interest_amount, payment_date
      `, [req.params.id, amount, principalAmount, interestAmount, 'completed', 'account_transfer']);

      // Update loan balance
      const newBalance = parseFloat(loan.balance) - principalAmount;
      const newStatus = newBalance <= 0 ? 'paid_off' : 'active';

      await query(`
        UPDATE loans 
        SET balance = $1, status = $2, updated_at = NOW()
        WHERE id = $3
      `, [newBalance, newStatus, req.params.id]);

      // Debit account
      await query(`
        UPDATE accounts 
        SET balance = balance - $1, available_balance = available_balance - $1, updated_at = NOW()
        WHERE id = $2
      `, [amount, accountId]);

      // Create transaction record
      await query(`
        INSERT INTO transactions (from_account_id, amount, type, description, status, reference_number, completed_at)
        VALUES ($1, $2, $3, $4, $5, $6, NOW())
      `, [
        accountId,
        amount,
        'payment',
        `Loan payment - Loan ID: ${req.params.id}`,
        'completed',
        'PAY' + Date.now()
      ]);

      await query('COMMIT');

      // Log payment
      await query(`
        INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        req.user.id,
        'LOAN_PAYMENT_MADE',
        'loan',
        req.params.id,
        JSON.stringify({ amount, principalAmount, interestAmount }),
        req.ip,
        req.get('User-Agent')
      ]);

      // Send notification
      await query(`
        INSERT INTO notifications (user_id, title, message, type, priority)
        VALUES ($1, $2, $3, $4, $5)
      `, [
        req.user.id,
        'Loan Payment Processed',
        `Your loan payment of $${amount.toFixed(2)} has been processed successfully. ${newBalance > 0 ? `Remaining balance: $${newBalance.toFixed(2)}` : 'Loan fully paid off!'}`,
        'loan',
        'medium'
      ]);

      res.status(201).json({
        success: true,
        message: 'Loan payment processed successfully',
        data: {
          paymentId: paymentResult.rows[0].id,
          amount: parseFloat(paymentResult.rows[0].amount),
          principalAmount: parseFloat(paymentResult.rows[0].principal_amount),
          interestAmount: parseFloat(paymentResult.rows[0].interest_amount),
          paymentDate: paymentResult.rows[0].payment_date,
          remainingBalance: newBalance,
          loanStatus: newStatus
        }
      });

    } catch (error) {
      await query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Loan payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process loan payment'
    });
  }
});

// Get loan offers/rates
router.get('/rates/current', authenticate, async (req, res) => {
  try {
    const ratesResult = await query(`
      SELECT product_type, rate, rate_type, min_credit_score, max_loan_amount, term_months
      FROM interest_rates
      WHERE is_active = true
      ORDER BY product_type, effective_date DESC
    `);

    // Group by loan type and get latest rates
    const rates = {};
    ratesResult.rows.forEach(row => {
      if (!rates[row.product_type] || row.effective_date > rates[row.product_type].effectiveDate) {
        rates[row.product_type] = {
          loanType: row.product_type,
          apr: parseFloat(row.rate),
          minCreditScore: row.min_credit_score,
          maxLoanAmount: row.max_loan_amount ? parseFloat(row.max_loan_amount) : null,
          termMonths: row.term_months
        };
      }
    });

    res.json({
      success: true,
      data: {
        rates: Object.values(rates)
      }
    });

  } catch (error) {
    console.error('Get loan rates error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get loan rates'
    });
  }
});

module.exports = router;
