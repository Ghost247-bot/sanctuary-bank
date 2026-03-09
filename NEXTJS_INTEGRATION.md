# Role-Based Authentication System - Next.js Integration Guide

## Overview
This comprehensive role-based authentication and authorization system provides secure user management, token-based authentication, and granular access control for Next.js applications.

## 🚀 Quick Setup

### 1. Install Dependencies
```bash
npm install jsonwebtoken bcryptjs uuid
npm install @types/jsonwebtoken @types/bcryptjs @types/uuid
npm install next-auth # Optional: for additional auth features
```

### 2. Environment Variables
Create `.env.local`:
```env
# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-in-production
REFRESH_TOKEN_SECRET=your-refresh-token-secret

# Database
DATABASE_URL=postgresql://username:password@localhost:5432/banking_db

# API Configuration
NEXT_PUBLIC_API_URL=http://localhost:3001/api
NODE_ENV=development

# Email (for verification)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

### 3. Database Setup
```bash
# Run the database schema
psql -d banking_db -f backend/database/auth-schema.sql
```

## 📁 File Structure
```
src/
├── auth/
│   ├── authConfig.js          # Configuration and permissions
│   ├── authService.js         # Authentication service
│   └── middleware.js          # Route protection middleware
├── hooks/
│   └── useAuth.js             # React auth hook
├── components/Auth/
│   └── ProtectedRoute.js      # Route protection components
└── pages/
    ├── api/
    │   ├── auth/
    │   │   ├── login.js       # Login API route
    │   │   ├── register.js    # Registration API route
    │   │   ├── logout.js      # Logout API route
    │   │   ├── refresh.js     # Token refresh API route
    │   │   └── me.js          # Current user API route
    │   └── users/
    │       ├── index.js       # User management API
    │       └── [id].js        # Individual user operations
    ├── login.js               # Login page
    ├── register.js            # Registration page
    ├── dashboard.js           # Protected dashboard
    ├── admin/
    │   └── index.js           # Admin dashboard
    └── unauthorized.js       # Unauthorized access page
```

## 🔧 API Routes Implementation

### pages/api/auth/login.js
```javascript
import { authService } from '../../../src/auth/authService.js';
import { withSecurity } from '../../../src/auth/middleware.js';

export default withSecurity(async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ 
        error: 'Email and password are required' 
      });
    }

    const result = await authService.login({ email, password });
    
    res.status(200).json(result);
  } catch (error) {
    res.status(401).json({ 
      error: 'Login failed', 
      message: error.message 
    });
  }
}, { rateLimit: true });
```

### pages/api/auth/register.js
```javascript
import { authService } from '../../../src/auth/authService.js';
import { withSecurity } from '../../../src/auth/middleware.js';

export default withSecurity(async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const userData = req.body;
    
    // Validate required fields
    const requiredFields = ['email', 'password', 'firstName', 'lastName'];
    const missingFields = requiredFields.filter(field => !userData[field]);
    
    if (missingFields.length > 0) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        fields: missingFields 
      });
    }

    const result = await authService.register(userData);
    
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ 
      error: 'Registration failed', 
      message: error.message 
    });
  }
}, { rateLimit: true });
```

### pages/api/users/index.js
```javascript
import { withSecurity } from '../../../src/auth/middleware.js';
import { PERMISSIONS } from '../../../src/auth/authConfig.js';

export default withSecurity(async (req, res) => {
  switch (req.method) {
    case 'GET':
      // List users - requires user:list permission
      try {
        // Implementation for listing users
        const users = await getUsersFromDatabase(req.user);
        res.status(200).json(users);
      } catch (error) {
        res.status(500).json({ error: 'Failed to fetch users' });
      }
      break;

    case 'POST':
      // Create user - requires user:create permission
      try {
        const userData = req.body;
        const newUser = await createUserInDatabase(userData, req.user);
        res.status(201).json(newUser);
      } catch (error) {
        res.status(400).json({ error: 'Failed to create user' });
      }
      break;

    default:
      res.status(405).json({ error: 'Method not allowed' });
  }
}, { 
  requireAuth: true, 
  permissions: [PERMISSIONS.USER_LIST, PERMISSIONS.USER_CREATE],
  requireAll: false 
});
```

## 🛡️ Middleware Implementation

### middleware.js (Next.js App Router)
```javascript
import { NextResponse } from 'next/server';
import { verifyToken } from './src/auth/authConfig.js';

export function middleware(request) {
  const { pathname } = request.nextUrl;

  // Public routes that don't require authentication
  const publicRoutes = ['/login', '/register', '/forgot-password', '/'];
  const isPublicRoute = publicRoutes.some(route => 
    pathname.startsWith(route)
  );

  if (isPublicRoute) {
    return NextResponse.next();
  }

  // Check for authentication token
  const token = request.cookies.get('access_token')?.value;

  if (!token) {
    // Redirect to login for protected routes
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  try {
    // Verify token
    const tokenData = verifyToken(token);
    
    if (!tokenData.valid) {
      throw new Error('Invalid token');
    }

    // Add user info to request headers
    const response = NextResponse.next();
    response.headers.set('x-user-id', tokenData.payload.userId);
    response.headers.set('x-user-role', tokenData.payload.role);
    
    return response;
  } catch (error) {
    // Clear invalid token and redirect to login
    const response = NextResponse.redirect(new URL('/login', request.url));
    response.cookies.delete('access_token');
    response.cookies.delete('refresh_token');
    return response;
  }
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};
```

## 🎨 Frontend Implementation

### pages/_app.js
```javascript
import { AuthProvider } from '../src/hooks/useAuth.js';
import '../styles/globals.css';

function MyApp({ Component, pageProps }) {
  return (
    <AuthProvider>
      <Component {...pageProps} />
    </AuthProvider>
  );
}

export default MyApp;
```

### pages/dashboard.js
```javascript
import { ProtectedRoute } from '../src/components/Auth/ProtectedRoute.js';
import { useAuth } from '../src/hooks/useAuth.js';
import { PERMISSIONS } from '../src/auth/authConfig.js';

export default function Dashboard() {
  const { user, hasPermission } = useAuth();

  return (
    <ProtectedRoute>
      <div>
        <h1>Welcome, {user?.firstName}!</h1>
        
        {/* Admin-only section */}
        <PermissionGate 
          permissions={[PERMISSIONS.USER_LIST]} 
          fallback={<p>You don't have admin access</p>}
        >
          <section>
            <h2>User Management</h2>
            {/* Admin content */}
          </section>
        </PermissionGate>

        {/* Manager+ section */}
        <PermissionGate 
          roles={['manager', 'admin', 'super_admin']}
        >
          <section>
            <h2>Reports</h2>
            {/* Manager content */}
          </section>
        </PermissionGate>
      </div>
    </ProtectedRoute>
  );
}
```

### pages/admin/index.js
```javascript
import { AdminRoute } from '../src/components/Auth/ProtectedRoute.js';
import { useAuth } from '../src/hooks/useAuth.js';

export default function AdminDashboard() {
  const { user } = useAuth();

  return (
    <AdminRoute>
      <div>
        <h1>Admin Dashboard</h1>
        <p>Welcome, Administrator {user?.firstName}</p>
        {/* Admin-specific content */}
      </div>
    </AdminRoute>
  );
}
```

## 🔐 Security Features

### 1. Password Security
- bcrypt hashing with configurable rounds
- Password complexity requirements
- Password change tracking
- Password reset tokens with expiration

### 2. Token Management
- JWT access tokens (short-lived)
- Refresh tokens (long-lived)
- Token rotation on refresh
- Secure token storage (httpOnly cookies)

### 3. Session Management
- Session timeout handling
- Concurrent session limits
- Device tracking
- Session invalidation on logout

### 4. Rate Limiting
- Login attempt rate limiting
- API request rate limiting
- IP-based blocking
- Account lockout protection

### 5. Audit Logging
- All authentication events logged
- Permission changes tracked
- Data access monitoring
- Security event alerts

## 🎯 Role-Based Access Control

### Role Hierarchy
1. **Super Admin** - Full system access
2. **Admin** - Administrative functions
3. **Manager** - Team management
4. **Employee** - Customer service
5. **Customer** - Personal banking
6. **Viewer** - Read-only access

### Permission Categories
- **User Management** - Create, read, update, delete users
- **Account Management** - Bank account operations
- **Transaction Management** - Financial transactions
- **Loan Management** - Loan applications and processing
- **System Administration** - Configuration and monitoring
- **Reporting** - Generate and view reports
- **Customer Service** - Support and communication
- **Audit & Compliance** - Security and compliance

## 🚀 Deployment Considerations

### 1. Environment Setup
```bash
# Production environment variables
NODE_ENV=production
JWT_SECRET=your-production-jwt-secret
DATABASE_URL=your-production-database-url
```

### 2. Security Headers
The middleware automatically adds security headers:
- X-Content-Type-Options: nosniff
- X-Frame-Options: DENY
- X-XSS-Protection: 1; mode=block
- Strict-Transport-Security
- Referrer-Policy

### 3. Database Security
- Row-level security (RLS) enabled
- Encrypted sensitive data
- Regular database backups
- Access logging

### 4. Monitoring
- Failed login attempt alerts
- Token usage monitoring
- Permission escalation detection
- Anomaly detection

## 🧪 Testing

### Unit Tests
```javascript
// Example test for permission checking
import { useAuth } from '../src/hooks/useAuth.js';

test('admin should have user management permissions', () => {
  const { hasPermission } = renderHook(() => useAuth(), {
    wrapper: AuthProvider,
    initialProps: {
      user: { role: 'admin' }
    }
  });

  expect(hasPermission('user:list')).toBe(true);
  expect(hasPermission('user:create')).toBe(true);
});
```

### Integration Tests
```javascript
// Example API route test
import { createMocks } from 'node-mocks-http';
import handler from '../pages/api/auth/login.js';

test('login endpoint with valid credentials', async () => {
  const { req, res } = createMocks({
    method: 'POST',
    body: {
      email: 'admin@example.com',
      password: 'validPassword123!'
    }
  });

  await handler(req, res);

  expect(res._getStatusCode()).toBe(200);
  expect(JSON.parse(res._getData())).toHaveProperty('tokens');
});
```

## 📈 Performance Optimization

### 1. Caching
- Permission caching in memory
- Redis for session storage
- Database query optimization
- CDN for static assets

### 2. Database Optimization
- Indexed queries on user roles
- Optimized permission lookups
- Connection pooling
- Query result caching

### 3. Frontend Optimization
- Lazy loading protected routes
- Permission-based component rendering
- Optimized re-renders
- Bundle size optimization

## 🔧 Customization

### Adding New Roles
```javascript
// In authConfig.js
export const ROLES = {
  // ... existing roles
  AUDITOR: 'auditor',
  COMPLIANCE_OFFICER: 'compliance_officer'
};

export const ROLE_PERMISSIONS = {
  // ... existing role permissions
  [ROLES.AUDITOR]: [
    PERMISSIONS.AUDIT_VIEW,
    PERMISSIONS.AUDIT_EXPORT,
    PERMISSIONS.REPORT_VIEW
  ]
};
```

### Adding New Permissions
```javascript
// In authConfig.js
export const PERMISSIONS = {
  // ... existing permissions
  AUDIT_EXPORT_ADVANCED: 'audit:export_advanced',
  COMPLIANCE_REVIEW_ADVANCED: 'compliance:review_advanced'
};
```

## 🆘 Troubleshooting

### Common Issues
1. **Token not working** - Check JWT_SECRET configuration
2. **Permissions not loading** - Verify database schema
3. **Middleware not running** - Check Next.js version compatibility
4. **CORS errors** - Verify CORS configuration

### Debug Mode
```javascript
// Enable debug logging
DEBUG=auth:* npm run dev
```

This comprehensive authentication system provides enterprise-grade security with role-based access control, ensuring your Next.js banking application is secure, scalable, and maintainable.
