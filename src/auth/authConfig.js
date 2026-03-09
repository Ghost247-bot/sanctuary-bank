// ── AUTHENTICATION CONFIGURATION ─────────────────────────────────────────────
export const AUTH_CONFIG = {
  // JWT Configuration
  JWT_SECRET: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production',
  JWT_EXPIRES_IN: '24h',
  REFRESH_TOKEN_SECRET: process.env.REFRESH_TOKEN_SECRET || 'your-refresh-token-secret',
  REFRESH_TOKEN_EXPIRES_IN: '7d',
  
  // Password Configuration
  BCRYPT_ROUNDS: 12,
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_REQUIRE_UPPERCASE: true,
  PASSWORD_REQUIRE_LOWERCASE: true,
  PASSWORD_REQUIRE_NUMBERS: true,
  PASSWORD_REQUIRE_SYMBOLS: true,
  
  // Session Configuration
  SESSION_TIMEOUT: 5 * 60 * 1000, // 5 minutes inactivity timeout
  MAX_LOGIN_ATTEMPTS: 5,
  LOCKOUT_DURATION: 15 * 60 * 1000, // 15 minutes
  
  // Rate Limiting
  RATE_LIMIT_WINDOW: 15 * 60 * 1000, // 15 minutes
  RATE_LIMIT_MAX_REQUESTS: 100,
  
  // Security Headers
  CORS_ORIGINS: process.env.NODE_ENV === 'production' 
    ? ['https://Santuary.com'] 
    : ['http://localhost:3000', 'http://localhost:3001'],
};

// ── ROLE DEFINITIONS ────────────────────────────────────────────────────────
// Two-role system: admin and user only
export const ROLES = {
  ADMIN: 'admin',
  USER: 'user'
};

// ── PERMISSIONS ─────────────────────────────────────────────────────────────
export const PERMISSIONS = {
  // User Management
  USER_CREATE: 'user:create',
  USER_READ: 'user:read',
  USER_UPDATE: 'user:update',
  USER_DELETE: 'user:delete',
  USER_LIST: 'user:list',
  
  // Account Management
  ACCOUNT_CREATE: 'account:create',
  ACCOUNT_READ: 'account:read',
  ACCOUNT_UPDATE: 'account:update',
  ACCOUNT_DELETE: 'account:delete',
  ACCOUNT_LIST: 'account:list',
  ACCOUNT_SUSPEND: 'account:suspend',
  
  // Transaction Management
  TRANSACTION_CREATE: 'transaction:create',
  TRANSACTION_READ: 'transaction:read',
  TRANSACTION_UPDATE: 'transaction:update',
  TRANSACTION_DELETE: 'transaction:delete',
  TRANSACTION_LIST: 'transaction:list',
  TRANSACTION_APPROVE: 'transaction:approve',
  TRANSACTION_REVERSE: 'transaction:reverse',
  
  // Loan Management
  LOAN_CREATE: 'loan:create',
  LOAN_READ: 'loan:read',
  LOAN_UPDATE: 'loan:update',
  LOAN_DELETE: 'loan:delete',
  LOAN_LIST: 'loan:list',
  LOAN_APPROVE: 'loan:approve',
  LOAN_REJECT: 'loan:reject',
  
  // System Administration
  SYSTEM_CONFIG: 'system:config',
  SYSTEM_LOGS: 'system:logs',
  SYSTEM_BACKUP: 'system:backup',
  SYSTEM_MONITOR: 'system:monitor',
  
  // Reporting
  REPORT_GENERATE: 'report:generate',
  REPORT_VIEW: 'report:view',
  REPORT_EXPORT: 'report:export',
  
  // Customer Service
  SUPPORT_TICKET: 'support:ticket',
  SUPPORT_CHAT: 'support:chat',
  SUPPORT_ESCALATE: 'support:escalate',
  
  // Audit & Compliance
  AUDIT_VIEW: 'audit:view',
  AUDIT_EXPORT: 'audit:export',
  COMPLIANCE_REVIEW: 'compliance:review'
};

// ── ROLE PERMISSIONS MAPPING ─────────────────────────────────────────────────
export const ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: [
    // All permissions for admin
    ...Object.values(PERMISSIONS)
  ],
  
  [ROLES.USER]: [
    // Own Account Management
    PERMISSIONS.ACCOUNT_READ, PERMISSIONS.ACCOUNT_UPDATE,
    
    // Own Transaction Management
    PERMISSIONS.TRANSACTION_CREATE, PERMISSIONS.TRANSACTION_READ, 
    PERMISSIONS.TRANSACTION_LIST,
    
    // Own Loan Management
    PERMISSIONS.LOAN_READ, PERMISSIONS.LOAN_LIST,
    
    // Customer Service
    PERMISSIONS.SUPPORT_TICKET
  ]
};

// ── ROUTE PROTECTION CONFIGURATION ───────────────────────────────────────────
export const ROUTE_PERMISSIONS = {
  '/dashboard': [PERMISSIONS.ACCOUNT_READ],
  '/dashboard/admin': [PERMISSIONS.USER_LIST, PERMISSIONS.SYSTEM_MONITOR],
  '/dashboard/users': [PERMISSIONS.USER_LIST],
  '/dashboard/accounts': [PERMISSIONS.ACCOUNT_LIST],
  '/dashboard/transactions': [PERMISSIONS.TRANSACTION_LIST],
  '/dashboard/loans': [PERMISSIONS.LOAN_LIST],
  '/dashboard/reports': [PERMISSIONS.REPORT_VIEW],
  '/dashboard/system': [PERMISSIONS.SYSTEM_CONFIG],
  '/dashboard/audit': [PERMISSIONS.AUDIT_VIEW],
  '/api/users': [PERMISSIONS.USER_CREATE],
  '/api/users/:id': [PERMISSIONS.USER_READ],
  '/api/accounts': [PERMISSIONS.ACCOUNT_CREATE],
  '/api/transactions': [PERMISSIONS.TRANSACTION_CREATE],
  '/api/loans': [PERMISSIONS.LOAN_CREATE],
  '/api/reports': [PERMISSIONS.REPORT_GENERATE]
};

// ── PASSWORD VALIDATION ─────────────────────────────────────────────────────
export const validatePassword = (password) => {
  const errors = [];
  
  if (password.length < AUTH_CONFIG.PASSWORD_MIN_LENGTH) {
    errors.push(`Password must be at least ${AUTH_CONFIG.PASSWORD_MIN_LENGTH} characters long`);
  }
  
  if (AUTH_CONFIG.PASSWORD_REQUIRE_UPPERCASE && !/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (AUTH_CONFIG.PASSWORD_REQUIRE_LOWERCASE && !/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  if (AUTH_CONFIG.PASSWORD_REQUIRE_NUMBERS && !/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  if (AUTH_CONFIG.PASSWORD_REQUIRE_SYMBOLS && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

// ── TOKEN MANAGEMENT ───────────────────────────────────────────────────────
export const generateTokens = (user) => {
  // This would be implemented with actual JWT library
  return {
    accessToken: process.env.JWT_SECRET || 'placeholder-token',
    refreshToken: process.env.REFRESH_TOKEN_SECRET || 'placeholder-refresh-token',
    expiresIn: AUTH_CONFIG.JWT_EXPIRES_IN
  };
};

export const verifyToken = (token) => {
  // This would be implemented with actual JWT verification
  return {
    valid: true,
    payload: {
      userId: user?.id || 'user-id',
      email: user?.email || 'user@example.com',
      role: user?.role || ROLES.USER,
      permissions: ROLE_PERMISSIONS[user?.role || ROLES.USER]
    }
  };
};

export const refreshAccessToken = (refreshToken) => {
  // This would be implemented with actual refresh token logic
  return {
    accessToken: process.env.JWT_SECRET || 'new-token',
    expiresIn: AUTH_CONFIG.JWT_EXPIRES_IN
  };
};
