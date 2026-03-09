# Comprehensive Testing Strategy Guide

## Overview
This guide outlines a comprehensive testing strategy for the Banking Station backend, covering unit tests, integration tests, end-to-end tests, performance testing, and security testing.

## 1. Testing Pyramid Architecture

```
                    ┌─────────────────┐
                    │   E2E Tests     │
                    │   (10%)         │
                    │   • Playwright  │
                    │   • Cypress     │
                    └─────────────────┘
                ┌─────────────────────────┐
                │   Integration Tests     │
                │   (30%)                 │
                │   • Supertest           │
                │   • Test Containers     │
                │   • API Testing         │
                └─────────────────────────┘
            ┌─────────────────────────────────┐
            │      Unit Tests                 │
            │      (60%)                     │
            │      • Jest                    │
            │      • Mocking                 │
            │      • Coverage                │
            └─────────────────────────────────┘
```

## 2. Unit Testing Setup

### 2.1 Jest Configuration
```javascript
// jest.config.js
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testMatch: [
    '**/__tests__/**/*.js',
    '**/?(*.)+(spec|test).js'
  ],
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/**/*.test.js',
    '!src/**/*.spec.js',
    '!src/config/**',
    '!src/migrations/**'
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80
    }
  },
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
  testTimeout: 10000
};
```

### 2.2 Test Setup
```javascript
// tests/setup.js
const { Pool } = require('pg');
const Redis = require('redis');

// Test database setup
const testDb = new Pool({
  connectionString: process.env.TEST_DATABASE_URL,
  ssl: false
});

// Test Redis setup
const testRedis = Redis.createClient({
  url: process.env.TEST_REDIS_URL
});

beforeAll(async () => {
  // Setup test database
  await testDb.query('BEGIN');
  
  // Setup test Redis
  await testRedis.connect();
});

afterAll(async () => {
  // Cleanup test database
  await testDb.query('ROLLBACK');
  await testDb.end();
  
  // Cleanup test Redis
  await testRedis.quit();
});

beforeEach(async () => {
  // Clean up Redis before each test
  await testRedis.flushDb();
});

// Global test utilities
global.testDb = testDb;
global.testRedis = testRedis;
```

### 2.3 Unit Test Examples
```javascript
// tests/unit/services/tokenService.test.js
const TokenService = require('../../../src/services/tokenService');
const jwt = require('jsonwebtoken');

describe('TokenService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generateTokens', () => {
    it('should generate valid access and refresh tokens', () => {
      const userId = 'user-123';
      const tokens = TokenService.generateTokens(userId);

      expect(tokens).toHaveProperty('accessToken');
      expect(tokens).toHaveProperty('refreshToken');

      // Verify access token
      const accessDecoded = jwt.verify(tokens.accessToken, process.env.JWT_SECRET);
      expect(accessDecoded.userId).toBe(userId);
      expect(accessDecoded.type).toBe('access');

      // Verify refresh token
      const refreshDecoded = jwt.verify(tokens.refreshToken, process.env.JWT_REFRESH_SECRET);
      expect(refreshDecoded.userId).toBe(userId);
      expect(refreshDecoded.type).toBe('refresh');
    });

    it('should throw error with invalid secret', () => {
      process.env.JWT_SECRET = 'invalid';
      
      expect(() => {
        TokenService.generateTokens('user-123');
      }).toThrow();
    });
  });

  describe('validateRefreshToken', () => {
    it('should validate valid refresh token', async () => {
      const userId = 'user-123';
      const refreshToken = jwt.sign(
        { userId, type: 'refresh' },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: '7d' }
      );

      // Mock database query
      testDb.query.mockResolvedValue({ rows: [{ id: 1 }] });

      const isValid = await TokenService.validateRefreshToken(userId, refreshToken);
      expect(isValid).toBe(true);
    });

    it('should reject invalid refresh token', async () => {
      const userId = 'user-123';
      const refreshToken = 'invalid-token';

      const isValid = await TokenService.validateRefreshToken(userId, refreshToken);
      expect(isValid).toBe(false);
    });
  });
});
```

```javascript
// tests/unit/middleware/auth.test.js
const request = require('supertest');
const app = require('../../../src/app');
const { authenticate } = require('../../../src/middleware/auth');

describe('Authentication Middleware', () => {
  describe('authenticate', () => {
    it('should authenticate with valid token', async () => {
      const token = jwt.sign(
        { userId: 'user-123', type: 'access' },
        process.env.JWT_SECRET,
        { expiresIn: '15m' }
      );

      // Mock database query
      testDb.query.mockResolvedValue({
        rows: [{
          id: 'user-123',
          email: 'test@example.com',
          first_name: 'Test',
          last_name: 'User',
          is_active: true,
          role_name: 'customer',
          role_permissions: '["view_accounts"]'
        }]
      });

      const response = await request(app)
        .get('/protected-route')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
    });

    it('should reject without token', async () => {
      const response = await request(app)
        .get('/protected-route');

      expect(response.status).toBe(401);
      expect(response.body.message).toBe('Access token required');
    });

    it('should reject invalid token', async () => {
      const response = await request(app)
        .get('/protected-route')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
    });

    it('should reject expired token', async () => {
      const token = jwt.sign(
        { userId: 'user-123', type: 'access' },
        process.env.JWT_SECRET,
        { expiresIn: '-1h' } // Expired
      );

      const response = await request(app)
        .get('/protected-route')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(401);
      expect(response.body.message).toBe('Token expired');
    });
  });
});
```

## 3. Integration Testing

### 3.1 Integration Test Setup
```javascript
// tests/integration/setup.js
const { Pool } = require('pg');
const Redis = require('redis');
const { execSync } = require('child_process');

class TestDatabase {
  constructor() {
    this.db = new Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      ssl: false
    });
    this.redis = Redis.createClient({
      url: process.env.TEST_REDIS_URL
    });
  }

  async setup() {
    await this.redis.connect();
    await this.migrateDatabase();
    await this.seedDatabase();
  }

  async teardown() {
    await this.redis.flushDb();
    await this.redis.quit();
    await this.db.end();
  }

  async migrateDatabase() {
    execSync('npm run migrate:test', { stdio: 'inherit' });
  }

  async seedDatabase() {
    // Seed test data
    await this.db.query(`
      INSERT INTO user_roles (name, display_name, description, permissions) VALUES
      ('customer', 'Customer', 'Regular customer', '["view_accounts"]'),
      ('admin', 'Admin', 'Administrator', '["admin"]')
      ON CONFLICT (name) DO NOTHING
    `);

    await this.db.query(`
      INSERT INTO users (email, password_hash, first_name, last_name, role_id) VALUES
      ('customer@test.com', '$2a$12$hash', 'Customer', 'User', (SELECT id FROM user_roles WHERE name = 'customer')),
      ('admin@test.com', '$2a$12$hash', 'Admin', 'User', (SELECT id FROM user_roles WHERE name = 'admin'))
      ON CONFLICT (email) DO NOTHING
    `);
  }

  async clearDatabase() {
    const tables = [
      'audit_logs',
      'user_sessions',
      'refresh_tokens',
      'transactions',
      'accounts',
      'users'
    ];

    for (const table of tables) {
      await this.db.query(`DELETE FROM ${table}`);
    }
  }
}

module.exports = TestDatabase;
```

### 3.2 API Integration Tests
```javascript
// tests/integration/auth.test.js
const request = require('supertest');
const app = require('../../src/app');
const TestDatabase = require('./setup');

describe('Authentication API Integration', () => {
  let testDb;

  beforeAll(async () => {
    testDb = new TestDatabase();
    await testDb.setup();
  });

  afterAll(async () => {
    await testDb.teardown();
  });

  beforeEach(async () => {
    await testDb.clearDatabase();
    await testDb.seedDatabase();
  });

  describe('POST /api/auth/register', () => {
    it('should register new user successfully', async () => {
      const userData = {
        email: 'newuser@test.com',
        password: 'password123',
        firstName: 'New',
        lastName: 'User'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe(userData.email);
      expect(response.body.data.tokens.accessToken).toBeDefined();

      // Verify user in database
      const userResult = await testDb.db.query(
        'SELECT * FROM users WHERE email = $1',
        [userData.email]
      );
      expect(userResult.rows.length).toBe(1);
    });

    it('should reject duplicate email', async () => {
      const userData = {
        email: 'customer@test.com', // Already exists
        password: 'password123',
        firstName: 'Customer',
        lastName: 'User'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData);

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'invalid-email',
          password: '123' // Too short
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.errors).toBeDefined();
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login with valid credentials', async () => {
      const credentials = {
        email: 'customer@test.com',
        password: 'password123'
      };

      const response = await request(app)
        .post('/api/auth/login')
        .send(credentials);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.tokens.accessToken).toBeDefined();
      expect(response.body.data.user.email).toBe(credentials.email);
    });

    it('should reject invalid credentials', async () => {
      const credentials = {
        email: 'customer@test.com',
        password: 'wrongpassword'
      };

      const response = await request(app)
        .post('/api/auth/login')
        .send(credentials);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('should handle account lockout after multiple failed attempts', async () => {
      const credentials = {
        email: 'customer@test.com',
        password: 'wrongpassword'
      };

      // Attempt login 5 times
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/auth/login')
          .send(credentials);
      }

      // 6th attempt should be locked
      const response = await request(app)
        .post('/api/auth/login')
        .send(credentials);

      expect(response.status).toBe(423);
      expect(response.body.message).toContain('locked');
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('should refresh access token', async () => {
      // First login
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'customer@test.com',
          password: 'password123'
        });

      const { refreshToken } = loginResponse.body.data.tokens;

      // Refresh token
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken });

      expect(response.status).toBe(200);
      expect(response.body.data.accessToken).toBeDefined();
      expect(response.body.data.refreshToken).toBeDefined();
    });

    it('should reject invalid refresh token', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid-token' });

      expect(response.status).toBe(401);
    });
  });
});
```

```javascript
// tests/integration/accounts.test.js
const request = require('supertest');
const app = require('../../src/app');
const TestDatabase = require('./setup');

describe('Accounts API Integration', () => {
  let testDb;
  let authToken;
  let userId;

  beforeAll(async () => {
    testDb = new TestDatabase();
    await testDb.setup();
  });

  afterAll(async () => {
    await testDb.teardown();
  });

  beforeEach(async () => {
    await testDb.clearDatabase();
    await testDb.seedDatabase();

    // Login and get token
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'customer@test.com',
        password: 'password123'
      });

    authToken = loginResponse.body.data.tokens.accessToken;
    userId = loginResponse.body.data.user.id;
  });

  describe('POST /api/accounts', () => {
    it('should create new account', async () => {
      const accountData = {
        accountTypeId: 'checking-account-type-id',
        nickname: 'My Checking Account'
      };

      const response = await request(app)
        .post('/api/accounts')
        .set('Authorization', `Bearer ${authToken}`)
        .send(accountData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.account.nickname).toBe(accountData.nickname);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/api/accounts')
        .send({ nickname: 'Test Account' });

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/accounts', () => {
    beforeEach(async () => {
      // Create test account
      await request(app)
        .post('/api/accounts')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          accountTypeId: 'checking-account-type-id',
          nickname: 'Test Account'
        });
    });

    it('should get user accounts', async () => {
      const response = await request(app)
        .get('/api/accounts')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.accounts).toHaveLength(1);
    });

    it('should not return other users accounts', async () => {
      // Login as different user
      const adminLoginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@test.com',
          password: 'password123'
        });

      const response = await request(app)
        .get('/api/accounts')
        .set('Authorization', `Bearer ${adminLoginResponse.body.data.tokens.accessToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.accounts).toHaveLength(0);
    });
  });
});
```

## 4. End-to-End Testing

### 4.1 Playwright Configuration
```javascript
// tests/e2e/playwright.config.js
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
  ],
  webServer: {
    command: 'npm run start:test',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
});
```

### 4.2 E2E Test Examples
```javascript
// tests/e2e/user-journey.spec.js
const { test, expect } = require('@playwright/test');

test.describe('User Registration and Login Journey', () => {
  test('should complete full user registration flow', async ({ page }) => {
    await page.goto('/register');

    // Fill registration form
    await page.fill('[data-testid=email]', 'newuser@test.com');
    await page.fill('[data-testid=password]', 'Password123!');
    await page.fill('[data-testid=firstName]', 'John');
    await page.fill('[data-testid=lastName]', 'Doe');
    await page.fill('[data-testid=phone]', '+1234567890');

    // Submit form
    await page.click('[data-testid=register-button]');

    // Should redirect to dashboard
    await expect(page).toHaveURL('/dashboard');
    await expect(page.locator('[data-testid=welcome-message]')).toContainText('John');
  });

  test('should handle login with MFA', async ({ page }) => {
    // First, setup MFA for user
    await page.goto('/login');
    await page.fill('[data-testid=email]', 'user@test.com');
    await page.fill('[data-testid=password]', 'Password123!');
    await page.click('[data-testid=login-button]');

    // Should show MFA screen
    await expect(page.locator('[data-testid=mfa-screen]')).toBeVisible();
    
    // Enter MFA code (mocked in test environment)
    await page.fill('[data-testid=mfa-code]', '123456');
    await page.click('[data-testid=verify-mfa]');

    // Should redirect to dashboard
    await expect(page).toHaveURL('/dashboard');
  });

  test('should complete money transfer flow', async ({ page }) => {
    // Login
    await page.goto('/login');
    await page.fill('[data-testid=email]', 'user@test.com');
    await page.fill('[data-testid=password]', 'Password123!');
    await page.click('[data-testid=login-button]');

    // Navigate to transfer
    await page.click('[data-testid=transfer-link]');
    await expect(page).toHaveURL('/transfer');

    // Fill transfer form
    await page.selectOption('[data-testid=from-account]', 'Checking Account');
    await page.fill('[data-testid=to-account]', 'test@example.com');
    await page.fill('[data-testid=amount]', '100');
    await page.fill('[data-testid=description]', 'Test transfer');

    // Submit transfer
    await page.click('[data-testid=transfer-button]');

    // Should show success message
    await expect(page.locator('[data-testid=success-message]')).toBeVisible();
    
    // Verify transaction in history
    await page.click('[data-testid=history-link]');
    await expect(page.locator('[data-testid=transaction-item]')).toContainText('Test transfer');
  });
});
```

## 5. Performance Testing

### 5.1 Artillery Configuration
```yaml
# tests/performance/load-test.yml
config:
  target: 'http://localhost:5000'
  phases:
    - duration: 60
      arrivalRate: 10
      name: "Warm up"
    - duration: 120
      arrivalRate: 50
      name: "Load test"
    - duration: 60
      arrivalRate: 100
      name: "Stress test"
  payload:
    path: "tests/performance/test-data.csv"
    fields:
      - "email"
      - "password"

scenarios:
  - name: "Login and fetch accounts"
    weight: 70
    flow:
      - post:
          url: "/api/auth/login"
          json:
            email: "{{ email }}"
            password: "{{ password }}"
          capture:
            - json: "$.data.tokens.accessToken"
              as: "authToken"
      - get:
          url: "/api/accounts"
          headers:
            Authorization: "Bearer {{ authToken }}"

  - name: "Create transaction"
    weight: 20
    flow:
      - post:
          url: "/api/auth/login"
          json:
            email: "{{ email }}"
            password: "{{ password }}"
          capture:
            - json: "$.data.tokens.accessToken"
              as: "authToken"
      - post:
          url: "/api/transactions"
          headers:
            Authorization: "Bearer {{ authToken }}"
          json:
            fromAccountId: "test-account-id"
            toAccountId: "test-account-id-2"
            amount: 100
            description: "Test transaction"

  - name: "Health check"
    weight: 10
    flow:
      - get:
          url: "/health"
```

### 5.2 Performance Test Script
```javascript
// tests/performance/performance-test.js
const artillery = require('artillery');
const path = require('path');

async function runPerformanceTest() {
  console.log('Starting performance test...');

  const config = {
    config: path.join(__dirname, 'load-test.yml'),
    target: 'http://localhost:5000'
  };

  try {
    const results = await artillery.run(config);
    
    console.log('Performance test completed');
    console.log(`Total requests: ${results.aggregate.counters.http_requests}`);
    console.log(`Response time (p95): ${results.aggregate.latency.p95}ms`);
    console.log(`Response time (p99): ${results.aggregate.latency.p99}ms`);
    console.log(`Errors: ${results.aggregate.counters.http_errors}`);

    // Assert performance requirements
    if (results.aggregate.latency.p95 > 500) {
      throw new Error(`P95 response time exceeded threshold: ${results.aggregate.latency.p95}ms`);
    }

    if (results.aggregate.counters.http_errors > 0) {
      throw new Error(`Errors detected during load test: ${results.aggregate.counters.http_errors}`);
    }

  } catch (error) {
    console.error('Performance test failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  runPerformanceTest();
}

module.exports = { runPerformanceTest };
```

## 6. Security Testing

### 6.1 OWASP ZAP Integration
```javascript
// tests/security/zap-test.js
const ZapClient = require('zaproxy');

class SecurityTester {
  constructor() {
    this.zap = new ZapClient({
      proxy: 'http://localhost:8080'
    });
  }

  async runSecurityScan(targetUrl) {
    console.log('Starting security scan...');

    try {
      // Start spidering
      console.log('Starting spider scan...');
      const spiderId = await this.zap.spider.scan(targetUrl);
      
      // Wait for spider to complete
      let progress = 0;
      while (progress < 100) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        const status = await this.zap.spider.status(spiderId);
        progress = parseInt(status.status);
        console.log(`Spider progress: ${progress}%`);
      }

      // Start active scan
      console.log('Starting active scan...');
      const scanId = await this.zap.ascan.scan(targetUrl);
      
      // Wait for active scan to complete
      progress = 0;
      while (progress < 100) {
        await new Promise(resolve => setTimeout(resolve, 5000));
        const status = await this.zap.ascan.status(scanId);
        progress = parseInt(status.status);
        console.log(`Active scan progress: ${progress}%`);
      }

      // Get alerts
      const alerts = await this.zap.core.alerts();
      
      // Generate report
      const report = await this.zap.core.htmlreport();
      require('fs').writeFileSync('security-report.html', report);

      // Check for high-risk alerts
      const highRiskAlerts = alerts.alerts.filter(alert => 
        alert.risk === 'High' || alert.risk === 'Critical'
      );

      if (highRiskAlerts.length > 0) {
        console.error(`Found ${highRiskAlerts.length} high-risk security issues:`);
        highRiskAlerts.forEach(alert => {
          console.error(`- ${alert.alert}: ${alert.desc}`);
        });
        throw new Error('Security scan failed: High-risk vulnerabilities found');
      }

      console.log('Security scan completed successfully');
      return alerts;

    } catch (error) {
      console.error('Security scan failed:', error);
      throw error;
    }
  }
}

module.exports = SecurityTester;
```

### 6.2 Security Test Cases
```javascript
// tests/security/api-security.test.js
const request = require('supertest');
const app = require('../../src/app');

describe('API Security Tests', () => {
  describe('Authentication Security', () => {
    it('should prevent brute force attacks', async () => {
      const credentials = {
        email: 'test@test.com',
        password: 'wrongpassword'
      };

      // Attempt multiple failed logins
      for (let i = 0; i < 10; i++) {
        await request(app)
          .post('/api/auth/login')
          .send(credentials);
      }

      // Should be rate limited
      const response = await request(app)
        .post('/api/auth/login')
        .send(credentials);

      expect(response.status).toBe(429);
    });

    it('should prevent SQL injection', async () => {
      const maliciousInput = "'; DROP TABLE users; --";
      
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: maliciousInput,
          password: 'password'
        });

      // Should not crash and should return validation error
      expect(response.status).toBe(400);
    });

    it('should prevent XSS attacks', async () => {
      const xssPayload = '<script>alert("xss")</script>';
      
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@test.com',
          password: 'password123',
          firstName: xssPayload,
          lastName: 'User'
        });

      // Should sanitize input
      expect(response.status).toBe(201);
      expect(response.body.data.user.firstName).not.toContain('<script>');
    });

    it('should validate JWT tokens properly', async () => {
      const maliciousToken = 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkbWluIiwiaWF0IjoxNTE2MjM5MDIyfQ.';
      
      const response = await request(app)
        .get('/api/accounts')
        .set('Authorization', `Bearer ${maliciousToken}`);

      expect(response.status).toBe(401);
    });
  });

  describe('Input Validation', () => {
    it('should handle large payloads', async () => {
      const largePayload = 'x'.repeat(10 * 1024 * 1024); // 10MB
      
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@test.com',
          password: 'password123',
          firstName: largePayload
        });

      expect(response.status).toBe(413); // Payload Too Large
    });

    it('should validate email format', async () => {
      const invalidEmails = [
        'plainaddress',
        '@missingdomain.com',
        'missing@.com',
        'spaces @domain.com',
        'user@domain..com'
      ];

      for (const email of invalidEmails) {
        const response = await request(app)
          .post('/api/auth/register')
          .send({
            email,
            password: 'password123',
            firstName: 'Test',
            lastName: 'User'
          });

        expect(response.status).toBe(400);
      }
    });
  });

  describe('CORS Security', () => {
    it('should block requests from unauthorized origins', async () => {
      const response = await request(app)
        .get('/api/accounts')
        .set('Origin', 'https://malicious-site.com');

      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('should allow requests from authorized origins', async () => {
      const response = await request(app)
        .get('/api/accounts')
        .set('Origin', 'http://localhost:3000');

      expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    });
  });
});
```

## 7. Test Scripts and Commands

### 7.1 Package.json Scripts
```json
{
  "scripts": {
    "test": "jest",
    "test:unit": "jest --testPathPattern=tests/unit",
    "test:integration": "jest --testPathPattern=tests/integration",
    "test:e2e": "playwright test",
    "test:performance": "node tests/performance/performance-test.js",
    "test:security": "jest --testPathPattern=tests/security",
    "test:smoke": "jest --testPathPattern=tests/smoke",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage",
    "test:ci": "jest --ci --coverage --watchAll=false"
  }
}
```

### 7.2 Test Data Factory
```javascript
// tests/factories/userFactory.js
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

class UserFactory {
  static async create(overrides = {}) {
    const defaultUser = {
      id: uuidv4(),
      email: `user-${Date.now()}@test.com`,
      passwordHash: await bcrypt.hash('password123', 12),
      firstName: 'Test',
      lastName: 'User',
      isActive: true,
      isVerified: true,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    return { ...defaultUser, ...overrides };
  }

  static async createMany(count, overrides = {}) {
    const users = [];
    for (let i = 0; i < count; i++) {
      users.push(await this.create({
        ...overrides,
        email: `user-${i}-${Date.now()}@test.com`
      }));
    }
    return users;
  }
}

module.exports = UserFactory;
```

## 8. Continuous Integration Testing

### 8.1 GitHub Actions Test Workflow
```yaml
# .github/workflows/test.yml
name: Test Suite

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run unit tests
        run: npm run test:unit
      
      - name: Upload coverage to Codecov
        uses: codecov/codecov-action@v3
        with:
          file: ./coverage/lcov.info

  integration-tests:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: test_db
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 5432:5432
      
      redis:
        image: redis:7
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 6379:6379

    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run integration tests
        run: npm run test:integration
        env:
          TEST_DATABASE_URL: postgresql://postgres:postgres@localhost:5432/test_db
          TEST_REDIS_URL: redis://localhost:6379

  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Install Playwright browsers
        run: npx playwright install --with-deps
      
      - name: Run E2E tests
        run: npm run test:e2e
      
      - uses: actions/upload-artifact@v3
        if: always()
        with:
          name: playwright-report
          path: playwright-report/

  performance-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Start application
        run: npm start &
      
      - name: Wait for application to be ready
        run: sleep 30
      
      - name: Run performance tests
        run: npm run test:performance

  security-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run security tests
        run: npm run test:security
      
      - name: Run Snyk security scan
        uses: snyk/actions/node@master
        env:
          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}
```

This comprehensive testing strategy ensures the Banking Station backend is thoroughly tested across all levels, from unit tests to end-to-end scenarios, with proper performance and security validation.
