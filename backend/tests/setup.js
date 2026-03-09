const { Pool } = require('pg');
const Redis = require('redis');

// Global test configuration
global.testConfig = {
  database: {
    host: process.env.TEST_DB_HOST || 'localhost',
    port: process.env.TEST_DB_PORT || 5432,
    database: process.env.TEST_DB_NAME || 'banks_station_test',
    username: process.env.TEST_DB_USER || 'test_user',
    password: process.env.TEST_DB_PASSWORD || 'test_password'
  },
  redis: {
    host: process.env.TEST_REDIS_HOST || 'localhost',
    port: process.env.TEST_REDIS_PORT || 6379,
    db: process.env.TEST_REDIS_DB || 1
  }
};

// Test database setup
const testDb = new Pool({
  host: global.testConfig.database.host,
  port: global.testConfig.database.port,
  database: global.testConfig.database.database,
  user: global.testConfig.database.username,
  password: global.testConfig.database.password,
  ssl: false,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Test Redis setup
const testRedis = Redis.createClient({
  socket: {
    host: global.testConfig.redis.host,
    port: global.testConfig.redis.port
  },
  database: global.testConfig.redis.db
});

// Global test utilities
global.testUtils = {
  // Database utilities
  async cleanDatabase() {
    const tables = [
      'audit_logs',
      'user_sessions',
      'refresh_tokens',
      'mfa_backup_codes',
      'mfa_otps',
      'mfa_secrets',
      'notifications',
      'bills',
      'loan_payments',
      'loans',
      'investment_holdings',
      'investment_portfolios',
      'cards',
      'transactions',
      'accounts',
      'users',
      'user_roles'
    ];

    // Disable foreign key constraints temporarily
    await testDb.query('SET session_replication_role = replica;');
    
    for (const table of tables) {
      try {
        await testDb.query(`DELETE FROM ${table}`);
      } catch (error) {
        console.warn(`Warning: Could not clean table ${table}:`, error.message);
      }
    }
    
    // Re-enable foreign key constraints
    await testDb.query('SET session_replication_role = DEFAULT;');
  },

  async createTestUser(overrides = {}) {
    const defaultUser = {
      email: `test-${Date.now()}@example.com`,
      passwordHash: '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBdXwtGtrmu.Iq', // 'password123'
      firstName: 'Test',
      lastName: 'User',
      phone: '+1234567890',
      isActive: true,
      isVerified: true,
      kycStatus: 'verified',
      riskScore: 0
    };

    const user = { ...defaultUser, ...overrides };

    const result = await testDb.query(`
      INSERT INTO users (email, password_hash, first_name, last_name, phone, is_active, is_verified, kyc_status, risk_score)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `, [
      user.email,
      user.passwordHash,
      user.firstName,
      user.lastName,
      user.phone,
      user.isActive,
      user.isVerified,
      user.kycStatus,
      user.riskScore
    ]);

    return result.rows[0];
  },

  async createTestRole(overrides = {}) {
    const defaultRole = {
      name: `test-role-${Date.now()}`,
      displayName: 'Test Role',
      description: 'A test role for testing',
      permissions: JSON.stringify(['test_permission'])
    };

    const role = { ...defaultRole, ...overrides };

    const result = await testDb.query(`
      INSERT INTO user_roles (name, display_name, description, permissions)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `, [role.name, role.displayName, role.description, role.permissions]);

    return result.rows[0];
  },

  async createTestAccount(userId, overrides = {}) {
    const defaultAccount = {
      userId,
      accountNumber: `BS${Math.random().toString().substr(2, 8)}`,
      routingNumber: '123456789',
      nickname: 'Test Account',
      balance: '1000.00',
      availableBalance: '1000.00',
      status: 'active',
      isPrimary: false
    };

    const account = { ...defaultAccount, ...overrides };

    // First create an account type
    const accountTypeResult = await testDb.query(`
      INSERT INTO account_types (name, code, description, interest_rate, minimum_balance, monthly_fee)
      VALUES ('Test Checking', 'TEST_CHECKING', 'Test checking account', 0.001, 0, 0)
      RETURNING id
    `);

    const result = await testDb.query(`
      INSERT INTO accounts (user_id, account_type_id, account_number, routing_number, nickname, balance, available_balance, status, is_primary)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `, [
      account.userId,
      accountTypeResult.rows[0].id,
      account.accountNumber,
      account.routingNumber,
      account.nickname,
      account.balance,
      account.availableBalance,
      account.status,
      account.isPrimary
    ]);

    return result.rows[0];
  },

  // Redis utilities
  async cleanRedis() {
    try {
      await testRedis.flushDb();
    } catch (error) {
      console.warn('Warning: Could not clean Redis:', error.message);
    }
  },

  // Authentication utilities
  generateTestJWT(userId, additionalClaims = {}) {
    const jwt = require('jsonwebtoken');
    return jwt.sign(
      { 
        userId, 
        type: 'access',
        ...additionalClaims 
      },
      process.env.JWT_SECRET || 'test-secret',
      { 
        expiresIn: '1h',
        issuer: 'Santuary-api',
        audience: 'Santuary-client'
      }
    );
  },

  generateTestRefreshToken(userId) {
    const jwt = require('jsonwebtoken');
    return jwt.sign(
      { 
        userId, 
        type: 'refresh',
        jti: `test-${Date.now()}`
      },
      process.env.JWT_REFRESH_SECRET || 'test-refresh-secret',
      { 
        expiresIn: '7d',
        issuer: 'Santuary-api',
        audience: 'Santuary-client'
      }
    );
  },

  // HTTP utilities
  async makeAuthenticatedRequest(app, method, url, data = null, userId = null) {
    const token = userId ? this.generateTestJWT(userId) : this.generateTestJWT('test-user-id');
    
    let request = require('supertest')(app)[method.toLowerCase()](url)
      .set('Authorization', `Bearer ${token}`)
      .set('X-Request-ID', `test-${Date.now()}`);

    if (data) {
      request = request.send(data);
    }

    return request;
  },

  // Time utilities
  async sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  },

  // Random utilities
  randomString(length = 10) {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  },

  randomEmail() {
    return `test-${this.randomString(8)}@example.com`;
  },

  randomPhoneNumber() {
    return `+1${Math.floor(Math.random() * 9000000000) + 1000000000}`;
  }
};

// Global setup and teardown
beforeAll(async () => {
  console.log('Setting up test environment...');
  
  // Connect to Redis
  try {
    await testRedis.connect();
    console.log('✅ Redis connected for testing');
  } catch (error) {
    console.warn('⚠️  Redis connection failed, some tests may be skipped:', error.message);
  }

  // Test database connection
  try {
    await testDb.query('SELECT NOW()');
    console.log('✅ Database connected for testing');
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    throw error;
  }

  // Set test environment variables
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-jwt-secret';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
  process.env.LOG_LEVEL = 'error'; // Reduce log noise during tests
});

afterAll(async () => {
  console.log('Cleaning up test environment...');
  
  // Clean up database
  try {
    await global.testUtils.cleanDatabase();
    await testDb.end();
    console.log('✅ Database cleaned up');
  } catch (error) {
    console.warn('⚠️  Database cleanup warning:', error.message);
  }

  // Clean up Redis
  try {
    await global.testUtils.cleanRedis();
    await testRedis.quit();
    console.log('✅ Redis cleaned up');
  } catch (error) {
    console.warn('⚠️  Redis cleanup warning:', error.message);
  }
});

beforeEach(async () => {
  // Clean up before each test
  await global.testUtils.cleanDatabase();
  await global.testUtils.cleanRedis();
});

// Make test utilities and connections globally available
global.testDb = testDb;
global.testRedis = testRedis;

// Console override for cleaner test output
const originalConsole = global.console;
global.console = {
  ...originalConsole,
  log: process.env.VERBOSE_TESTS ? originalConsole.log : () => {},
  info: process.env.VERBOSE_TESTS ? originalConsole.info : () => {},
  debug: process.env.VERBOSE_TESTS ? originalConsole.debug : () => {},
  warn: originalConsole.warn,
  error: originalConsole.error
};

// Handle unhandled promise rejections in tests
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Handle uncaught exceptions in tests
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});
