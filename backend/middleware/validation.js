const Joi = require('joi');

// Common validation schemas
const schemas = {
  // User registration
  register: Joi.object({
    email: Joi.string().email().required().messages({
      'string.email': 'Please provide a valid email address',
      'any.required': 'Email is required'
    }),
    password: Joi.string().min(8).pattern(new RegExp('^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]')).required().messages({
      'string.min': 'Password must be at least 8 characters long',
      'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
      'any.required': 'Password is required'
    }),
    firstName: Joi.string().min(2).max(50).required().messages({
      'string.min': 'First name must be at least 2 characters',
      'string.max': 'First name cannot exceed 50 characters',
      'any.required': 'First name is required'
    }),
    lastName: Joi.string().min(2).max(50).required().messages({
      'string.min': 'Last name must be at least 2 characters',
      'string.max': 'Last name cannot exceed 50 characters',
      'any.required': 'Last name is required'
    }),
    phone: Joi.string().pattern(new RegExp('^\\+?[1-9]\\d{1,14}$|^\\d{3}-\\d{3}-\\d{4}$|^\\d{10}$')).optional().messages({
      'string.pattern.base': 'Please provide a valid phone number'
    }),
    dateOfBirth: Joi.date().max('now').optional().messages({
      'date.max': 'Date of birth cannot be in the future'
    }),
    ssnLast4: Joi.string().pattern(new RegExp('^\\d{4}$')).optional().messages({
      'string.pattern.base': 'SSN last 4 digits must be exactly 4 digits'
    }),
    address: Joi.object({
      line1: Joi.string().min(5).max(100).required(),
      line2: Joi.string().max(100).optional(),
      city: Joi.string().min(2).max(50).required(),
      state: Joi.string().min(2).max(50).required(),
      zipCode: Joi.string().pattern(new RegExp('^\\d{5}(-\\d{4})?$')).required(),
      country: Joi.string().max(50).default('USA')
    }).optional()
  }),

  // User login
  login: Joi.object({
    email: Joi.string().email().required().messages({
      'string.email': 'Please provide a valid email address',
      'any.required': 'Email is required'
    }),
    password: Joi.string().required().messages({
      'any.required': 'Password is required'
    })
  }),

  // Account creation
  createAccount: Joi.object({
    accountTypeId: Joi.string().uuid().required(),
    nickname: Joi.string().min(2).max(50).optional(),
    initialDeposit: Joi.number().min(0).max(1000000).default(0)
  }),

  // Transfer
  transfer: Joi.object({
    fromAccountId: Joi.string().uuid().required(),
    toAccountId: Joi.string().uuid().required(),
    amount: Joi.number().min(0.01).max(1000000).required().messages({
      'number.min': 'Transfer amount must be at least $0.01',
      'number.max': 'Transfer amount cannot exceed $1,000,000'
    }),
    description: Joi.string().max(200).optional()
  }),

  // External transfer
  externalTransfer: Joi.object({
    fromAccountId: Joi.string().uuid().required(),
    recipientAccountNumber: Joi.string().min(8).max(20).required(),
    recipientRoutingNumber: Joi.string().min(9).max(9).required(),
    recipientName: Joi.string().min(2).max(100).required(),
    amount: Joi.number().min(0.01).max(1000000).required(),
    description: Joi.string().max(200).optional()
  }),

  // Bill payment
  payBill: Joi.object({
    billId: Joi.string().uuid().required(),
    accountId: Joi.string().uuid().required(),
    amount: Joi.number().min(0.01).required()
  }),

  // Loan application
  loanApplication: Joi.object({
    loanType: Joi.string().valid('mortgage', 'auto', 'personal', 'business', 'student').required(),
    amount: Joi.number().min(1000).max(10000000).required(),
    termMonths: Joi.number().min(1).max(360).required(),
    purpose: Joi.string().min(10).max(500).required(),
    collateralDetails: Joi.object().optional()
  }),

  // Investment
  createPortfolio: Joi.object({
    name: Joi.string().min(2).max(100).required(),
    type: Joi.string().valid('conservative', 'moderate', 'aggressive').required(),
    initialInvestment: Joi.number().min(100).max(1000000).default(0)
  }),

  // Buy/sell investments
  trade: Joi.object({
    portfolioId: Joi.string().uuid().required(),
    symbol: Joi.string().min(1).max(10).required(),
    quantity: Joi.number().min(0.0001).required(),
    action: Joi.string().valid('buy', 'sell').required(),
    price: Joi.number().min(0.01).optional()
  }),

  // Card management
  createCard: Joi.object({
    accountId: Joi.string().uuid().required(),
    cardType: Joi.string().valid('debit', 'credit').required(),
    cardholderName: Joi.string().min(2).max(50).required(),
    dailyLimit: Joi.number().min(0).max(10000).default(1000),
    monthlyLimit: Joi.number().min(0).max(50000).default(5000)
  }),

  // Profile update
  updateProfile: Joi.object({
    firstName: Joi.string().min(2).max(50).optional(),
    lastName: Joi.string().min(2).max(50).optional(),
    phone: Joi.string().pattern(new RegExp('^\\+?[1-9]\\d{1,14}$')).optional(),
    address: Joi.object({
      line1: Joi.string().min(5).max(100).required(),
      line2: Joi.string().max(100).optional(),
      city: Joi.string().min(2).max(50).required(),
      state: Joi.string().min(2).max(50).required(),
      zipCode: Joi.string().pattern(new RegExp('^\\d{5}(-\\d{4})?$')).required(),
      country: Joi.string().max(50).default('USA')
    }).optional()
  }),

  // Password change
  changePassword: Joi.object({
    currentPassword: Joi.string().required(),
    newPassword: Joi.string().min(8).pattern(new RegExp('^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]')).required().messages({
      'string.min': 'Password must be at least 8 characters long',
      'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
    })
  })
};

// Validation middleware factory
const validate = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.body, { abortEarly: false });
    
    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));
      
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors
      });
    }
    
    next();
  };
};

// Query parameter validation
const validateQuery = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.query, { abortEarly: false });
    
    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));
      
      return res.status(400).json({
        success: false,
        message: 'Query validation failed',
        errors
      });
    }
    
    next();
  };
};

// UUID parameter validation
const validateUUID = (paramName = 'id') => {
  return (req, res, next) => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const value = req.params[paramName];
    
    if (!uuidRegex.test(value)) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${paramName} format`
      });
    }
    
    next();
  };
};

module.exports = {
  schemas,
  validate,
  validateQuery,
  validateUUID
};
