const TokenService = require('../../../services/tokenService');
const jwt = require('jsonwebtoken');
const { testDb } = require('../../setup');

describe('TokenService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generateTokens', () => {
    it('should generate valid access and refresh tokens', () => {
      const userId = 'user-123';
      const additionalClaims = { role: 'admin' };
      
      const tokens = TokenService.generateTokens(userId, additionalClaims);

      expect(tokens).toHaveProperty('accessToken');
      expect(tokens).toHaveProperty('refreshToken');

      // Verify access token
      const accessDecoded = jwt.verify(tokens.accessToken, process.env.JWT_SECRET);
      expect(accessDecoded.userId).toBe(userId);
      expect(accessDecoded.type).toBe('access');
      expect(accessDecoded.role).toBe('admin');
      expect(accessDecoded.iss).toBe('Santuary-api');
      expect(accessDecoded.aud).toBe('Santuary-client');

      // Verify refresh token
      const refreshDecoded = jwt.verify(tokens.refreshToken, process.env.JWT_REFRESH_SECRET);
      expect(refreshDecoded.userId).toBe(userId);
      expect(refreshDecoded.type).toBe('refresh');
      expect(refreshDecoded.role).toBe('admin');
      expect(refreshDecoded.jti).toBeDefined();
      expect(refreshDecoded.iss).toBe('Santuary-api');
      expect(refreshDecoded.aud).toBe('Santuary-client');
    });

    it('should generate tokens without additional claims', () => {
      const userId = 'user-456';
      const tokens = TokenService.generateTokens(userId);

      const accessDecoded = jwt.verify(tokens.accessToken, process.env.JWT_SECRET);
      expect(accessDecoded.userId).toBe(userId);
      expect(accessDecoded.type).toBe('access');
      expect(accessDecoded.iat).toBeDefined();
    });

    it('should throw error with invalid JWT secret', () => {
      const originalSecret = process.env.JWT_SECRET;
      process.env.JWT_SECRET = 'invalid-secret-that-will-cause-verification-to-fail';
      
      try {
        const tokens = TokenService.generateTokens('user-123');
        jwt.verify(tokens.accessToken, 'different-secret');
        fail('Should have thrown an error');
      } catch (error) {
        expect(error).toBeInstanceOf(jwt.JsonWebTokenError);
      } finally {
        process.env.JWT_SECRET = originalSecret;
      }
    });
  });

  describe('storeRefreshToken', () => {
    it('should store refresh token in database', async () => {
      const userId = 'user-123';
      const refreshToken = jwt.sign(
        { userId, type: 'refresh', jti: 'test-jti' },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: '7d' }
      );
      
      const deviceInfo = { platform: 'web', browser: 'chrome' };
      const ipAddress = '192.168.1.1';
      const userAgent = 'Mozilla/5.0...';

      await TokenService.storeRefreshToken(userId, refreshToken, deviceInfo, ipAddress, userAgent);

      const result = await testDb.query(
        'SELECT * FROM refresh_tokens WHERE user_id = $1',
        [userId]
      );

      expect(result.rows).toHaveLength(1);
      expect(result.rows[0].user_id).toBe(userId);
      expect(result.rows[0].token_jti).toBe('test-jti');
      expect(result.rows[0].device_info).toContain('chrome');
      expect(result.rows[0].ip_address).toBe(ipAddress);
      expect(result.rows[0].user_agent).toBe(userAgent);
    });

    it('should update existing refresh token for user', async () => {
      const userId = 'user-456';
      const deviceInfo = { platform: 'mobile' };

      // Store first token
      const firstToken = jwt.sign(
        { userId, type: 'refresh', jti: 'first-jti' },
        process.env.JWT_REFRESH_SECRET
      );
      await TokenService.storeRefreshToken(userId, firstToken, deviceInfo);

      // Store second token (should update)
      const secondToken = jwt.sign(
        { userId, type: 'refresh', jti: 'second-jti' },
        process.env.JWT_REFRESH_SECRET
      );
      await TokenService.storeRefreshToken(userId, secondToken, deviceInfo);

      const result = await testDb.query(
        'SELECT * FROM refresh_tokens WHERE user_id = $1',
        [userId]
      );

      expect(result.rows).toHaveLength(1);
      expect(result.rows[0].token_jti).toBe('second-jti');
    });
  });

  describe('validateRefreshToken', () => {
    beforeEach(async () => {
      // Create a test refresh token in database
      const userId = 'user-123';
      const refreshToken = jwt.sign(
        { userId, type: 'refresh', jti: 'test-jti' },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: '7d' }
      );
      
      await TokenService.storeRefreshToken(userId, refreshToken);
    });

    it('should validate valid refresh token', async () => {
      const userId = 'user-123';
      const refreshToken = jwt.sign(
        { userId, type: 'refresh', jti: 'test-jti' },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: '7d' }
      );

      const isValid = await TokenService.validateRefreshToken(userId, refreshToken);
      expect(isValid).toBe(true);
    });

    it('should reject invalid refresh token', async () => {
      const userId = 'user-123';
      const invalidToken = 'invalid-token';

      const isValid = await TokenService.validateRefreshToken(userId, invalidToken);
      expect(isValid).toBe(false);
    });

    it('should reject refresh token for different user', async () => {
      const userId = 'user-456';
      const refreshToken = jwt.sign(
        { userId: 'user-123', type: 'refresh', jti: 'test-jti' },
        process.env.JWT_REFRESH_SECRET
      );

      const isValid = await TokenService.validateRefreshToken(userId, refreshToken);
      expect(isValid).toBe(false);
    });

    it('should reject expired refresh token', async () => {
      const userId = 'user-123';
      const expiredToken = jwt.sign(
        { userId, type: 'refresh', jti: 'expired-jti' },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: '-1h' } // Expired
      );

      const isValid = await TokenService.validateRefreshToken(userId, expiredToken);
      expect(isValid).toBe(false);
    });

    it('should reject access token type', async () => {
      const userId = 'user-123';
      const accessToken = jwt.sign(
        { userId, type: 'access' },
        process.env.JWT_SECRET
      );

      const isValid = await TokenService.validateRefreshToken(userId, accessToken);
      expect(isValid).toBe(false);
    });
  });

  describe('revokeRefreshToken', () => {
    beforeEach(async () => {
      // Create a test refresh token
      const userId = 'user-123';
      const refreshToken = jwt.sign(
        { userId, type: 'refresh', jti: 'test-jti' },
        process.env.JWT_REFRESH_SECRET
      );
      
      await TokenService.storeRefreshToken(userId, refreshToken);
    });

    it('should revoke specific refresh token', async () => {
      const userId = 'user-123';
      const refreshToken = jwt.sign(
        { userId, type: 'refresh', jti: 'test-jti' },
        process.env.JWT_REFRESH_SECRET
      );

      await TokenService.revokeRefreshToken(userId, refreshToken);

      const result = await testDb.query(
        'SELECT * FROM refresh_tokens WHERE user_id = $1',
        [userId]
      );

      expect(result.rows).toHaveLength(0);
    });

    it('should revoke all tokens for user when no specific token provided', async () => {
      const userId = 'user-123';

      // Create multiple tokens
      const token1 = jwt.sign({ userId, type: 'refresh', jti: 'jti-1' }, process.env.JWT_REFRESH_SECRET);
      const token2 = jwt.sign({ userId, type: 'refresh', jti: 'jti-2' }, process.env.JWT_REFRESH_SECRET);
      
      await TokenService.storeRefreshToken(userId, token1);
      await TokenService.storeRefreshToken(userId, token2);

      // Revoke all tokens
      await TokenService.revokeRefreshToken(userId);

      const result = await testDb.query(
        'SELECT * FROM refresh_tokens WHERE user_id = $1',
        [userId]
      );

      expect(result.rows).toHaveLength(0);
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify valid access token', () => {
      const userId = 'user-123';
      const token = jwt.sign(
        { userId, type: 'access' },
        process.env.JWT_SECRET,
        { issuer: 'Santuary-api', audience: 'Santuary-client' }
      );

      const decoded = TokenService.verifyAccessToken(token);
      expect(decoded.userId).toBe(userId);
      expect(decoded.type).toBe('access');
    });

    it('should throw error for expired token', () => {
      const expiredToken = jwt.sign(
        { userId: 'user-123', type: 'access' },
        process.env.JWT_SECRET,
        { expiresIn: '-1h' }
      );

      expect(() => {
        TokenService.verifyAccessToken(expiredToken);
      }).toThrow('Token expired');
    });

    it('should throw error for invalid token', () => {
      const invalidToken = 'invalid.token.here';

      expect(() => {
        TokenService.verifyAccessToken(invalidToken);
      }).toThrow('Invalid token');
    });

    it('should throw error for wrong token type', () => {
      const refreshToken = jwt.sign(
        { userId: 'user-123', type: 'refresh' },
        process.env.JWT_SECRET
      );

      expect(() => {
        TokenService.verifyAccessToken(refreshToken);
      }).toThrow('Invalid token type');
    });

    it('should throw error for wrong issuer', () => {
      const token = jwt.sign(
        { userId: 'user-123', type: 'access' },
        process.env.JWT_SECRET,
        { issuer: 'wrong-issuer' }
      );

      expect(() => {
        TokenService.verifyAccessToken(token);
      }).toThrow('Invalid token');
    });
  });

  describe('generatePasswordResetToken', () => {
    it('should generate valid password reset token', () => {
      const userId = 'user-123';
      const token = TokenService.generatePasswordResetToken(userId);

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      expect(decoded.userId).toBe(userId);
      expect(decoded.type).toBe('password_reset');
    });

    it('should generate token with 1 hour expiration', () => {
      const userId = 'user-123';
      const token = TokenService.generatePasswordResetToken(userId);

      const decoded = jwt.decode(token);
      const expirationTime = decoded.exp;
      const issuedAt = decoded.iat;
      
      expect(expirationTime - issuedAt).toBe(3600); // 1 hour in seconds
    });
  });

  describe('verifyPasswordResetToken', () => {
    it('should verify valid password reset token', () => {
      const userId = 'user-123';
      const token = TokenService.generatePasswordResetToken(userId);

      const decoded = TokenService.verifyPasswordResetToken(token);
      expect(decoded.userId).toBe(userId);
      expect(decoded.type).toBe('password_reset');
    });

    it('should throw error for expired password reset token', () => {
      const expiredToken = jwt.sign(
        { userId: 'user-123', type: 'password_reset' },
        process.env.JWT_SECRET,
        { expiresIn: '-1h' }
      );

      expect(() => {
        TokenService.verifyPasswordResetToken(expiredToken);
      }).toThrow('Password reset token expired');
    });

    it('should throw error for wrong token type', () => {
      const accessToken = jwt.sign(
        { userId: 'user-123', type: 'access' },
        process.env.JWT_SECRET
      );

      expect(() => {
        TokenService.verifyPasswordResetToken(accessToken);
      }).toThrow('Invalid token type');
    });
  });

  describe('getUserRefreshTokens', () => {
    beforeEach(async () => {
      // Create test refresh tokens
      const userId = 'user-123';
      const token1 = jwt.sign({ userId, type: 'refresh', jti: 'jti-1' }, process.env.JWT_REFRESH_SECRET);
      const token2 = jwt.sign({ userId, type: 'refresh', jti: 'jti-2' }, process.env.JWT_REFRESH_SECRET);
      
      await TokenService.storeRefreshToken(userId, token1, { platform: 'web' });
      await TokenService.storeRefreshToken(userId, token2, { platform: 'mobile' });
    });

    it('should get all active refresh tokens for user', async () => {
      const userId = 'user-123';
      const tokens = await TokenService.getUserRefreshTokens(userId);

      expect(tokens).toHaveLength(2);
      expect(tokens[0].device_info).toContain('web');
      expect(tokens[1].device_info).toContain('mobile');
    });

    it('should return empty array for user with no tokens', async () => {
      const userId = 'user-456';
      const tokens = await TokenService.getUserRefreshTokens(userId);

      expect(tokens).toHaveLength(0);
    });
  });

  describe('cleanupExpiredTokens', () => {
    it('should clean up expired tokens', async () => {
      // Create an expired token
      const userId = 'user-123';
      const expiredToken = jwt.sign(
        { userId, type: 'refresh', jti: 'expired-jti' },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: '-1h' }
      );

      // Manually insert expired token
      const hashedToken = require('crypto')
        .createHash('sha256')
        .update(expiredToken)
        .digest('hex');

      await testDb.query(
        `INSERT INTO refresh_tokens (user_id, token_hash, token_jti, expires_at, created_at)
         VALUES ($1, $2, $3, NOW() - INTERVAL '1 hour', NOW())`,
        [userId, hashedToken, 'expired-jti']
      );

      const cleanedCount = await TokenService.cleanupExpiredTokens();
      expect(cleanedCount).toBe(1);
    });
  });

  describe('edge cases', () => {
    it('should handle database errors gracefully', async () => {
      // Mock database query to throw error
      const originalQuery = testDb.query;
      testDb.query = jest.fn().mockRejectedValue(new Error('Database error'));

      await expect(
        TokenService.validateRefreshToken('user-123', 'invalid-token')
      ).rejects.toThrow('Database error');

      // Restore original query
      testDb.query = originalQuery;
    });

    it('should handle malformed JWT tokens', () => {
      const malformedTokens = [
        '',
        'invalid',
        'invalid.token',
        'invalid.token.here.extra',
        null,
        undefined
      ];

      malformedTokens.forEach(token => {
        expect(() => {
          TokenService.verifyAccessToken(token);
        }).toThrow();
      });
    });
  });
});
