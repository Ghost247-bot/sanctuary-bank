# Santuary Banking Platform

A full-stack banking platform with React frontend and Node.js backend, featuring comprehensive personal and business banking solutions with real database integration.

## Features

- **Complete Banking Website**: 14 pages including Home, Personal Banking, Business Banking, Loans, Investments, Credit Cards, and more
- **Full-Stack Backend**: RESTful API with 50+ endpoints for accounts, transactions, investments, loans, and more
- **Database Integration**: Neon PostgreSQL database with complete banking schema
- **Admin Dashboard**: 12 admin sections for dispute management, documents, external accounts, and more
- **Modern Design**: Premium UI inspired by major US banks with custom green and gold color scheme
- **Fully Responsive**: Mobile-first design that works seamlessly on all devices
- **Interactive Dashboard**: Full-featured account dashboard with transactions, charts, and quick actions
- **Smooth Animations**: Professional transitions, hover effects, and micro-interactions
- **Production Ready**: Built with React Router, Tailwind CSS, and Lucide icons

## Tech Stack

### Frontend
- **React 18** - Modern React with hooks
- **React Router DOM v6** - Client-side routing
- **Tailwind CSS** - Utility-first CSS framework
- **Lucide React** - Modern icon library
- **Recharts** - Charts and graphs for dashboard

### Backend
- **Node.js & Express** - RESTful API server
- **Neon PostgreSQL** - Cloud database
- **JWT Authentication** - Secure token-based auth
- **bcrypt** - Password hashing
- **Joi** - Input validation

## Quick Start

### Prerequisites
- Node.js 16+
- Neon PostgreSQL database (free tier available)

### 1. Install Dependencies
```bash
# Install frontend dependencies
npm install

# Install backend dependencies
cd backend && npm install && cd ..
```

### 2. Configure Database
1. Create a free Neon database at [console.neon.tech](https://console.neon.tech)
2. Copy your connection string
3. Update `backend/.env` with your database URL:
   ```
   NEON_DATABASE_URL=your-neon-connection-string
   ```

### 3. Setup Database
```bash
# Run database migration
cd backend && npm run migrate && cd ..
```

### 4. Start Development Servers
```bash
# Start frontend (runs on http://localhost:3000)
npm run dev

# Start backend (runs on http://localhost:5000)
cd backend && npm run dev
```

### 5. Access the Application
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **API Health Check**: http://localhost:5000/health

## Available Scripts

### Frontend
- `npm run dev` - Start development server
- `npm start` - Start development server (alternative)
- `npm run build` - Build for production
- `npm test` - Run tests

### Backend
- `npm run dev` - Start backend development server
- `npm start` - Start production server
- `npm run migrate` - Run database migration
- `npm run setup` - Automated setup script

## API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout

### Banking
- `GET /api/accounts` - Get user accounts
- `GET /api/transactions` - Get transactions
- `POST /api/transactions/transfer` - Transfer money
- `GET /api/cards` - Get user cards

### Investments
- `GET /api/investments/portfolios` - Get portfolios
- `POST /api/investments/trade` - Execute trade

### Admin
- `GET /api/admin/disputes` - Manage disputes
- `GET /api/admin/documents` - Document management
- `GET /api/admin/messages` - Message center
- And 9 more admin sections...

## Project Structure

```
Santuary/
├── public/                 # Static assets
├── src/                   # React frontend
│   ├── App.js            # Main app with all components
│   ├── index.css         # Global styles
│   └── index.js          # React entry point
├── backend/              # Node.js backend
│   ├── config/           # Database configuration
│   ├── routes/           # API routes
│   ├── middleware/       # Express middleware
│   ├── database/         # Database schema
│   ├── scripts/          # Migration & seed scripts
│   └── server.js         # Backend server
├── package.json          # Frontend dependencies
└── README.md             # This file
```

## Pages

1. **Home** (`/`) - Landing page with hero section and product cards
2. **Personal Banking** (`/personal`) - Checking, savings, and debit cards
3. **Business Banking** (`/business`) - Business banking solutions
4. **Loans** (`/loans`) - Mortgage, auto, personal, and student loans
5. **Investments** (`/investments`) - Wealth management services
6. **Dashboard** (`/dashboard`) - Full account dashboard with admin sections
7. **About** (`/about`) - Company information
8. **Careers** (`/careers`) - Job opportunities
9. **FAQ** (`/faq`) - Frequently asked questions
10. **Contact** (`/contact`) - Contact forms and support
11. **Blog** (`/blog`) - Banking blog and articles
12. **Login** (`/login`) - Secure login
13. **Signup** (`/signup`) - Account registration

## Admin Dashboard Sections

- **Dispute** - Transaction dispute management
- **Document** - Document management system
- **ExternalAccount** - External bank account integration
- **InterestRate** - Interest rate management
- **Message** - Message center for notifications
- **Offer** - Promotional offers management
- **ProductPage** - Product analytics and tracking
- **RefreshToken** - Authentication token management
- **ScheduledPayment** - Automated payment scheduling
- **Session** - Active user session monitoring
- **SiteConfig** - Site configuration settings
- **Statement** - Account statement generation

## Database Schema

The application includes a comprehensive PostgreSQL schema with tables for:
- Users and authentication
- Accounts and transactions
- Cards and loans
- Investments and portfolios
- Bills and payments
- Notifications and audit logs
- And much more...

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## License

This project is a financial services platform for educational purposes.
