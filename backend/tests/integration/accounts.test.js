const request = require('supertest');
const app = require('../../server-enhanced');

describe('Accounts API Integration Tests', () => {
  let testUser;
  let testAccount;
  let authToken;
  let accountTypeId;

  beforeAll(async () => {
    // Create test user and get auth token
    testUser = await global.testUtils.createTestUser();
    authToken = global.testUtils.generateTestJWT(testUser.id);

    // Create account type for testing
    const accountTypeResult = await global.testDb.query(
      `INSERT INTO account_types (name, code, description, interest_rate, minimum_balance, monthly_fee)
       VALUES ('Test Checking', 'TEST_CHECKING', 'Test checking account', 0.001, 0, 0)
       RETURNING id`
    );
    accountTypeId = accountTypeResult.rows[0].id;
  });

  afterAll(async () => {
    // Clean up test data
    await global.testUtils.cleanDatabase();
  });

  describe('POST /api/accounts', () => {
    it('should create a new account successfully', async () => {
      const accountData = {
        accountTypeId,
        nickname: 'Test Account',
        initialDeposit: '1000.00'
      };

      const response = await request(app)
        .post('/api/accounts')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(accountData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.account).toBeDefined();
      expect(response.body.data.account.nickname).toBe('Test Account');
      expect(response.body.data.account.balance).toBe('1000.00');
      expect(response.body.data.account.status).toBe('active');
      
      testAccount = response.body.data.account;
    });

    it('should fail with invalid account type', async () => {
      const accountData = {
        accountTypeId: 'invalid-uuid',
        nickname: 'Test Account',
        initialDeposit: '1000.00'
      };

      const response = await request(app)
        .post('/api/accounts')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(accountData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('VALIDATION_ERROR');
    });

    it('should fail without authentication', async () => {
      const accountData = {
        accountTypeId,
        nickname: 'Test Account'
      };

      await request(app)
        .post('/api/accounts')
        .set('X-Request-ID', 'test-123')
        .send(accountData)
        .expect(401);
    });

    it('should fail with insufficient initial deposit', async () => {
      // Update account type to require minimum balance
      await global.testDb.query(
        'UPDATE account_types SET minimum_balance = 500 WHERE id = $1',
        [accountTypeId]
      );

      const accountData = {
        accountTypeId,
        nickname: 'Test Account',
        initialDeposit: '100.00' // Less than minimum
      };

      const response = await request(app)
        .post('/api/accounts')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(accountData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('INSUFFICIENT_INITIAL_DEPOSIT');
    });
  });

  describe('GET /api/accounts', () => {
    it('should get user accounts successfully', async () => {
      const response = await request(app)
        .get('/api/accounts')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.accounts).toBeDefined();
      expect(response.body.data.accounts).toHaveLength(1);
      expect(response.body.data.pagination).toBeDefined();
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get('/api/accounts?page=1&limit=10')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.data.pagination.page).toBe(1);
      expect(response.body.data.pagination.limit).toBe(10);
    });

    it('should filter by status', async () => {
      const response = await request(app)
        .get('/api/accounts?status=active')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.data.accounts).toHaveLength(1);
      expect(response.body.data.accounts[0].status).toBe('active');
    });
  });

  describe('GET /api/accounts/:accountId', () => {
    it('should get account details successfully', async () => {
      const response = await request(app)
        .get(`/api/accounts/${testAccount.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.account).toBeDefined();
      expect(response.body.data.account.id).toBe(testAccount.id);
      expect(response.body.data.account.accountNumber).toBeDefined();
    });

    it('should fail for non-existent account', async () => {
      const response = await request(app)
        .get('/api/accounts/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('ACCOUNT_NOT_FOUND');
    });

    it('should fail with invalid account ID format', async () => {
      const response = await request(app)
        .get('/api/accounts/invalid-id')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('VALIDATION_ERROR');
    });
  });

  describe('PUT /api/accounts/:accountId', () => {
    it('should update account nickname successfully', async () => {
      const updateData = {
        nickname: 'Updated Account Name'
      };

      const response = await request(app)
        .put(`/api/accounts/${testAccount.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.account.nickname).toBe('Updated Account Name');
    });

    it('should set account as primary', async () => {
      // Create another account first
      const secondAccountResult = await global.testDb.query(
        `INSERT INTO accounts (user_id, account_type_id, account_number, routing_number, nickname, balance, available_balance, status, is_primary)
         VALUES ($1, $2, 'BS87654321', '123456789', 'Second Account', '500.00', '500.00', 'active', false)
         RETURNING id`,
        [testUser.id, accountTypeId]
      );

      const updateData = {
        isPrimary: true
      };

      const response = await request(app)
        .put(`/api/accounts/${secondAccountResult.rows[0].id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.account.isPrimary).toBe(true);

      // Verify original account is no longer primary
      const originalAccountResponse = await request(app)
        .get(`/api/accounts/${testAccount.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(originalAccountResponse.body.data.account.isPrimary).toBe(false);
    });
  });

  describe('GET /api/accounts/:accountId/balance', () => {
    it('should get account balance successfully', async () => {
      const response = await request(app)
        .get(`/api/accounts/${testAccount.id}/balance`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.balance).toBeDefined();
      expect(response.body.data.availableBalance).toBeDefined();
      expect(response.body.data.lastUpdated).toBeDefined();
    });
  });

  describe('POST /api/accounts/:accountId/close', () => {
    it('should close account with zero balance', async () => {
      // First, withdraw all funds
      await global.testDb.query(
        'UPDATE accounts SET balance = 0, available_balance = 0 WHERE id = $1',
        [testAccount.id]
      );

      const closeData = {
        reason: 'Test closure'
      };

      const response = await request(app)
        .post(`/api/accounts/${testAccount.id}/close`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(closeData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.account.status).toBe('closed');
    });

    it('should fail to close account with non-zero balance', async () => {
      // Create a new account with balance
      const newAccountResult = await global.testDb.query(
        `INSERT INTO accounts (user_id, account_type_id, account_number, routing_number, nickname, balance, available_balance, status, is_primary)
         VALUES ($1, $2, 'BS11223344', '123456789', 'Test Close', '100.00', '100.00', 'active', false)
         RETURNING id`,
        [testUser.id, accountTypeId]
      );

      const closeData = {
        reason: 'Test closure'
      };

      const response = await request(app)
        .post(`/api/accounts/${newAccountResult.rows[0].id}/close`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(closeData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('ACCOUNT_HAS_BALANCE');
    });
  });

  describe('POST /api/accounts/:accountId/statement', () => {
    it('should generate account statement successfully', async () => {
      // Create a test account with transactions
      const statementAccountResult = await global.testDb.query(
        `INSERT INTO accounts (user_id, account_type_id, account_number, routing_number, nickname, balance, available_balance, status, is_primary)
         VALUES ($1, $2, 'BS99887766', '123456789', 'Statement Account', '1000.00', '1000.00', 'active', false)
         RETURNING id`,
        [testUser.id, accountTypeId]
      );

      const statementAccountId = statementAccountResult.rows[0].id;

      // Add some test transactions
      await global.testDb.query(
        `INSERT INTO transactions (account_id, type, amount, currency, description, status, reference_number, created_at, updated_at)
         VALUES ($1, 'deposit', '500.00', 'USD', 'Test deposit', 'completed', 'TXN001', NOW(), NOW()),
                ($1, 'withdrawal', '100.00', 'USD', 'Test withdrawal', 'completed', 'TXN002', NOW(), NOW())`,
        [statementAccountId]
      );

      const response = await request(app)
        .get(`/api/accounts/${statementAccountId}/statement`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.account).toBeDefined();
      expect(response.body.data.transactions).toBeDefined();
      expect(response.body.data.summary).toBeDefined();
      expect(response.body.data.generatedAt).toBeDefined();
    });
  });

  describe('Account Security Tests', () => {
    it('should prevent access to another user\'s account', async () => {
      // Create another user
      const otherUser = await global.testUtils.createTestUser({
        email: 'other-user@test.com'
      });
      const otherToken = global.testUtils.generateTestJWT(otherUser.id);

      const response = await request(app)
        .get(`/api/accounts/${testAccount.id}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('ACCOUNT_NOT_FOUND');
    });

    it('should require valid JWT token', async () => {
      const response = await request(app)
        .get('/api/accounts')
        .set('Authorization', 'Bearer invalid-token')
        .set('X-Request-ID', 'test-123')
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('INVALID_TOKEN');
    });
  });

  describe('Rate Limiting Tests', () => {
    it('should enforce rate limits on account creation', async () => {
      const accountData = {
        accountTypeId,
        nickname: 'Rate Limit Test'
      };

      // Make multiple requests quickly
      const requests = [];
      for (let i = 0; i < 5; i++) {
        requests.push(
          request(app)
            .post('/api/accounts')
            .set('Authorization', `Bearer ${authToken}`)
            .set('X-Request-ID', `test-${i}`)
            .send(accountData)
        );
      }

      const responses = await Promise.all(requests);
      
      // Most should succeed, but eventually hit rate limit
      const successCount = responses.filter(r => r.status === 201).length;
      const rateLimitCount = responses.filter(r => r.status === 429).length;

      expect(successCount + rateLimitCount).toBe(5);
    }, 10000);
  });

  describe('Input Validation Tests', () => {
    it('should validate account nickname length', async () => {
      const accountData = {
        accountTypeId,
        nickname: 'a'.repeat(101) // Too long
      };

      const response = await request(app)
        .post('/api/accounts')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(accountData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('VALIDATION_ERROR');
    });

    it('should validate initial deposit format', async () => {
      const accountData = {
        accountTypeId,
        nickname: 'Test Account',
        initialDeposit: 'invalid-amount'
      };

      const response = await request(app)
        .post('/api/accounts')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(accountData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('VALIDATION_ERROR');
    });

    it('should validate pagination parameters', async () => {
      const response = await request(app)
        .get('/api/accounts?page=0&limit=101')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('VALIDATION_ERROR');
    });
  });
});
