# Next.js Banking Platform Architecture

## 🏗️ Project Structure

```
Santuary-nextjs/
├── pages/                          # Next.js pages directory
│   ├── api/                        # API routes
│   │   ├── auth/
│   │   │   ├── login.js           # Login endpoint
│   │   │   ├── logout.js          # Logout endpoint
│   │   │   ├── register.js        # Registration endpoint
│   │   │   └── refresh.js         # Token refresh endpoint
│   │   ├── admin/
│   │   │   ├── disputes.js        # Admin dispute management
│   │   │   ├── documents.js       # Document management
│   │   │   ├── external-accounts.js
│   │   │   ├── interest-rates.js
│   │   │   ├── messages.js        # Message center
│   │   │   ├── offers.js          # Promotional offers
│   │   │   ├── product-pages.js   # Product analytics
│   │   │   ├── refresh-tokens.js
│   │   │   ├── scheduled-payments.js
│   │   │   ├── sessions.js        # Active sessions
│   │   │   ├── site-config.js     # Site configuration
│   │   │   └── statements.js      # Account statements
│   │   ├── banking/
│   │   │   ├── accounts.js        # Account management
│   │   │   ├── transactions.js    # Transaction management
│   │   │   ├── transfers.js       # Money transfers
│   │   │   ├── cards.js           # Card management
│   │   │   ├── bills.js           # Bill payments
│   │   │   ├── investments.js     # Investment portfolios
│   │   │   ├── loans.js           # Loan management
│   │   │   ├── notifications.js   # User notifications
│   │   │   └── rates.js           # Interest rates & calculators
│   │   ├── public/
│   │   │   ├── index.js           # Public homepage
│   │   │   ├── personal.js        # Personal banking page
│   │   │   ├── business.js        # Business banking page
│   │   │   ├── mortgages.js       # Mortgage products
│   │   │   ├── investments.js     # Investment products
│   │   │   ├── about.js           # About page
│   │   │   ├── careers.js         # Careers page
│   │   │   ├── faq.js             # FAQ page
│   │   │   ├── contact.js         # Contact page
│   │   │   └── blog.js            # Blog posts
│   │   └── health.js              # Health check endpoint
│   ├── _app.js                    # App component with providers
│   ├── _document.js               # Document configuration
│   ├── index.js                   # Homepage (SSR)
│   ├── login.js                   # Login page (SSR)
│   ├── signup.js                  # Registration page (SSR)
│   ├── dashboard/
│   │   ├── index.js               # Main dashboard (SSR + Auth)
│   │   ├── overview.js            # Dashboard overview (SSR + Auth)
│   │   ├── transactions.js        # Transactions page (SSR + Auth)
│   │   ├── spending.js            # Spending analysis (SSR + Auth)
│   │   ├── transfer.js            # Transfer page (SSR + Auth)
│   │   ├── cards.js               # Cards page (SSR + Auth)
│   │   ├── settings.js            # Settings page (SSR + Auth)
│   │   └── admin/
│   │       ├── disputes.js        # Dispute management (Admin only)
│   │       ├── documents.js       # Document management (Admin only)
│   │       ├── external-accounts.js # External accounts (Admin only)
│   │       ├── interest-rates.js  # Interest rates (Admin only)
│   │       ├── messages.js        # Message center (Admin only)
│   │       ├── offers.js          # Offers management (Admin only)
│   │       ├── product-pages.js   # Product analytics (Admin only)
│   │       ├── refresh-tokens.js  # Token management (Admin only)
│   │       ├── scheduled-payments.js # Scheduled payments (Admin only)
│   │       ├── sessions.js        # Session management (Admin only)
│   │       ├── site-config.js     # Site config (Admin only)
│   │       └── statements.js      # Statements (Admin only)
│   ├── personal.js                # Personal banking (SSR)
│   ├── business.js                # Business banking (SSR)
│   ├── mortgages.js               # Mortgages (SSR)
│   ├── investments.js             # Investments (SSR)
│   ├── about.js                   # About page (SSG)
│   ├── careers.js                 # Careers page (SSG)
│   ├── faq.js                     # FAQ page (SSG)
│   ├── contact.js                 # Contact page (SSR)
│   └── blog/
│       ├── index.js               # Blog listing (SSG)
│       └── [slug].js              # Blog post (SSG)
├── components/                    # Reusable components
│   ├── layout/
│   │   ├── Navbar.js              # Navigation with auth state
│   │   ├── Footer.js              # Footer component
│   │   ├── Sidebar.js             # Dashboard sidebar
│   │   └── AuthGuard.js           # Authentication wrapper
│   ├── ui/
│   │   ├── Button.js              # Reusable button component
│   │   ├── Card.js                # Card component
│   │   ├── Table.js               # Table component
│   │   ├── Modal.js               # Modal component
│   │   ├── Form.js                # Form component
│   │   └── Loading.js             # Loading states
│   ├── banking/
│   │   ├── AccountCard.js         # Account display card
│   │   ├── TransactionItem.js     # Transaction list item
│   │   ├── BalanceCard.js         # Balance display card
│   │   ├── QuickActions.js        # Quick action buttons
│   │   └── SpendingChart.js       # Spending visualization
│   ├── admin/
│   │   ├── DisputeTable.js        # Dispute management table
│   │   ├── DocumentManager.js     # Document upload/management
│   │   ├── UserSessions.js        # Active sessions display
│   │   ├── SiteConfigForm.js      # Site configuration form
│   │   └── MessageCenter.js       # Message management
│   └── auth/
│       ├── LoginForm.js           # Login form
│       ├── SignupForm.js          # Registration form
│       ├── ProtectedRoute.js      # Route protection wrapper
│       └── RoleBasedAccess.js     # Role-based component wrapper
├── lib/                           # Utility libraries
│   ├── auth.js                    # Authentication utilities
│   ├── database.js                # Database connection
│   ├── middleware.js              # Custom middleware
│   ├── validation.js              # Input validation schemas
│   ├── encryption.js              # Encryption utilities
│   ├── email.js                   # Email sending utilities
│   ├── audit.js                   # Audit logging
│   └── roles.js                   # Role management utilities
├── hooks/                         # Custom React hooks
│   ├── useAuth.js                 # Authentication state hook
│   ├── useDatabase.js             # Database operations hook
│   ├── useRole.js                 # Role-based access hook
│   ├── useApi.js                  # API request hook
│   └── usePermissions.js          # Permission checking hook
├── models/                        # Database models
│   ├── User.js                    # User model
│   ├── Account.js                 # Account model
│   ├── Transaction.js             # Transaction model
│   ├── Card.js                    # Card model
│   ├── Investment.js              # Investment model
│   ├── Loan.js                    # Loan model
│   ├── Bill.js                    # Bill model
│   ├── Notification.js            # Notification model
│   ├── Session.js                 # Session model
│   ├── Dispute.js                 # Dispute model
│   ├── Document.js                # Document model
│   └── AuditLog.js                # Audit log model
├── middleware/                    # Next.js middleware
│   ├── auth.js                    # Authentication middleware
│   ├── roles.js                   # Role-based access middleware
│   ├── audit.js                   # Audit logging middleware
│   └── rate-limit.js              # Rate limiting middleware
├── styles/                        # Styling
│   ├── globals.css                # Global styles
│   ├── components.css             # Component-specific styles
│   └── admin.css                  # Admin panel styles
├── public/                        # Static assets
│   ├── images/                    # Image assets
│   ├── icons/                     # Icon assets
│   └── documents/                 # Static documents
├── prisma/                        # Prisma ORM
│   ├── schema.prisma              # Database schema
│   ├── migrations/                # Database migrations
│   └── seed.js                    # Database seeding
├── .env.local                     # Environment variables (local)
├── .env.example                   # Environment variables template
├── next.config.js                 # Next.js configuration
├── package.json                   # Dependencies and scripts
├── tailwind.config.js             # Tailwind CSS configuration
├── postcss.config.js              # PostCSS configuration
└── README.md                      # Project documentation
```

## 🔐 Security & Authentication Architecture

### **Role-Based Access Control (RBAC)**

#### **User Roles:**
1. **customer** - Regular banking customer
2. **premium_customer** - Premium banking customer
3. **employee** - Bank employee with limited access
4. **admin** - Full administrative access
5. **super_admin** - System administrator

#### **Permission System:**
```javascript
const PERMISSIONS = {
  // Customer permissions
  'view_own_accounts': ['customer', 'premium_customer', 'employee', 'admin', 'super_admin'],
  'manage_own_cards': ['customer', 'premium_customer', 'employee', 'admin', 'super_admin'],
  'transfer_funds': ['customer', 'premium_customer', 'employee', 'admin', 'super_admin'],
  
  // Premium customer permissions
  'view_investment_portfolio': ['premium_customer', 'employee', 'admin', 'super_admin'],
  'apply_for_loans': ['premium_customer', 'employee', 'admin', 'super_admin'],
  
  // Employee permissions
  'view_customer_accounts': ['employee', 'admin', 'super_admin'],
  'process_transactions': ['employee', 'admin', 'super_admin'],
  'manage_disputes': ['employee', 'admin', 'super_admin'],
  
  // Admin permissions
  'manage_all_users': ['admin', 'super_admin'],
  'manage_site_config': ['admin', 'super_admin'],
  'view_audit_logs': ['admin', 'super_admin'],
  'manage_system_settings': ['admin', 'super_admin'],
  
  // Super admin permissions
  'manage_admin_users': ['super_admin'],
  'system_maintenance': ['super_admin'],
  'database_operations': ['super_admin']
};
```

### **Authentication Flow:**

1. **Login** → JWT tokens (access + refresh)
2. **Token Validation** → Server-side verification on each request
3. **Role Checking** → Middleware verifies user role and permissions
4. **Session Management** → Secure session tracking with audit logs

### **Security Measures:**

- **JWT Tokens**: Short-lived access tokens (15 min) + refresh tokens (7 days)
- **Rate Limiting**: Prevent brute force attacks
- **CSRF Protection**: Cross-site request forgery prevention
- **XSS Protection**: Input sanitization and output encoding
- **SQL Injection Prevention**: Parameterized queries via Prisma ORM
- **Audit Logging**: All sensitive actions logged with user context
- **Secure Headers**: HSTS, CSP, and other security headers

## 📊 Data Fetching Strategy

### **Server-Side Rendering (SSR) - getServerSideProps**
Used for:
- Authenticated pages (dashboard, accounts, transactions)
- Real-time data (balances, recent transactions)
- User-specific content
- Admin panels with sensitive data

### **Static Site Generation (SSG) - getStaticProps**
Used for:
- Public marketing pages (home, about, careers)
- Product information pages (personal banking, business banking)
- FAQ and help pages
- Blog posts

### **Incremental Static Regeneration (ISR)**
Used for:
- Interest rates (updates every hour)
- Product information (updates daily)
- Public blog content (updates hourly)

## 🗄️ Database Integration

### **Prisma ORM Configuration:**
```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id              String    @id @default(cuid())
  email           String    @unique
  passwordHash    String    @map("password_hash")
  firstName       String    @map("first_name")
  lastName        String    @map("last_name")
  phone           String?
  role            UserRole  @default(CUSTOMER)
  isVerified      Boolean   @default(false) @map("is_verified")
  kycStatus       KyCStatus @default(PENDING) @map("kyc_status")
  lastLoginAt     DateTime? @map("last_login_at")
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")
  
  accounts        Account[]
  cards           Card[]
  transactions    Transaction[]
  sessions        Session[]
  notifications   Notification[]
  auditLogs       AuditLog[]
  disputes        Dispute[]
  documents       Document[]
  messages        Message[]
  bills           Bill[]
  loans           Loan[]
  investments     Investment[]
  
  @@map("users")
}

enum UserRole {
  CUSTOMER
  PREMIUM_CUSTOMER
  EMPLOYEE
  ADMIN
  SUPER_ADMIN
}

enum KyCStatus {
  PENDING
  VERIFIED
  REJECTED
}
```

## 🎯 Implementation Examples

### **1. Protected Dashboard Page (SSR)**
```javascript
// pages/dashboard/index.js
import { withAuth } from '../../../lib/auth';
import { getServerSideProps as getDashboardProps } from '../../../lib/dashboard';
import DashboardLayout from '../../../components/layout/DashboardLayout';
import { useAuth } from '../../../hooks/useAuth';

export default function Dashboard({ user, accounts, transactions, permissions }) {
  const { user: authUser, logout } = useAuth();
  
  return (
    <DashboardLayout user={user} permissions={permissions}>
      <div className="dashboard-content">
        {/* Dashboard content based on user role */}
        {permissions.includes('view_own_accounts') && (
          <AccountSection accounts={accounts} />
        )}
        {permissions.includes('view_investment_portfolio') && (
          <InvestmentSection />
        )}
        {permissions.includes('manage_disputes') && (
          <DisputeSection />
        )}
      </div>
    </DashboardLayout>
  );
}

export const getServerSideProps = withAuth(async (context, user) => {
  // Fetch user-specific data
  const accounts = await getAccountsByUserId(user.id);
  const transactions = await getRecentTransactions(user.id);
  const permissions = await getUserPermissions(user.id);
  
  return {
    props: {
      user: JSON.parse(JSON.stringify(user)),
      accounts: JSON.parse(JSON.stringify(accounts)),
      transactions: JSON.parse(JSON.stringify(transactions)),
      permissions
    }
  };
});
```

### **2. Admin-Only Page with Role Verification**
```javascript
// pages/dashboard/admin/disputes.js
import { withAdminAuth } from '../../../../lib/auth';
import { getServerSideProps as getDisputesProps } from '../../../../lib/admin';
import AdminLayout from '../../../../components/layout/AdminLayout';
import DisputeTable from '../../../../components/admin/DisputeTable';

export default function DisputesPage({ disputes, user, permissions }) {
  return (
    <AdminLayout user={user} permissions={permissions}>
      <div className="admin-disputes">
        <h1>Transaction Disputes</h1>
        <DisputeTable disputes={disputes} />
      </div>
    </AdminLayout>
  );
}

export const getServerSideProps = withAdminAuth(async (context, user) => {
  // Verify admin permissions
  const hasPermission = await checkUserPermission(user.id, 'manage_disputes');
  if (!hasPermission) {
    return {
      redirect: {
        destination: '/dashboard',
        permanent: false
      }
    };
  }
  
  // Fetch admin data
  const disputes = await getAllDisputes();
  
  return {
    props: {
      disputes: JSON.parse(JSON.stringify(disputes)),
      user: JSON.parse(JSON.stringify(user))
    }
  };
});
```

### **3. Authentication Middleware**
```javascript
// lib/auth.js
import jwt from 'jsonwebtoken';
import { prisma } from './database';

export async function withAuth(handler) {
  return async (context) => {
    const token = context.req.cookies.accessToken;
    
    if (!token) {
      return {
        redirect: {
          destination: '/login',
          permanent: false
        }
      };
    }
    
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        include: { sessions: true }
      });
      
      if (!user || !user.sessions.some(s => s.token === token && s.expiresAt > new Date())) {
        return {
          redirect: {
            destination: '/login',
            permanent: false
          }
        };
      }
      
      // Update last login time
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() }
      });
      
      return handler(context, user);
    } catch (error) {
      return {
        redirect: {
          destination: '/login',
          permanent: false
        }
      };
    }
  };
}

export async function withAdminAuth(handler) {
  return async (context) => {
    const result = await withAuth(async (ctx, user) => {
      // Check admin role
      if (!['ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
        return {
          redirect: {
            destination: '/dashboard',
            permanent: false
          }
        };
      }
      
      return handler(ctx, user);
    })(context);
    
    return result;
  };
}
```

### **4. Role-Based Component Wrapper**
```javascript
// components/auth/RoleBasedAccess.js
import { useAuth } from '../../hooks/useAuth';

export default function RoleBasedAccess({ 
  children, 
  requiredRole, 
  requiredPermission,
  fallback = null 
}) {
  const { user, permissions } = useAuth();
  
  // Check role requirement
  if (requiredRole && user.role !== requiredRole) {
    return fallback;
  }
  
  // Check permission requirement
  if (requiredPermission && !permissions.includes(requiredPermission)) {
    return fallback;
  }
  
  return <>{children}</>;
}

// Usage example:
// <RoleBasedAccess requiredPermission="manage_disputes">
//   <DisputeManagementPanel />
// </RoleBasedAccess>
```

## 🚀 Key Benefits

1. **Security**: Multi-layered authentication with role-based access control
2. **Performance**: SSR for dynamic content, SSG for static content
3. **Scalability**: Modular architecture with clear separation of concerns
4. **Maintainability**: Well-organized codebase with reusable components
5. **SEO**: Server-side rendering for better search engine optimization
6. **User Experience**: Fast loading times with appropriate caching strategies

This architecture ensures that all data comes from the database, authentication is secure, and admin privileges are properly protected while providing a seamless user experience.
