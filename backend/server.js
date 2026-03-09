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

// Import routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const accountRoutes = require('./routes/accounts');
const transactionRoutes = require('./routes/transactions');
const cardRoutes = require('./routes/cards');
const investmentRoutes = require('./routes/investments');
const loanRoutes = require('./routes/loans');
const billRoutes = require('./routes/bills');
const notificationRoutes = require('./routes/notifications');
const rateRoutes = require('./routes/rates');
const adminRoutes = require('./routes/admin');
const bankingRoutes = require('./routes/banking');
const publicRoutes = require('./routes/public');
const userDashboardRoutes = require('./routes/user-dashboard-api');
const adminBannerRoutes = require('./routes/admin-banners');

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

// Build allowed origins from env + hardcoded dev defaults
const buildAllowedOrigins = () => {
  const origins = new Set([
    'http://localhost:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3000',
    'http://192.168.0.109:3000',
    'http://192.168.0.109:3001',
  ]);
  // Support comma-separated ALLOWED_ORIGINS env var
  if (process.env.ALLOWED_ORIGINS) {
    process.env.ALLOWED_ORIGINS.split(',').forEach(o => origins.add(o.trim()));
  }
  if (process.env.FRONTEND_URL) origins.add(process.env.FRONTEND_URL.trim());
  return origins;
};

const corsOptions = {
  origin: function (origin, callback) {
    // Allow no-origin requests (curl, mobile apps, server-to-server)
    if (!origin) return callback(null, true);

    // Allow any localhost / 127.0.0.1 on any port (all dev browser previews)
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }

    // Allow explicit allow-list (LAN IPs, prod URL)
    if (buildAllowedOrigins().has(origin)) {
      return callback(null, true);
    }

    console.warn(`CORS blocked origin: ${origin}`);
    callback(new Error(`CORS policy does not allow origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['X-Total-Count'],
  preflightContinue: false,
  optionsSuccessStatus: 204,
};

// Apply CORS before everything else — including preflight OPTIONS
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Global rate limiter — generous baseline (covers health checks, public endpoints, etc.)
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 500,
  message: { success: false, message: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/health',
});

// Apply global limiter to everything
app.use(limiter);

// Authenticated API limiter — applied to /api/admin and /api/banking separately below.
// 300 requests per 15 min per IP is plenty for dashboard + polling at 2-min intervals.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: { success: false, message: 'Too many API requests, please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict rate limiting for auth routes only
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Too many authentication attempts, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Data sanitization
app.use(mongoSanitize()); // Against NoSQL injection
app.use(hpp()); // Against HTTP parameter pollution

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
    // Test database connection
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

// API routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/users', apiLimiter, userRoutes);
app.use('/api/accounts', apiLimiter, accountRoutes);
app.use('/api/transactions', apiLimiter, transactionRoutes);
app.use('/api/cards', apiLimiter, cardRoutes);
app.use('/api/investments', apiLimiter, investmentRoutes);
app.use('/api/loans', apiLimiter, loanRoutes);
app.use('/api/bills', apiLimiter, billRoutes);
app.use('/api/notifications', apiLimiter, notificationRoutes);
app.use('/api/rates', rateRoutes);
app.use('/api/admin', apiLimiter, adminRoutes);
app.use('/api/admin/banners', apiLimiter, adminBannerRoutes);

// ── Additional route namespaces used by the frontend ────────────────────────
app.use('/api/banking', apiLimiter, bankingRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/user/dashboard', apiLimiter, userDashboardRoutes);

// API documentation endpoint
app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: 'Santuary API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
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
    documentation: '/api/docs'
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

  // Handle specific error types
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation Error',
      errors: err.details
    });
  }

  if (err.code === '23505') { // PostgreSQL unique violation
    return res.status(409).json({
      success: false,
      message: 'Resource already exists'
    });
  }

  if (err.code === '23503') { // PostgreSQL foreign key violation
    return res.status(400).json({
      success: false,
      message: 'Referenced resource does not exist'
    });
  }

  // Default error response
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

// Start server — bind to 0.0.0.0 so LAN clients (e.g. 192.168.0.109) can reach it
const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';
const server = app.listen(PORT, HOST, () => {
  console.log(`🚀 Santuary API server running on ${HOST}:${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health`);
  console.log(`🌐 LAN access:   http://192.168.0.109:${PORT}/health`);
  console.log(`📚 API docs:     http://localhost:${PORT}/api`);
});

module.exports = app;
