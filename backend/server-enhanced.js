const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const hpp = require('hpp');
const xss = require('xss');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');
require('dotenv').config();

const { query } = require('./config/database');

// Import routes
const authRoutes = require('./routes/auth');
const usersRoutes = require('./routes/users');
const accountRoutes = require('./routes/accounts-enhanced');
const transactionRoutes = require('./routes/transactions-enhanced');
const cardRoutes = require('./routes/cards-enhanced');
const investmentRoutes = require('./routes/investments-enhanced');
const loanRoutes = require('./routes/loans');
const billRoutes = require('./routes/bills');
const notificationRoutes = require('./routes/notifications');
const rateRoutes = require('./routes/rates');

// Admin routes - REMOVED

// User routes
const userRoutes = require('./routes/user');
const userDashboardRoutes = require('./routes/user-dashboard');

// Public routes
const publicRoutes = require('./routes/public');

// Banking routes
const bankingRoutes = require('./routes/banking');

const app = express();

// Trust proxy for rate limiting and IP detection
app.set('trust proxy', 1);

// Enhanced security middleware
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

// CORS configuration with enhanced security
const buildAllowedOrigins = () => {
  const base = [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
  ];
  if (process.env.FRONTEND_URL) base.push(process.env.FRONTEND_URL);
  if (process.env.ALLOWED_ORIGINS) {
    process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim()).filter(Boolean).forEach(o => base.push(o));
  }
  return base;
};

// Local network IP ranges: 192.168.x.x, 10.x.x.x, 172.16-31.x.x
const isLocalNetworkOrigin = (origin) => {
  if (!origin) return false;
  try {
    const { hostname } = new URL(origin);
    return (
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1'
    );
  } catch {
    return false;
  }
};

const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (curl, mobile apps, server-to-server)
    if (!origin) return callback(null, true);

    const allowedOrigins = buildAllowedOrigins();

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    // In development/test: allow any local network origin
    if (process.env.NODE_ENV !== 'production' && isLocalNetworkOrigin(origin)) {
      return callback(null, true);
    }

    callback(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'X-API-Key',
    'X-Device-ID'
  ],
  exposedHeaders: ['X-Total-Count', 'X-Page-Count'],
  maxAge: 86400 // 24 hours
};

app.use(cors(corsOptions));

// Enhanced rate limiting with multiple tiers
const createRateLimiter = (windowMs, max, message) => rateLimit({
  windowMs,
  max,
  message: {
    success: false,
    message: message || 'Too many requests, please try again later.',
    retryAfter: Math.ceil(windowMs / 1000)
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === '/health' || req.path === '/metrics';
  }
});

// Global rate limiter
const globalLimiter = createRateLimiter(
  parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  'Too many requests from this IP, please try again later.'
);

// Strict rate limiting for auth routes
const authLimiter = createRateLimiter(
  15 * 60 * 1000, // 15 minutes
  process.env.NODE_ENV === 'development' ? 100 : 10, // 100 in dev, 10 in production
  'Too many authentication attempts, please try again later.'
);

// API rate limiter for authenticated users
const apiLimiter = createRateLimiter(
  15 * 60 * 1000, // 15 minutes
  1000, // 1000 requests per window for authenticated users
  'API rate limit exceeded, please try again later.'
);

// Apply global rate limiting
app.use(globalLimiter);

// Body parsing middleware with enhanced security
app.use(express.json({ 
  limit: '10mb',
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ 
  extended: true, 
  limit: '10mb',
  parameterLimit: 1000
}));

// Data sanitization and security
app.use(mongoSanitize()); // Against NoSQL injection
app.use(hpp()); // Against HTTP parameter pollution

// Enhanced XSS protection
app.use((req, res, next) => {
  if (req.body) {
    const sanitizeObject = (obj) => {
      if (typeof obj !== 'object' || obj === null) return obj;
      
      if (Array.isArray(obj)) {
        return obj.map(sanitizeObject);
      }
      
      const sanitized = {};
      for (const [key, value] of Object.entries(obj)) {
        if (typeof value === 'string') {
          sanitized[key] = xss(value, {
            whiteList: {}, // No HTML tags allowed
            stripIgnoreTag: true,
            stripIgnoreTagBody: ['script']
          });
        } else if (typeof value === 'object') {
          sanitized[key] = sanitizeObject(value);
        } else {
          sanitized[key] = value;
        }
      }
      return sanitized;
    };
    
    req.body = sanitizeObject(req.body);
  }
  next();
});

// Compression middleware
app.use(compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
  level: 6,
  threshold: 1024
}));

// Serve static files from uploads directory
app.use('/uploads', express.static('uploads'));

// Enhanced logging middleware
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else if (process.env.NODE_ENV === 'test') {
  app.use(morgan('combined', {
    skip: (req, res) => req.path === '/health'
  }));
} else {
  app.use(morgan('combined', {
    stream: {
      write: (message) => {
        console.log(message.trim());
        // In production, you'd send this to a logging service
      }
    }
  }));
}

// Request ID middleware for tracing
app.use((req, res, next) => {
  req.requestId = req.headers['x-request-id'] || require('crypto').randomUUID();
  res.setHeader('X-Request-ID', req.requestId);
  next();
});

// Swagger documentation setup
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Santuary API',
      version: '2.0.0',
      description: 'Comprehensive banking API with authentication, transactions, and account management',
      contact: {
        name: 'API Support',
        email: 'api-support@Santuary.com'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      }
    },
    servers: [
      {
        url: process.env.NODE_ENV === 'production' 
          ? 'https://api.Santuary.com' 
          : `http://localhost:${process.env.PORT || 5000}`,
        description: process.env.NODE_ENV === 'production' ? 'Production server' : 'Development server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            message: { type: 'string', example: 'Error message' },
            error: { type: 'string', example: 'ERROR_CODE' },
            details: { type: 'object' }
          }
        },
        Success: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string', example: 'Operation successful' },
            data: { type: 'object' }
          }
        }
      }
    },
    security: [
      {
        bearerAuth: []
      }
    ]
  },
  apis: ['./routes/*.js', './server-enhanced.js'], // Path to the API docs
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

// Metrics endpoint for monitoring
app.get('/metrics', async (req, res) => {
  try {
    const dbTest = await query('SELECT NOW()');
    const memoryUsage = process.memoryUsage();
    
    res.set('Content-Type', 'text/plain');
    res.send(`
# HELP nodejs_memory_usage_bytes Memory usage in bytes
# TYPE nodejs_memory_usage_bytes gauge
nodejs_memory_usage_bytes{type="rss"} ${memoryUsage.rss}
nodejs_memory_usage_bytes{type="heapTotal"} ${memoryUsage.heapTotal}
nodejs_memory_usage_bytes{type="heapUsed"} ${memoryUsage.heapUsed}
nodejs_memory_usage_bytes{type="external"} ${memoryUsage.external}

# HELP database_connection_status Database connection status
# TYPE database_connection_status gauge
database_connection_status ${dbTest.rows.length > 0 ? 1 : 0}

# HELP api_requests_total Total number of API requests
# TYPE api_requests_total counter
api_requests_total 1
    `);
  } catch (error) {
    res.status(500).send('Error generating metrics');
  }
});

// Enhanced health check endpoint
app.get('/health', async (req, res) => {
  const startTime = Date.now();
  
  try {
    // Test database connection
    const dbTest = await query('SELECT NOW()');
    
    // Test Redis connection (if configured)
    let redisStatus = 'not_configured';
    if (process.env.REDIS_URL) {
      try {
        const redis = require('redis');
        const client = redis.createClient({ url: process.env.REDIS_URL });
        await client.connect();
        await client.ping();
        await client.quit();
        redisStatus = 'connected';
      } catch (redisError) {
        redisStatus = 'error';
      }
    }

    const responseTime = Date.now() - startTime;
    
    const healthData = {
      success: true,
      message: 'Server is healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: process.env.npm_package_version || '2.0.0',
      environment: process.env.NODE_ENV || 'development',
      responseTime: `${responseTime}ms`,
      services: {
        database: {
          status: 'connected',
          timestamp: dbTest.rows[0].now,
          responseTime: `${responseTime}ms`
        },
        redis: {
          status: redisStatus
        }
      },
      system: {
        nodeVersion: process.version,
        platform: process.platform,
        memory: process.memoryUsage(),
        cpuUsage: process.cpuUsage()
      }
    };

    // Determine overall health status
    const isHealthy = dbTest.rows.length > 0 && 
                     (redisStatus === 'connected' || redisStatus === 'not_configured');
    
    res.status(isHealthy ? 200 : 503).json(healthData);
    
  } catch (error) {
    console.error('Health check failed:', error);
    res.status(503).json({
      success: false,
      message: 'Server is unhealthy',
      timestamp: new Date().toISOString(),
      error: error.message,
      responseTime: `${Date.now() - startTime}ms`
    });
  }
});

// API documentation endpoint
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  explorer: true,
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Santuary API Documentation'
}));

// Debug validation endpoint
app.post('/api/debug/validation', require('./debug-register'));

// API routes with appropriate rate limiting
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/users', apiLimiter, usersRoutes);
app.use('/api/accounts', apiLimiter, accountRoutes);
app.use('/api/transactions', apiLimiter, transactionRoutes);
app.use('/api/cards', apiLimiter, cardRoutes);
app.use('/api/investments', apiLimiter, investmentRoutes);
app.use('/api/loans', apiLimiter, loanRoutes);
app.use('/api/bills', apiLimiter, billRoutes);
app.use('/api/notifications', apiLimiter, notificationRoutes);
app.use('/api/rates', apiLimiter, rateRoutes);

// Admin API routes - REMOVED

// User API routes
app.use('/api/user', apiLimiter, userRoutes);
app.use('/api/user/dashboard', apiLimiter, userDashboardRoutes);

// Public endpoints (no auth required)
app.use('/api/public', apiLimiter, publicRoutes);
// Admin-specific public routes removed

// Banking API routes (require authentication)
app.use('/api/banking', apiLimiter, bankingRoutes);

// API information endpoint
app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: 'Santuary API',
    version: '2.0.0',
    description: 'Comprehensive banking API with authentication, transactions, and account management',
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
      rates: '/api/rates',
      // Admin endpoints removed
      public: {
        contact: '/api/contact',
        newsletter: '/api/newsletter'
      }
    },
    documentation: '/api-docs',
    health: '/health',
    metrics: '/metrics'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    path: req.originalUrl,
    method: req.method,
    availableEndpoints: [
      '/api',
      '/api-docs',
      '/health',
      '/metrics'
    ]
  });
});

// Enhanced global error handler
app.use((err, req, res, next) => {
  const requestId = req.requestId || 'unknown';
  console.error(`[${requestId}] Global error handler:`, {
    error: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.headers['user-agent']
  });

  // Handle specific error types
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation Error',
      errors: err.details,
      requestId
    });
  }

  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token',
      error: 'INVALID_TOKEN',
      requestId
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Authentication token expired',
      error: 'TOKEN_EXPIRED',
      requestId
    });
  }

  if (err.code === '23505') { // PostgreSQL unique violation
    return res.status(409).json({
      success: false,
      message: 'Resource already exists',
      error: 'DUPLICATE_RESOURCE',
      requestId
    });
  }

  if (err.code === '23503') { // PostgreSQL foreign key violation
    return res.status(400).json({
      success: false,
      message: 'Referenced resource does not exist',
      error: 'INVALID_REFERENCE',
      requestId
    });
  }

  if (err.code === '42703') { // Undefined column
    return res.status(500).json({
      success: false,
      message: 'Database schema error. Please run migrations.',
      error: 'SCHEMA_ERROR',
      requestId
    });
  }

  // Rate limit error
  if (err.status === 429) {
    return res.status(429).json({
      success: false,
      message: err.message || 'Too many requests',
      error: 'RATE_LIMIT_EXCEEDED',
      retryAfter: err.retryAfter,
      requestId
    });
  }

  // CORS error
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({
      success: false,
      message: 'CORS policy violation',
      error: 'CORS_ERROR',
      requestId
    });
  }

  // Default error response
  const statusCode = err.statusCode || err.status || 500;
  const message = process.env.NODE_ENV === 'production' 
    ? 'Internal server error' 
    : err.message || 'Internal server error';

  res.status(statusCode).json({
    success: false,
    message,
    error: 'INTERNAL_ERROR',
    requestId,
    ...(process.env.NODE_ENV === 'development' && { 
      stack: err.stack,
      details: err 
    })
  });
});

// Graceful shutdown
const gracefulShutdown = (signal) => {
  console.log(`\n${signal} received, shutting down gracefully...`);
  
  server.close(() => {
    console.log('HTTP server closed');
    
    // Close database connections
    const { pool } = require('./config/database');
    if (pool) {
      pool.end(() => {
        console.log('Database connections closed');
        process.exit(0);
      });
    } else {
      process.exit(0);
    }
  });

  // Force close after 30 seconds
  setTimeout(() => {
    console.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 30000);
};

// Handle process signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  gracefulShutdown('uncaughtException');
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('unhandledRejection');
});

// Start server
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`🚀 Santuary API server running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health`);
  console.log(`📚 API documentation: http://localhost:${PORT}/api-docs`);
  console.log(`📈 Metrics: http://localhost:${PORT}/metrics`);
  console.log(`🔍 Request ID tracing enabled`);
  console.log(`🛡️  Enhanced security middleware active`);
});

module.exports = app;
