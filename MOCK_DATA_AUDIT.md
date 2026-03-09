# MOCK DATA AUDIT AND REMOVAL PLAN

## PHASE 1: STACK DETECTED

### Frontend
- **Framework:** React 18.2.0
- **Routing:** React Router DOM 6.8.0
- **Styling:** Tailwind CSS + inline styles
- **State Management:** React hooks (useState, useEffect)
- **Data Fetching:** Custom hook `useBankingData`

### Backend
- **Framework:** Node.js + Express 4.18.2
- **Database:** PostgreSQL (Neon serverless)
- **ORM/Query:** Direct pg queries
- **Auth:** JWT with bcryptjs

### Database Tables Available
- users
- accounts
- transactions
- cards
- bills
- notifications
- contact_messages
- newsletter_subscribers
- dashboard_banners
- admin_activity_logs
- investments
- loans

## PHASE 2: MOCK DATA SOURCES FOUND

### Frontend Mock Data

#### 1. `src/hooks/useBankingData.js`
**Lines 20-61:** Complete mock data object with:
- Mock user (John Doe)
- 2 mock accounts (Checking $12,450, Savings $35,800)
- 5 mock transactions
- Empty arrays for cards, bills, notifications, portfolios, loans

**Issue:** Hook uses `getMockData()` as fallback when API fails
**Impact:** Dashboard always shows fake data instead of real DB data

#### 2. `src/pages/Dashboard.js`
**Lines 29-60:** Hardcoded arrays:
- `accounts` array with 2 fake accounts
- `transactions` array with 5 fake transactions
- `notifications` array with 3 fake notifications

**Issue:** Component uses local hardcoded data, not API
**Impact:** Dashboard shows static fake content

#### 3. `src/App.js` - DashboardPage Component
**Lines 3400-3413:** `adminNavItems` array with 12 administration items:
- Dispute, Document, ExternalAccount, InterestRate, Message, Offer, ProductPage, RefreshToken, ScheduledPayment, Session, SiteConfig, Statement

**Lines 3533-3540:** ADMINISTRATION section rendered in user dashboard sidebar

**Issue:** Admin navigation items shown to ALL users in DashboardPage
**Impact:** Users see admin sections they shouldn't access

### Backend Mock Data

**Status:** Need to audit backend routes for mock responses

## PHASE 3: REMOVAL PLAN

### Step 1: Remove Mock Data from useBankingData Hook
- Remove `getMockData()` function
- Remove fallback to mock data
- Ensure hook only returns real API data or empty states

### Step 2: Remove Mock Data from Dashboard.js
- Remove hardcoded `accounts` array
- Remove hardcoded `transactions` array
- Remove hardcoded `notifications` array
- Fetch all data from API endpoints

### Step 3: Remove Admin Navigation from User Dashboard
- Remove `adminNavItems` from DashboardPage
- Remove "Administration" section from sidebar
- Ensure only user-relevant nav items shown

### Step 4: Connect to Real Database Endpoints
- User dashboard: `/api/user/dashboard/summary`
- User accounts: `/api/user/dashboard/accounts`
- User transactions: `/api/user/dashboard/transactions/recent`
- User profile: `/api/user/dashboard/profile`
- Banners: `/api/dashboard/banners`
- Announcements: `/api/dashboard/announcements`

### Step 5: Backend API Verification
- Verify all endpoints return real DB data
- Remove any mock responses in controllers
- Ensure proper error handling without fake fallbacks

## FILES TO MODIFY

1. `src/hooks/useBankingData.js` - Remove mock data
2. `src/pages/Dashboard.js` - Remove hardcoded arrays
3. `src/App.js` - Remove admin nav from user dashboard
4. Backend routes - Verify real DB queries
5. Backend controllers - Remove mock responses

## VERIFICATION CHECKLIST

- [ ] No mock data in useBankingData hook
- [ ] No hardcoded accounts in Dashboard.js
- [ ] No hardcoded transactions in Dashboard.js
- [ ] No admin navigation in user dashboard
- [ ] All dashboard data from real API calls
- [ ] Empty states show when no DB data exists
- [ ] Loading states work correctly
- [ ] Error states don't show fake data
