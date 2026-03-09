const request = require('supertest');
const app = require('../../server-enhanced');

describe('Transactions API Integration Tests', () => {
  let testUser;
  let fromAccount;
  let toAccount;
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

    // Create test accounts
    const fromAccountResult = await global.testDb.query(
      `INSERT INTO accounts (user_id, account_type_id, account_number, routing_number, nickname, balance, available_balance, status, is_primary)
       VALUES ($1, $2, 'BS12345678', '123456789', 'From Account', '2000.00', '2000.00', 'active', true)
       RETURNING *`,
      [testUser.id, accountTypeId]
    );

    const toAccountResult = await global.testDb.query(
      `INSERT INTO accounts (user_id, account_type_id, account_number, routing_number, nickname, balance, available_balance, status, is_primary)
       VALUES ($1, $2, 'BS87654321', '123456789', 'To Account', '1000.00', '1000.00', 'active', false)
       RETURNING *`,
      [testUser.id, accountTypeId]
    );

    fromAccount = fromAccountResult.rows[0];
    toAccount = toAccountResult.rows[0];
  });

  afterAll(async () => {
    await global.testUtils.cleanDatabase();
  });

  describe('POST /api/transactions', () => {
    it('should process transaction successfully', async () => {
      const transactionData = {
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        amount: '500.00',
        description: 'Test transfer',
        currency: 'USD'
      };

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(transactionData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.transaction).toBeDefined();
      expect(response.body.data.transaction.amount).toBe('500.00');
      expect(response.body.data.transaction.status).toBe('completed');
      expect(response.body.data.transaction.referenceNumber).toBeDefined();
    });

    it('should fail with insufficient funds', async () => {
      const transactionData = {
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        amount: '5000.00', // More than available
        description: 'Test transfer'
      };

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(transactionData)
        .expect(409);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('INSUFFICIENT_FUNDS');
    });

    it('should fail with same source and destination accounts', async () => {
      const transactionData = {
        fromAccountId: fromAccount.id,
        toAccountId: fromAccount.id, // Same account
        amount: '100.00',
        description: 'Test transfer'
      };

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(transactionData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('SAME_ACCOUNT_TRANSFER');
    });

    it('should fail with invalid amount', async () => {
      const transactionData = {
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        amount: '-100.00', // Negative amount
        description: 'Test transfer'
      };

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(transactionData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('VALIDATION_ERROR');
    });

    it('should schedule future transaction', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);

      const transactionData = {
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        amount: '100.00',
        description: 'Scheduled transfer',
        scheduledFor: futureDate.toISOString()
      };

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(transactionData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.transaction.status).toBe('scheduled');
      expect(response.body.data.transaction.scheduledFor).toBeDefined();
    });

    it('should fail without authentication', async () => {
      const transactionData = {
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        amount: '100.00',
        description: 'Test transfer'
      };

      await request(app)
        .post('/api/transactions')
        .set('X-Request-ID', 'test-123')
        .send(transactionData)
        .expect(401);
    });
  });

  describe('GET /api/transactions', () => {
    it('should get transaction history successfully', async () => {
      const response = await request(app)
        .get(`/api/transactions?accountId=${fromAccount.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.transactions).toBeDefined();
      expect(response.body.data.pagination).toBeDefined();
      expect(Array.isArray(response.body.data.transactions)).toBe(true);
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get(`/api/transactions?accountId=${fromAccount.id}&page=1&limit=10`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.data.pagination.page).toBe(1);
      expect(response.body.data.pagination.limit).toBe(10);
    });

    it('should filter by transaction type', async () => {
      const response = await request(app)
        .get(`/api/transactions?accountId=${fromAccount.id}&type=transfer`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.transactions.forEach(transaction => {
        expect(['transfer', 'transfer_received']).toContain(transaction.type);
      });
    });

    it('should filter by status', async () => {
      const response = await request(app)
        .get(`/api/transactions?accountId=${fromAccount.id}&status=completed`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.transactions.forEach(transaction => {
        expect(transaction.status).toBe('completed');
      });
    });

    it('should filter by date range', async () => {
      const today = new Date().toISOString().split('T')[0];
      const response = await request(app)
        .get(`/api/transactions?accountId=${fromAccount.id}&startDate=${today}&endDate=${today}`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.success).toBe(true);
    });

    it('should fail without account ID', async () => {
      const response = await request(app)
        .get('/api/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/transactions/:transactionId', () => {
    let testTransaction;

    beforeAll(async () => {
      // Create a test transaction
      const transactionResult = await global.testDb.query(
        `INSERT INTO transactions 
         (user_id, account_id, to_account_id, type, amount, currency, description, status, reference_number, created_at, updated_at)
         VALUES ($1, $2, $3, 'transfer', '200.00', 'USD', 'Test transaction', 'completed', 'TXN123456', NOW(), NOW())
         RETURNING *`,
        [testUser.id, fromAccount.id, toAccount.id]
      );
      testTransaction = transactionResult.rows[0];
    });

    it('should get transaction details successfully', async () => {
      const response = await request(app)
        .get(`/api/transactions/${testTransaction.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.transaction).toBeDefined();
      expect(response.body.data.transaction.id).toBe(testTransaction.id);
      expect(response.body.data.transaction.amount).toBe('200.00');
    });

    it('should fail for non-existent transaction', async () => {
      const response = await request(app)
        .get('/api/transactions/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('TRANSACTION_NOT_FOUND');
    });

    it('should fail with invalid transaction ID format', async () => {
      const response = await request(app)
        .get('/api/transactions/invalid-id')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/transactions/:transactionId/reverse', () => {
    let reversibleTransaction;

    beforeAll(async () => {
      // Create a completed transaction for reversal
      const transactionResult = await global.testDb.query(
        `INSERT INTO transactions 
         (user_id, account_id, to_account_id, type, amount, currency, description, status, reference_number, completed_at, created_at, updated_at)
         VALUES ($1, $2, $3, 'transfer', '300.00', 'USD', 'Reversible transaction', 'completed', 'TXN789012', NOW(), NOW(), NOW())
         RETURNING *`,
        [testUser.id, fromAccount.id, toAccount.id]
      );
      reversibleTransaction = transactionResult.rows[0];
    });

    it('should reverse transaction successfully', async () => {
      const reverseData = {
        reason: 'Customer requested reversal'
      };

      const response = await request(app)
        .post(`/api/transactions/${reversibleTransaction.id}/reverse`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(reverseData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('reversed');
      expect(response.body.data.reversalReference).toBeDefined();
    });

    it('should fail to reverse already reversed transaction', async () => {
      const reverseData = {
        reason: 'Duplicate reversal attempt'
      };

      const response = await request(app)
        .post(`/api/transactions/${reversibleTransaction.id}/reverse`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(reverseData)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('TRANSACTION_NOT_FOUND');
    });

    it('should fail without reason', async () => {
      const response = await request(app)
        .post(`/api/transactions/${reversibleTransaction.id}/reverse`)
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/transactions/scheduled/list', () => {
    beforeAll(async () => {
      // Create a scheduled transaction
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);

      await global.testDb.query(
        `INSERT INTO transactions 
         (user_id, account_id, to_account_id, type, amount, currency, description, status, reference_number, scheduled_for, created_at, updated_at)
         VALUES ($1, $2, $3, 'transfer', '150.00', 'USD', 'Scheduled transaction', 'scheduled', 'TXN345678', $4, NOW(), NOW())`,
        [testUser.id, fromAccount.id, toAccount.id, futureDate]
      );
    });

    it('should get scheduled transactions successfully', async () => {
      const response = await request(app)
        .get('/api/transactions/scheduled/list')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.transactions).toBeDefined();
      expect(Array.isArray(response.body.data.transactions)).toBe(true);
      
      // Should include the scheduled transaction
      const scheduledTransactions = response.body.data.transactions.filter(t => t.status === 'scheduled');
      expect(scheduledTransactions.length).toBeGreaterThan(0);
    });

    it('should support pagination for scheduled transactions', async () => {
      const response = await request(app)
        .get('/api/transactions/scheduled/list?page=1&limit=5')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(200);

      expect(response.body.data.pagination.page).toBe(1);
      expect(response.body.data.pagination.limit).toBe(5);
    });
  });

  describe('Transaction Risk Assessment Tests', () => {
    it('should flag high-risk transactions', async () => {
      // Update user to high risk
      await global.testDb.query(
        'UPDATE users SET risk_score = 90 WHERE id = $1',
        [testUser.id]
      );

      const transactionData = {
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        amount: '15000.00', // Large amount
        description: 'High risk test'
      };

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(transactionData)
        .expect(409);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('HIGH_RISK_TRANSACTION');
    });

    it('should calculate transaction fees', async () => {
      // Reset user risk score
      await global.testDb.query(
        'UPDATE users SET risk_score = 0 WHERE id = $1',
        [testUser.id]
      );

      const transactionData = {
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        amount: '2000.00',
        description: 'Fee test transaction'
      };

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(transactionData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.transaction.fee).toBeDefined();
      expect(parseFloat(response.body.data.transaction.fee)).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Transaction Security Tests', () => {
    it('should prevent access to another user\'s transactions', async () => {
      // Create another user
      const otherUser = await global.testUtils.createTestUser({
        email: 'other-user@test.com'
      });
      const otherToken = global.testUtils.generateTestJWT(otherUser.id);

      const response = await request(app)
        .get(`/api/transactions/${reversibleTransaction.id}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .set('X-Request-ID', 'test-123')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('TRANSACTION_NOT_FOUND');
    });

    it('should validate account ownership', async () => {
      // Create another user's account
      const otherUser = await global.testUtils.createTestUser({
        email: 'account-owner@test.com'
      });

      const otherAccountResult = await global.testDb.query(
        `INSERT INTO accounts (user_id, account_type_id, account_number, routing_number, nickname, balance, available_balance, status, is_primary)
         VALUES ($1, $2, 'BS55556666', '123456789', 'Other Account', '1000.00', '1000.00', 'active', true)
         RETURNING id`,
        [otherUser.id, accountTypeId]
      );

      const transactionData = {
        fromAccountId: otherAccountResult.rows[0].id, // Not owned by testUser
        toAccountId: toAccount.id,
        amount: '100.00',
        description: 'Security test'
      };

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(transactionData)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('SOURCE_ACCOUNT_NOT_FOUND');
    });
  });

  describe('Input Validation Tests', () => {
    it('should validate transaction amount format', async () => {
      const transactionData = {
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        amount: 'invalid-amount',
        description: 'Test transfer'
      };

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(transactionData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('VALIDATION_ERROR');
    });

    it('should validate description length', async () => {
      const transactionData = {
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        amount: '100.00',
        description: 'a'.repeat(201) // Too long
      };

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(transactionData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('VALIDATION_ERROR');
    });

    it('should validate currency format', async () => {
      const transactionData = {
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        amount: '100.00',
        description: 'Test transfer',
        currency: 'INVALID' // Invalid currency code
      };

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(transactionData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('VALIDATION_ERROR');
    });
  });

  describe('Database Transaction Tests', () => {
    it('should maintain data consistency on transaction failure', async () => {
      // Get initial balances
      const initialFromBalance = await global.testDb.query(
        'SELECT balance FROM accounts WHERE id = $1',
        [fromAccount.id]
      );

      const initialToBalance = await global.testDb.query(
        'SELECT balance FROM accounts WHERE id = $1',
        [toAccount.id]
      );

      // Attempt a transaction that will fail
      const transactionData = {
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        amount: '999999.00', // Will fail due to insufficient funds
        description: 'Failure test'
      };

      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Request-ID', 'test-123')
        .send(transactionData)
        .expect(409);

      // Verify balances haven't changed
      const finalFromBalance = await global.testDb.query(
        'SELECT balance FROM accounts WHERE id = $1',
        [fromAccount.id]
      );

      const finalToBalance = await global.testDb.query(
        'SELECT balance FROM accounts WHERE id = $1',
        [toAccount.id]
      );

      expect(finalFromBalance.rows[0].balance).toBe(initialFromBalance.rows[0].balance);
      expect(finalToBalance.rows[0].balance).toBe(initialToBalance.rows[0].balance);
    });
  });
});
