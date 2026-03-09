# Santuary Backend API

A complete, production-ready backend for the Santuary financial services platform, built with Node.js, Express, and Neon PostgreSQL database.

## 🚀 Features

### Core Banking
- **User Management**: Registration, authentication, profile management
- **Account Management**: Multiple account types (Checking, Savings, Money Market, CD)
- **Transactions**: Internal transfers, external transfers, deposits, withdrawals
- **Card Management**: Debit/credit cards with limits and security features
- **Bill Pay**: Bill management, scheduling, and auto-pay functionality

### Investment Services
- **Portfolio Management**: Create and manage investment portfolios
- **Trading**: Buy/sell stocks with real-time market data
- **Performance Tracking**: Detailed portfolio analytics and reporting
- **Risk Assessment**: Portfolio risk scoring and recommendations

### Loan Services
- **Loan Applications**: Multiple loan types (Mortgage, Auto, Personal, Business, Student)
- **Loan Management**: Payment processing, amortization schedules
- **Interest Rates**: Dynamic rate management and calculations

### Security & Compliance
- **JWT Authentication**: Secure token-based authentication
- **KYC Verification**: Know Your Customer compliance
- **Audit Logging**: Comprehensive activity tracking
- **Rate Limiting**: API protection against abuse
- **Data Encryption**: Sensitive data protection

### Notifications
- **Multi-channel**: In-app, email, SMS notifications
- **Customizable**: User notification preferences
- **Real-time**: Instant updates for important events

## 📋 Prerequisites

- Node.js 16+ 
- Neon PostgreSQL database
- npm or yarn

## 🛠️ Installation

1. **Clone the repository**
   ```bash
   cd backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment setup**
   ```bash
   cp .env.example .env
   ```
   
   Update `.env` with your configuration:
   ```env
   # Server Configuration
   PORT=5000
   NODE_ENV=development

   # Neon Database Configuration
   NEON_DATABASE_URL=postgresql://username:password@ep-xxx.us-east-2.aws.neon.tech/dbname?sslmode=require

   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   JWT_EXPIRE=7d

   # Email Configuration
   EMAIL_HOST=smtp.gmail.com
   EMAIL_PORT=587
   EMAIL_USER=your-email@gmail.com
   EMAIL_PASS=your-app-password

   # CORS Configuration
   FRONTEND_URL=http://localhost:3000
   ```

4. **Database setup**
   ```bash
   # Run database migration
   npm run migrate
   
   # Seed demo data (optional)
   npm run seed
   ```

5. **Start the server**
   ```bash
   # Development
   npm run dev
   
   # Production
   npm start
   ```

## 📡 API Documentation

### Base URL
```
http://localhost:5000/api
```

### Authentication

All protected endpoints require a JWT token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

### Endpoints

#### Authentication
- `POST /auth/register` - Register new user
- `POST /auth/login` - User login
- `POST /auth/logout` - User logout
- `POST /auth/logout-all` - Logout from all devices
- `POST /auth/refresh` - Refresh JWT token
- `GET /auth/me` - Get current session info

#### Users
- `GET /users/profile` - Get user profile
- `PUT /users/profile` - Update user profile
- `PUT /users/password` - Change password
- `GET /users/accounts-summary` - Get accounts summary
- `GET /users/recent-transactions` - Get recent transactions
- `DELETE /users/account` - Delete user account

#### Accounts
- `GET /accounts` - Get all user accounts
- `GET /accounts/:id` - Get specific account
- `POST /accounts` - Create new account
- `PUT /accounts/:id/nickname` - Update account nickname
- `PUT /accounts/:id/primary` - Set primary account
- `PUT /accounts/:id/close` - Close account
- `GET /accounts/types/available` - Get available account types

#### Transactions
- `GET /transactions` - Get all transactions
- `GET /transactions/:id` - Get specific transaction
- `POST /transactions/transfer` - Internal transfer
- `POST /transactions/external-transfer` - External transfer
- `POST /transactions/deposit` - Deposit to account

#### Cards
- `GET /cards` - Get all user cards
- `GET /cards/:id` - Get specific card
- `POST /cards` - Create new card
- `PUT /cards/:id/freeze` - Freeze/unfreeze card
- `PUT /cards/:id/limits` - Update card limits
- `PUT /cards/:id/cancel` - Cancel card

#### Investments
- `GET /investments/portfolios` - Get all portfolios
- `GET /investments/portfolios/:id` - Get specific portfolio
- `POST /investments/portfolios` - Create portfolio
- `POST /investments/trade` - Execute trade
- `GET /investments/market/:symbols` - Get market data
- `GET /investments/performance/summary` - Get performance summary

#### Loans
- `GET /loans` - Get all loans
- `GET /loans/:id` - Get specific loan
- `POST /loans/apply` - Apply for loan
- `POST /loans/:id/pay` - Make loan payment
- `GET /loans/rates/current` - Get current loan rates

#### Bills
- `GET /bills` - Get all bills
- `GET /bills/:id` - Get specific bill
- `POST /bills` - Create new bill
- `PUT /bills/:id` - Update bill
- `POST /bills/:id/pay` - Pay bill
- `DELETE /bills/:id` - Cancel bill
- `GET /bills/categories/list` - Get bill categories

#### Notifications
- `GET /notifications` - Get all notifications
- `GET /notifications/:id` - Get specific notification
- `PUT /notifications/:id/read` - Mark as read
- `PUT /notifications/:id/unread` - Mark as unread
- `PUT /notifications/read-all` - Mark all as read
- `DELETE /notifications/:id` - Delete notification
- `GET /notifications/summary` - Get notification summary

#### Rates & Calculators
- `GET /rates/interest` - Get interest rates
- `GET /rates/interest/:productType` - Get product-specific rates
- `GET /rates/accounts` - Get account types
- `GET /rates/market` - Get market rates
- `GET /rates/forex` - Get forex rates
- `GET /rates/crypto` - Get crypto rates
- `POST /rates/calculator/loan` - Loan calculator
- `POST /rates/calculator/savings` - Savings calculator

### Response Format

All API responses follow this format:

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {
    // Response data
  }
}
```

Error responses:
```json
{
  "success": false,
  "message": "Error description",
  "errors": [
    {
      "field": "fieldName",
      "message": "Error message"
    }
  ]
}
```

## 🗄️ Database Schema

The database includes the following main tables:

- **users** - User accounts and profiles
- **accounts** - Bank accounts
- **transactions** - Transaction records
- **cards** - Debit/credit cards
- **investment_portfolios** - Investment portfolios
- **investment_holdings** - Portfolio holdings
- **loans** - Loan records
- **loan_payments** - Loan payment history
- **bills** - Bill management
- **bill_payments** - Bill payment history
- **notifications** - User notifications
- **user_sessions** - Authentication sessions
- **audit_logs** - Activity tracking
- **interest_rates** - Rate management

See `database/schema.sql` for complete schema definition.

## 🔒 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt with salt rounds
- **Rate Limiting**: Configurable rate limits per endpoint
- **Input Validation**: Comprehensive input sanitization
- **SQL Injection Protection**: Parameterized queries
- **XSS Protection**: Input sanitization and output encoding
- **CORS Configuration**: Configurable cross-origin policies
- **Audit Logging**: Complete activity tracking

## 🧪 Testing

```bash
# Run tests
npm test

# Run with coverage
npm run test:coverage
```

## 📝 Demo Account

After running the seed script, you can use this demo account:

- **Email**: demo@Santuary.com
- **Password**: DemoPassword123!

The demo account includes:
- 2 Bank Accounts (Checking & Savings)
- 1 Debit Card
- 1 Investment Portfolio with 5 holdings
- 1 Active Auto Loan
- 3 Bills
- Sample transactions and notifications

## 🚀 Deployment

### Environment Variables

Required environment variables for production:

```env
NODE_ENV=production
PORT=5000
NEON_DATABASE_URL=your-neon-database-url
JWT_SECRET=your-secure-jwt-secret
FRONTEND_URL=your-frontend-url
EMAIL_HOST=your-smtp-host
EMAIL_USER=your-smtp-user
EMAIL_PASS=your-smtp-password
```

### Production Setup

1. Set environment variables
2. Run database migration: `npm run migrate`
3. Build/start application: `npm start`
4. Set up reverse proxy (nginx/Apache)
5. Configure SSL certificate
6. Set up monitoring and logging

## 📊 Monitoring

The API includes health check endpoint:

```
GET /health
```

Returns server status, database connectivity, and environment info.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Email: support@Santuary.com
- Documentation: Check the API docs at `/api`

## 🔗 Related Projects

- [Santuary Frontend](../src/) - React frontend application
- [Santuary Mobile](../mobile/) - React Native mobile app

---

**Built with ❤️ by the Santuary team**
