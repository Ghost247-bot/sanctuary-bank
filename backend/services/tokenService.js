const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { query } = require('../config/database');

class TokenService {
  /**
   * Generate access and refresh tokens
   * @param {string} userId - User ID
   * @param {object} additionalClaims - Additional claims to include in token
   * @returns {object} - Contains accessToken and refreshToken
   */
  generateTokens(userId, additionalClaims = {}) {
    const now = Math.floor(Date.now() / 1000);
    
    // Access token payload
    const accessPayload = {
      userId,
      type: 'access',
      iat: now,
      ...additionalClaims
    };

    // Refresh token payload
    const refreshPayload = {
      userId,
      type: 'refresh',
      iat: now,
      jti: crypto.randomUUID(), // Unique identifier for token
      ...additionalClaims
    };

    const accessToken = jwt.sign(
      accessPayload,
      process.env.JWT_SECRET,
      { 
        expiresIn: process.env.JWT_EXPIRE || '15m',
        algorithm: 'HS256',
        issuer: 'Santuary-api',
        audience: 'Santuary-client'
      }
    );

    const refreshToken = jwt.sign(
      refreshPayload,
      process.env.JWT_REFRESH_SECRET,
      { 
        expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d',
        algorithm: 'HS256',
        issuer: 'Santuary-api',
        audience: 'Santuary-client'
      }
    );

    return { accessToken, refreshToken };
  }

  /**
   * Store refresh token in database
   * @param {string} userId - User ID
   * @param {string} refreshToken - Refresh token
   * @param {object} deviceInfo - Device information
   * @param {string} ipAddress - IP address
   * @param {string} userAgent - User agent string
   */
  async storeRefreshToken(userId, refreshToken, deviceInfo = {}, ipAddress = null, userAgent = null) {
    const hashedToken = crypto
      .createHash('sha256')
      .update(refreshToken)
      .digest('hex');

    const decoded = jwt.decode(refreshToken);
    
    await query(
      `INSERT INTO refresh_tokens (user_id, token_hash, token_jti, device_info, ip_address, user_agent, expires_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, to_timestamp($7), NOW())
       ON CONFLICT (user_id) DO UPDATE SET
       token_hash = $2, 
       token_jti = $3,
       device_info = $4,
       ip_address = $5,
       user_agent = $6,
       expires_at = to_timestamp($7),
       created_at = NOW()`,
      [
        userId, 
        hashedToken, 
        decoded.jti,
        JSON.stringify(deviceInfo),
        ipAddress,
        userAgent,
        decoded.exp
      ]
    );
  }

  /**
   * Validate refresh token
   * @param {string} userId - User ID
   * @param {string} refreshToken - Refresh token
   * @returns {boolean} - True if valid
   */
  async validateRefreshToken(userId, refreshToken) {
    try {
      const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
      
      if (decoded.userId !== userId || decoded.type !== 'refresh') {
        return false;
      }

      const hashedToken = crypto
        .createHash('sha256')
        .update(refreshToken)
        .digest('hex');

      const result = await query(
        `SELECT id FROM refresh_tokens 
         WHERE user_id = $1 AND token_hash = $2 AND token_jti = $3 AND expires_at > NOW()`,
        [userId, hashedToken, decoded.jti]
      );

      return result.rows.length > 0;
    } catch (error) {
      console.error('Refresh token validation error:', error);
      return false;
    }
  }

  /**
   * Revoke refresh token
   * @param {string} userId - User ID
   * @param {string} refreshToken - Optional specific token to revoke
   */
  async revokeRefreshToken(userId, refreshToken = null) {
    if (refreshToken) {
      // Revoke specific token
      const hashedToken = crypto
        .createHash('sha256')
        .update(refreshToken)
        .digest('hex');

      await query(
        'DELETE FROM refresh_tokens WHERE user_id = $1 AND token_hash = $2',
        [userId, hashedToken]
      );
    } else {
      // Revoke all tokens for user
      await query(
        'DELETE FROM refresh_tokens WHERE user_id = $1',
        [userId]
      );
    }
  }

  /**
   * Revoke all refresh tokens for a user
   * @param {string} userId - User ID
   */
  async revokeAllUserTokens(userId) {
    await query(
      'DELETE FROM refresh_tokens WHERE user_id = $1',
      [userId]
    );
  }

  /**
   * Clean up expired refresh tokens
   */
  async cleanupExpiredTokens() {
    const result = await query(
      'DELETE FROM refresh_tokens WHERE expires_at < NOW() RETURNING id'
    );
    
    if (result.rows.length > 0) {
      console.log(`Cleaned up ${result.rows.length} expired refresh tokens`);
    }
    
    return result.rows.length;
  }

  /**
   * Verify access token
   * @param {string} token - Access token
   * @returns {object} - Decoded token payload
   */
  verifyAccessToken(token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ['HS256'],
        issuer: 'Santuary-api',
        audience: 'Santuary-client'
      });

      if (decoded.type !== 'access') {
        throw new Error('Invalid token type');
      }

      return decoded;
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Token expired');
      } else if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid token');
      } else {
        throw new Error('Token verification failed');
      }
    }
  }

  /**
   * Get token information without verification
   * @param {string} token - Token
   * @returns {object} - Decoded token payload
   */
  decodeToken(token) {
    return jwt.decode(token);
  }

  /**
   * Check if token is expired
   * @param {string} token - Token
   * @returns {boolean} - True if expired
   */
  isTokenExpired(token) {
    try {
      const decoded = jwt.decode(token);
      if (!decoded || !decoded.exp) {
        return true;
      }
      return Date.now() >= decoded.exp * 1000;
    } catch (error) {
      return true;
    }
  }

  /**
   * Generate password reset token
   * @param {string} userId - User ID
   * @returns {string} - Password reset token
   */
  generatePasswordResetToken(userId) {
    const payload = {
      userId,
      type: 'password_reset',
      iat: Math.floor(Date.now() / 1000)
    };

    return jwt.sign(
      payload,
      process.env.JWT_SECRET,
      { 
        expiresIn: '1h',
        algorithm: 'HS256',
        issuer: 'Santuary-api',
        audience: 'Santuary-client'
      }
    );
  }

  /**
   * Verify password reset token
   * @param {string} token - Password reset token
   * @returns {object} - Decoded token payload
   */
  verifyPasswordResetToken(token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ['HS256'],
        issuer: 'Santuary-api',
        audience: 'Santuary-client'
      });

      if (decoded.type !== 'password_reset') {
        throw new Error('Invalid token type');
      }

      return decoded;
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Password reset token expired');
      } else if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid password reset token');
      } else {
        throw new Error('Password reset token verification failed');
      }
    }
  }

  /**
   * Generate email verification token
   * @param {string} userId - User ID
   * @param {string} email - Email address
   * @returns {string} - Email verification token
   */
  generateEmailVerificationToken(userId, email) {
    const payload = {
      userId,
      email,
      type: 'email_verification',
      iat: Math.floor(Date.now() / 1000)
    };

    return jwt.sign(
      payload,
      process.env.JWT_SECRET,
      { 
        expiresIn: '24h',
        algorithm: 'HS256',
        issuer: 'Santuary-api',
        audience: 'Santuary-client'
      }
    );
  }

  /**
   * Verify email verification token
   * @param {string} token - Email verification token
   * @returns {object} - Decoded token payload
   */
  verifyEmailVerificationToken(token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ['HS256'],
        issuer: 'Santuary-api',
        audience: 'Santuary-client'
      });

      if (decoded.type !== 'email_verification') {
        throw new Error('Invalid token type');
      }

      return decoded;
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Email verification token expired');
      } else if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid email verification token');
      } else {
        throw new Error('Email verification token verification failed');
      }
    }
  }

  /**
   * Get active refresh tokens for user
   * @param {string} userId - User ID
   * @returns {array} - Array of active refresh tokens
   */
  async getUserRefreshTokens(userId) {
    const result = await query(
      `SELECT id, device_info, ip_address, user_agent, created_at, expires_at
       FROM refresh_tokens 
       WHERE user_id = $1 AND expires_at > NOW()
       ORDER BY created_at DESC`,
      [userId]
    );

    return result.rows.map(row => ({
      ...row,
      deviceInfo: row.device_info ? JSON.parse(row.device_info) : null
    }));
  }

  /**
   * Revoke refresh token by JTI
   * @param {string} tokenJti - Token JTI
   */
  async revokeTokenByJti(tokenJti) {
    await query(
      'DELETE FROM refresh_tokens WHERE token_jti = $1',
      [tokenJti]
    );
  }
}

module.exports = new TokenService();
