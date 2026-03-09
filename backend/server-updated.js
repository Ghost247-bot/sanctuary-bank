const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const hpp = require('hpp');
const xss = require('xss');
require('dotenv').config();

const { query } = require('./config/database');

// Import unified auth routes
const authUnifiedRoutes = require('./routes/auth-unified');

// Import admin routes
const adminDashboardRoutes = require('./routes/admin-dashboard-api');
const adminFreezeRoutes = require('./routes/admin-freeze');

// Import user routes
const userDashboardRoutes = require('./routes/user-dashboard-api');

// Import existing routes
const userRoutes = require('./routes/users');
const accountRoutes = require('./routes/accounts');
const transactionRoutes = require('./routes/transactions');
const cardRoutes = require('./routes/cards');
const investmentRoutes = require('./routes/investments');
const loanRoutes = require('./routes/loans');
const billRoutes = require('./routes/bills');
const notificationRoutes = require('./routes/notifications');
const rateRoutes = require('./routes/rates');

const app = express();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = [
      process.env.FRONTEND_URL || 'http://localhost:3000',
      'http://localhost:3001',
      'http://127.0.0.1:3000'
    ];
    
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(limiter);

// Stricter rate limiting for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later.'
  }
});

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Data sanitization
app.use(mongoSanitize());
app.use(hpp());

// XSS protection middleware
app.use((req, res, next) => {
  if (req.body) {
    Object.keys(req.body).forEach(key => {
      if (typeof req.body[key] === 'string') {
        req.body[key] = xss(req.body[key]);
      }
    });
  }
  next();
});

// Compression middleware
app.use(compression());

// Logging middleware
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const dbTest = await query('SELECT NOW()');
    
    res.status(200).json({
      success: true,
      message: 'Server is healthy',
      timestamp: new Date().toISOString(),
      database: {
        status: 'connected',
        timestamp: dbTest.rows[0].now
      },
      environment: process.env.NODE_ENV || 'development'
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      message: 'Server is unhealthy',
      error: error.message
    });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// UNIFIED AUTH ROUTES (handles both admin and user login)
// ══════════════════════════════════════════════════════════════════════════════
app.use('/api/auth', authLimiter, authUnifiedRoutes);

// ══════════════════════════════════════════════════════════════════════════════
// ADMIN ROUTES
// ══════════════════════════════════════════════════════════════════════════════
app.use('/api/admin/dashboard', adminDashboardRoutes);
app.use('/api/admin/freeze', adminFreezeRoutes);

// ══════════════════════════════════════════════════════════════════════════════
// USER DASHBOARD ROUTES
// ══════════════════════════════════════════════════════════════════════════════
app.use('/api/user/dashboard', userDashboardRoutes);

// ══════════════════════════════════════════════════════════════════════════════
// EXISTING ROUTES
// ══════════════════════════════════════════════════════════════════════════════
app.use('/api/users', userRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/cards', cardRoutes);
app.use('/api/investments', investmentRoutes);
app.use('/api/loans', loanRoutes);
app.use('/api/bills', billRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/rates', rateRoutes);

// API documentation endpoint
app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: 'Santuary API - Two-Role System',
    version: '2.0.0',
    roles: ['admin', 'user'],
    endpoints: {
      auth: '/api/auth (unified login for admin and user)',
      adminDashboard: '/api/admin/dashboard',
      adminFreeze: '/api/admin/freeze',
      userDashboard: '/api/user/dashboard',
      users: '/api/users',
      accounts: '/api/accounts',
      transactions: '/api/transactions',
      cards: '/api/cards',
      investments: '/api/investments',
      loans: '/api/loans',
      bills: '/api/bills',
      notifications: '/api/notifications',
      rates: '/api/rates'
    },
    features: [
      'Role-based authentication (admin/user)',
      '5-minute inactivity timeout',
      'Account freeze capability',
      'Dashboard freeze capability',
      'Admin activity logging',
      'Responsive dashboards'
    ]
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found'
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Global error handler:', err);

  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation Error',
      errors: err.details
    });
  }

  if (err.code === '23505') {
    return res.status(409).json({
      success: false,
      message: 'Resource already exists'
    });
  }

  if (err.code === '23503') {
    return res.status(400).json({
      success: false,
      message: 'Referenced resource does not exist'
    });
  }

  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  process.exit(0);
});

// Start server
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`🚀 Santuary API server running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health`);
  console.log(`📚 API docs: http://localhost:${PORT}/api`);
  console.log(`👥 Two-role system: admin & user`);
  console.log(`🔒 Features: freeze controls, inactivity logout, activity logging`);
});

module.exports = app;
