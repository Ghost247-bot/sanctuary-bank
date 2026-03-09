# Authentication System Implementation Guide

## Overview
This guide provides detailed implementation steps for setting up a comprehensive authentication system with JWT, OAuth 2.0, and Multi-Factor Authentication.

## 1. JWT Authentication Implementation

### 1.1 Token Service Setup
```javascript
// services/tokenService.js
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { query } = require('../config/database');

class TokenService {
  generateTokens(userId) {
    const accessToken = jwt.sign(
      { userId, type: 'access' },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    const refreshToken = jwt.sign(
      { userId, type: 'refresh' },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: '7d' }
    );

    return { accessToken, refreshToken };
  }

  async storeRefreshToken(userId, refreshToken) {
    const hashedToken = crypto
      .createHash('sha256')
      .update(refreshToken)
      .digest('hex');

    await query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '7 days')
       ON CONFLICT (user_id) DO UPDATE SET
       token_hash = $2, expires_at = NOW() + INTERVAL '7 days'`,
      [userId, hashedToken]
    );
  }

  async validateRefreshToken(userId, refreshToken) {
    const hashedToken = crypto
      .createHash('sha256')
      .update(refreshToken)
      .digest('hex');

    const result = await query(
      `SELECT id FROM refresh_tokens 
       WHERE user_id = $1 AND token_hash = $2 AND expires_at > NOW()`,
      [userId, hashedToken]
    );

    return result.rows.length > 0;
  }

  async revokeRefreshToken(userId) {
    await query(
      'DELETE FROM refresh_tokens WHERE user_id = $1',
      [userId]
    );
  }
}

module.exports = new TokenService();
```

### 1.2 Authentication Middleware
```javascript
// middleware/auth.js
const jwt = require('jsonwebtoken');
const { query } = require('../config/database');
const tokenService = require('../services/tokenService');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access token required'
      });
    }

    const token = authHeader.substring(7);
    
    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    if (decoded.type !== 'access') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token type'
      });
    }

    // Get user with role information
    const userResult = await query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.is_active,
              ur.name as role_name, ur.permissions as role_permissions
       FROM users u
       LEFT JOIN user_roles ur ON u.role_id = ur.id
       WHERE u.id = $1 AND u.is_active = true`,
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'User not found or inactive'
      });
    }

    const user = userResult.rows[0];
    
    // Parse permissions if they exist
    if (user.role_permissions) {
      user.permissions = JSON.parse(user.role_permissions);
    }

    req.user = {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      role: user.role_name,
      permissions: user.permissions || []
    };

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired'
      });
    }

    console.error('Authentication error:', error);
    return res.status(500).json({
      success: false,
      message: 'Authentication error'
    });
  }
};

const authorize = (permissions = []) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    const userPermissions = req.user.permissions || [];
    
    if (permissions.length === 0) {
      return next(); // No specific permissions required
    }

    const hasPermission = permissions.every(permission => 
      userPermissions.includes(permission)
    );

    if (!hasPermission) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions'
      });
    }

    next();
  };
};

module.exports = { authenticate, authorize };
```

### 1.3 Enhanced Auth Routes
```javascript
// routes/auth.js (enhanced version)
const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { query } = require('../config/database');
const { validate, schemas } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');
const tokenService = require('../services/tokenService');
const emailService = require('../services/emailService');
const { body, validationResult } = require('express-validator');

const router = express.Router();

// Enhanced login with device tracking
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  body('deviceInfo').optional().isObject(),
  body('rememberMe').optional().isBoolean()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }

  const { email, password, deviceInfo, rememberMe } = req.body;

  try {
    // Get user with role and failed attempts
    const userResult = await query(
      `SELECT u.*, ur.name as role_name, ur.permissions as role_permissions
       FROM users u
       LEFT JOIN user_roles ur ON u.role_id = ur.id
       WHERE u.email = $1`,
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const user = userResult.rows[0];

    // Check if account is locked
    if (user.failed_login_attempts >= 5 && user.locked_until > new Date()) {
      return res.status(423).json({
        success: false,
        message: 'Account temporarily locked due to too many failed attempts'
      });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    
    if (!isValidPassword) {
      // Increment failed attempts
      await query(
        `UPDATE users 
         SET failed_login_attempts = failed_login_attempts + 1,
             locked_until = CASE 
               WHEN failed_login_attempts + 1 >= 5 THEN NOW() + INTERVAL '30 minutes'
               ELSE locked_until
             END
         WHERE id = $1`,
        [user.id]
      );

      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Reset failed attempts on successful login
    await query(
      `UPDATE users 
       SET failed_login_attempts = 0, 
           locked_until = NULL,
           last_login = NOW()
       WHERE id = $1`,
      [user.id]
    );

    // Generate tokens
    const { accessToken, refreshToken } = tokenService.generateTokens(user.id);
    await tokenService.storeRefreshToken(user.id, refreshToken);

    // Create session
    const sessionId = crypto.randomUUID();
    await query(
      `INSERT INTO user_sessions (user_id, token_hash, device_info, ip_address, user_agent, expires_at)
       VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '7 days')`,
      [
        user.id,
        crypto.createHash('sha256').update(accessToken).digest('hex'),
        JSON.stringify(deviceInfo || {}),
        req.ip,
        req.headers['user-agent']
      ]
    );

    // Parse permissions
    const permissions = user.role_permissions ? 
      JSON.parse(user.role_permissions) : [];

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          role: user.role_name,
          permissions
        },
        tokens: {
          accessToken,
          refreshToken,
          expiresIn: rememberMe ? '7d' : '15m'
        }
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed'
    });
  }
});

// Refresh token endpoint
router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(401).json({
      success: false,
      message: 'Refresh token required'
    });
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    
    if (decoded.type !== 'refresh') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token type'
      });
    }

    // Validate refresh token in database
    const isValid = await tokenService.validateRefreshToken(decoded.userId, refreshToken);
    
    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token'
      });
    }

    // Generate new tokens
    const { accessToken, refreshToken: newRefreshToken } = 
      tokenService.generateTokens(decoded.userId);
    
    await tokenService.storeRefreshToken(decoded.userId, newRefreshToken);

    res.json({
      success: true,
      data: {
        accessToken,
        refreshToken: newRefreshToken
      }
    });

  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(401).json({
      success: false,
      message: 'Token refresh failed'
    });
  }
});

// Logout endpoint
router.post('/logout', authenticate, async (req, res) => {
  try {
    // Revoke refresh token
    await tokenService.revokeRefreshToken(req.user.id);
    
    // Remove current session
    await query(
      'DELETE FROM user_sessions WHERE user_id = $1',
      [req.user.id]
    );

    res.json({
      success: true,
      message: 'Logout successful'
    });

  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Logout failed'
    });
  }
});

module.exports = router;
```

## 2. Multi-Factor Authentication Setup

### 2.1 MFA Service
```javascript
// services/mfaService.js
const speakeasy = require('speakeasy');
const qrcode = require('qrcode');
const { query } = require('../config/database');
const emailService = require('./emailService');
const smsService = require('./smsService');

class MFAService {
  async setupTOTP(userId) {
    const secret = speakeasy.generateSecret({
      name: `Banking Station (${userId})`,
      issuer: 'Banking Station',
      length: 32
    });

    // Store secret in database
    await query(
      `INSERT INTO mfa_secrets (user_id, secret_type, secret_value, is_verified)
       VALUES ($1, 'totp', $2, false)
       ON CONFLICT (user_id, secret_type) DO UPDATE SET
       secret_value = $2, is_verified = false`,
      [userId, secret.base32]
    );

    // Generate QR code
    const qrCodeUrl = await qrcode.toDataURL(secret.otpauth_url);

    return {
      secret: secret.base32,
      qrCode: qrCodeUrl,
      backupCodes: await this.generateBackupCodes(userId)
    };
  }

  async verifyTOTP(userId, token) {
    const result = await query(
      'SELECT secret_value FROM mfa_secrets WHERE user_id = $1 AND secret_type = "totp"',
      [userId]
    );

    if (result.rows.length === 0) {
      return false;
    }

    const secret = result.rows[0].secret_value;
    
    return speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 2 // Allow 2 steps (30 seconds each) of clock drift
    });
  }

  async sendEmailOTP(userId) {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    
    // Store OTP with expiration
    await query(
      `INSERT INTO mfa_otps (user_id, otp_type, otp_value, expires_at)
       VALUES ($1, 'email', $2, NOW() + INTERVAL '10 minutes')
       ON CONFLICT (user_id, otp_type) DO UPDATE SET
       otp_value = $2, expires_at = NOW() + INTERVAL '10 minutes'`,
      [userId, otp]
    );

    // Get user email
    const userResult = await query(
      'SELECT email FROM users WHERE id = $1',
      [userId]
    );

    if (userResult.rows.length > 0) {
      await emailService.sendEmail(
        userResult.rows[0].email,
        'Your Banking Station Verification Code',
        `Your verification code is: ${otp}. This code will expire in 10 minutes.`
      );
    }

    return true;
  }

  async verifyEmailOTP(userId, otp) {
    const result = await query(
      `SELECT id FROM mfa_otps 
       WHERE user_id = $1 AND otp_type = 'email' 
       AND otp_value = $2 AND expires_at > NOW()`,
      [userId, otp]
    );

    if (result.rows.length > 0) {
      // Delete used OTP
      await query(
        'DELETE FROM mfa_otps WHERE id = $1',
        [result.rows[0].id]
      );
      return true;
    }

    return false;
  }

  async generateBackupCodes(userId) {
    const codes = [];
    
    for (let i = 0; i < 10; i++) {
      const code = Math.floor(10000000 + Math.random() * 90000000).toString();
      codes.push(code);
      
      await query(
        `INSERT INTO mfa_backup_codes (user_id, code_hash, is_used)
         VALUES ($1, $2, false)`,
        [userId, crypto.createHash('sha256').update(code).digest('hex')]
      );
    }

    return codes;
  }

  async verifyBackupCode(userId, code) {
    const codeHash = crypto.createHash('sha256').update(code).digest('hex');
    
    const result = await query(
      `SELECT id FROM mfa_backup_codes 
       WHERE user_id = $1 AND code_hash = $2 AND is_used = false`,
      [userId, codeHash]
    );

    if (result.rows.length > 0) {
      // Mark code as used
      await query(
        'UPDATE mfa_backup_codes SET is_used = true WHERE id = $1',
        [result.rows[0].id]
      );
      return true;
    }

    return false;
  }
}

module.exports = new MFAService();
```

## 3. OAuth 2.0 Integration

### 3.1 OAuth Service
```javascript
// services/oauthService.js
const axios = require('axios');
const { query } = require('../config/database');
const tokenService = require('./tokenService');

class OAuthService {
  async getGoogleAuthURL() {
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      redirect_uri: process.env.GOOGLE_REDIRECT_URI,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'consent'
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
  }

  async handleGoogleCallback(code) {
    try {
      // Exchange code for tokens
      const tokenResponse = await axios.post('https://oauth2.googleapis.com/token', {
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        code,
        redirect_uri: process.env.GOOGLE_REDIRECT_URI,
        grant_type: 'authorization_code'
      });

      const { access_token, id_token } = tokenResponse.data;

      // Get user info
      const userResponse = await axios.get('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${access_token}` }
      });

      const { email, name, picture } = userResponse.data;

      // Find or create user
      let userResult = await query(
        'SELECT * FROM users WHERE email = $1',
        [email]
      );

      let user;
      if (userResult.rows.length === 0) {
        // Create new user
        const names = name.split(' ');
        user = await this.createOAuthUser({
          email,
          firstName: names[0] || '',
          lastName: names[names.length - 1] || '',
          avatar: picture,
          provider: 'google'
        });
      } else {
        user = userResult.rows[0];
      }

      // Generate tokens
      const tokens = tokenService.generateTokens(user.id);
      await tokenService.storeRefreshToken(user.id, tokens.refreshToken);

      return { user, tokens };

    } catch (error) {
      console.error('Google OAuth error:', error);
      throw new Error('OAuth authentication failed');
    }
  }

  async createOAuthUser(userData) {
    const { email, firstName, lastName, avatar, provider } = userData;
    
    const result = await query(
      `INSERT INTO users (email, first_name, last_name, avatar, oauth_provider, is_verified, created_at)
       VALUES ($1, $2, $3, $4, $5, true, NOW())
       RETURNING *`,
      [email, firstName, lastName, avatar, provider]
    );

    return result.rows[0];
  }
}

module.exports = new OAuthService();
```

## 4. Database Schema Updates

### 4.1 Authentication Tables
```sql
-- Refresh tokens table
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- MFA secrets table
CREATE TABLE IF NOT EXISTS mfa_secrets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    secret_type VARCHAR(20) NOT NULL, -- totp, sms, email
    secret_value TEXT NOT NULL,
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, secret_type)
);

-- MFA OTPs table
CREATE TABLE IF NOT EXISTS mfa_otps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    otp_type VARCHAR(20) NOT NULL, -- email, sms
    otp_value VARCHAR(10) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- MFA backup codes table
CREATE TABLE IF NOT EXISTS mfa_backup_codes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code_hash VARCHAR(64) NOT NULL,
    is_used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add OAuth fields to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS oauth_provider VARCHAR(50);
ALTER TABLE users ADD COLUMN IF NOT EXISTS oauth_provider_id VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token_hash ON refresh_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_mfa_secrets_user_id ON mfa_secrets(user_id);
CREATE INDEX IF NOT EXISTS idx_mfa_otps_user_id ON mfa_otps(user_id);
CREATE INDEX IF NOT EXISTS idx_mfa_backup_codes_user_id ON mfa_backup_codes(user_id);
```

## 5. Environment Configuration

### 5.1 Environment Variables
```env
# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_REFRESH_SECRET=your-refresh-token-secret-key
JWT_EXPIRE=15m
JWT_REFRESH_EXPIRE=7d

# OAuth Configuration
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback

# MFA Configuration
MFA_ISSUER=Banking Station
OTP_EXPIRE_MINUTES=10
BACKUP_CODES_COUNT=10

# Email Configuration (for OTP)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password

# SMS Configuration (for SMS OTP)
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_PHONE_NUMBER=your-twilio-phone-number
```

## 6. Testing Implementation

### 6.1 Authentication Tests
```javascript
// tests/auth.test.js
const request = require('supertest');
const app = require('../server');

describe('Authentication', () => {
  describe('POST /api/auth/login', () => {
    it('should login with valid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'password123'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.tokens.accessToken).toBeDefined();
    });

    it('should reject invalid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'wrongpassword'
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('should refresh access token', async () => {
      // First login to get refresh token
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'password123'
        });

      const { refreshToken } = loginResponse.body.data.tokens;

      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken });

      expect(response.status).toBe(200);
      expect(response.body.data.accessToken).toBeDefined();
    });
  });
});
```

This comprehensive authentication setup provides enterprise-grade security with JWT, OAuth 2.0, and MFA support while maintaining scalability and performance.
