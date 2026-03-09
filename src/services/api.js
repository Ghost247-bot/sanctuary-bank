// API Service for Santuary Backend Integration

// Dynamically resolve backend host from the browser's current location so that
// LAN access (e.g. http://192.168.0.109:3000) automatically hits 192.168.0.109:5000
// without needing to change any config.  Falls back to REACT_APP_API_URL if set,
// then to localhost:5000 as a last resort (server-side renders / tests).
const resolveApiBase = () => {
  if (process.env.REACT_APP_API_URL) return process.env.REACT_APP_API_URL;
  if (typeof window !== 'undefined' && window.location) {
    const { protocol, hostname } = window.location;
    return `${protocol}//${hostname}:5000/api`;
  }
  return 'http://localhost:5000/api';
};

const API_BASE_URL = resolveApiBase();

class ApiService {
  constructor() {
    this.baseURL = API_BASE_URL;
    this.token = localStorage.getItem('token');
  }

  // Generic request method
  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const token = localStorage.getItem('token');
    
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
      ...options,
    };

    try {
      const response = await fetch(url, config);
      
      // Handle 401 Unauthorized - clear auth and redirect
      if (response.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        window.dispatchEvent(new CustomEvent('auth:logout'));
        throw new Error('Session expired. Please log in again.');
      }

      // Handle 429 Rate Limit
      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After');
        throw new Error(`Rate limit exceeded. Please try again in ${retryAfter || 'a few'} seconds.`);
      }

      // Handle 403 Forbidden
      if (response.status === 403) {
        throw new Error('Access denied. You do not have permission to perform this action.');
      }

      // Handle other non-200 responses
      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        
        try {
          const errorData = await response.json();
          if (errorData.message) {
            errorMessage = errorData.message;
          }
          if (errorData.error) {
            errorMessage += ` (${errorData.error})`;
          }
        } catch (parseError) {
          // If we can't parse the error response, use the status text
          console.warn('Could not parse error response:', parseError);
        }
        
        throw new Error(errorMessage);
      }

      // Parse successful response
      const data = await response.json();
      return data;
    } catch (error) {
      console.error(`API request failed: ${endpoint}`, error);
      throw error;
    }
  }

  // Called on 401 — clears local auth state and dispatches an event so the
  // React app can react without a full page navigation that breaks the router.
  _handleAuthFailure() {
    this.token = null;
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    // Dispatch a custom event that App.js can listen to
    window.dispatchEvent(new CustomEvent('auth:logout'));
  }

  // Authentication methods
  async login(email, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    
    // Handle both token response formats for compatibility
    if (data.success) {
      const token = data.data?.token || data.data?.tokens?.accessToken;
      const refreshToken = data.data?.refreshToken || data.data?.tokens?.refreshToken;
      
      if (token) {
        this.token = token;
        localStorage.setItem('token', token);
        if (refreshToken) {
          localStorage.setItem('refreshToken', refreshToken);
        }
        localStorage.setItem('user', JSON.stringify(data.data.user));
      }
    }
    
    return data;
  }

  async register(userData) {
    return await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  logout() {
    this._handleAuthFailure();
  }

  setToken(token) {
    this.token = token;
    localStorage.setItem('token', token);
  }

  // User methods
  async getCurrentUser() {
    return await this.request('/auth/me');
  }

  // Public methods (no auth required)
  async getAccountTypes() {
    return await this.request('/public/account-types');
  }

  // Account methods
  async getAccounts() {
    return await this.request('/banking/accounts');
  }

  async getAccount(accountId) {
    return await this.request(`/banking/accounts/${accountId}`);
  }

  async createAccount(accountData) {
    return await this.request('/banking/accounts', {
      method: 'POST',
      body: JSON.stringify(accountData),
    });
  }

  // Transaction methods
  async getTransactions(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/banking/transactions${queryString ? '?' + queryString : ''}`);
  }

  async getTransaction(transactionId) {
    return await this.request(`/banking/transactions/${transactionId}`);
  }

  async createTransaction(transactionData) {
    return await this.request('/banking/transactions', {
      method: 'POST',
      body: JSON.stringify(transactionData),
    });
  }

  async transferFunds(fromAccountId, toAccountId, amount, description) {
    return await this.request('/banking/transfer', {
      method: 'POST',
      body: JSON.stringify({
        fromAccountId,
        toAccountId,
        amount,
        description,
      }),
    });
  }

  // Card methods
  async getCards() {
    return await this.request('/banking/cards');
  }

  async getCard(cardId) {
    return await this.request(`/banking/cards/${cardId}`);
  }

  async createCard(cardData) {
    return await this.request('/banking/cards', {
      method: 'POST',
      body: JSON.stringify(cardData),
    });
  }

  async updateCard(cardId, cardData) {
    return await this.request(`/banking/cards/${cardId}`, {
      method: 'PUT',
      body: JSON.stringify(cardData),
    });
  }

  async freezeCard(cardId) {
    return await this.request(`/banking/cards/${cardId}/freeze`, {
      method: 'POST',
    });
  }

  // Investment methods
  async getInvestmentPortfolios() {
    return await this.request('/investments/portfolio');
  }

  async getInvestmentPortfolio(portfolioId) {
    return await this.request(`/investments/portfolio`);
  }

  async createPortfolio(portfolioData) {
    return await this.request('/investments/portfolio', {
      method: 'POST',
      body: JSON.stringify(portfolioData),
    });
  }

  async getPortfolioHoldings(portfolioId) {
    return await this.request(`/investments/portfolio/holdings`);
  }

  // Loan methods
  async getLoans() {
    return await this.request('/banking/loans');
  }

  async getLoan(loanId) {
    return await this.request(`/banking/loans/${loanId}`);
  }

  async applyForLoan(loanData) {
    return await this.request('/banking/loans', {
      method: 'POST',
      body: JSON.stringify(loanData),
    });
  }

  // Bill methods
  async getBills() {
    return await this.request('/banking/bills');
  }

  async getBill(billId) {
    return await this.request(`/banking/bills/${billId}`);
  }

  async createBill(billData) {
    return await this.request('/banking/bills', {
      method: 'POST',
      body: JSON.stringify(billData),
    });
  }

  async payBill(billId, paymentData) {
    return await this.request(`/banking/bills/${billId}/pay`, {
      method: 'POST',
      body: JSON.stringify(paymentData),
    });
  }

  // Notification methods
  async getNotifications() {
    return await this.request('/banking/notifications');
  }

  async markNotificationRead(notificationId) {
    return await this.request(`/banking/notifications/${notificationId}/read`, {
      method: 'POST',
    });
  }

  // Admin methods
  async getAllUsers() {
    return await this.request('/admin/users');
  }

  async getAllAccounts() {
    return await this.request('/admin/accounts');
  }

  // Admin Account Approval Methods
  async getAccountRequests(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') queryParams.append(key, value);
    });
    const queryString = queryParams.toString();
    return await this.request(`/admin/account-requests${queryString ? '?' + queryString : ''}`);
  }

  async getAccountRequest(accountId) {
    return await this.request(`/admin/account-requests/${accountId}`);
  }

  async approveAccountRequest(accountId, notes = '') {
    return await this.request(`/admin/account-requests/${accountId}/approve`, {
      method: 'PATCH',
      body: JSON.stringify({ notes }),
    });
  }

  async rejectAccountRequest(accountId, notes) {
    return await this.request(`/admin/account-requests/${accountId}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ notes }),
    });
  }

  async getAllTransactions(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/admin/transactions${queryString ? '?' + queryString : ''}`);
  }

  async getAdminStats() {
    return await this.request('/admin/stats');
  }

  async getAdminLoans(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/admin/loans${queryString ? '?' + queryString : ''}`);
  }

  async updateLoanStatus(loanId, status) {
    return await this.request(`/admin/loans/${loanId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async getAuditLogs(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/admin/audit${queryString ? '?' + queryString : ''}`);
  }

  async getAdminSessions(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/admin/sessions${queryString ? '?' + queryString : ''}`);
  }

  async terminateSession(sessionId) {
    return await this.request(`/admin/sessions/${sessionId}`, { method: 'DELETE' });
  }

  async updateUserStatus(userId, isActive) {
    return await this.request(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
  }

  async updateUserRole(userId, role) {
    return await this.request(`/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  }

  async updateAccountStatus(accountId, status) {
    return await this.request(`/admin/accounts/${accountId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async createUser(data) {
    return await this.request('/admin/users', { method: 'POST', body: JSON.stringify(data) });
  }

  async updateUser(userId, data) {
    return await this.request(`/admin/users/${userId}`, { method: 'PUT', body: JSON.stringify(data) });
  }

  async deleteUser(userId) {
    return await this.request(`/admin/users/${userId}`, { method: 'DELETE' });
  }

  async createAccount(data) {
    return await this.request('/admin/accounts', { method: 'POST', body: JSON.stringify(data) });
  }

  async updateAccount(accountId, data) {
    return await this.request(`/admin/accounts/${accountId}`, { method: 'PUT', body: JSON.stringify(data) });
  }

  async deleteAccount(accountId) {
    return await this.request(`/admin/accounts/${accountId}`, { method: 'DELETE' });
  }

  async getAccountTypes() {
    return await this.request('/public/account-types');
  }

  async getDisputes() {
    return await this.request('/admin/disputes');
  }

  async updateDispute(disputeId, updateData) {
    return await this.request(`/admin/disputes/${disputeId}`, {
      method: 'PUT',
      body: JSON.stringify(updateData),
    });
  }

  async getDocuments() {
    return await this.request('/admin/documents');
  }

  async getMessages() {
    return await this.request('/admin/messages');
  }

  async getInterestRates() {
    return await this.request('/admin/interest-rates');
  }

  async updateInterestRate(rateId, rateData) {
    return await this.request(`/admin/interest-rates/${rateId}`, {
      method: 'PUT',
      body: JSON.stringify(rateData),
    });
  }

  async getSessions() {
    return await this.request('/admin/sessions');
  }

  async getSiteConfig() {
    return await this.request('/admin/site-config');
  }

  async updateSiteConfig(configData) {
    return await this.request('/admin/site-config', {
      method: 'PUT',
      body: JSON.stringify(configData),
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // USER DASHBOARD API METHODS
  // ═══════════════════════════════════════════════════════════════════════════════

  // Dashboard Transactions
  async getDashboardTransactions(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') queryParams.append(key, value);
    });
    const queryString = queryParams.toString();
    return await this.request(`/user/dashboard/transactions${queryString ? '?' + queryString : ''}`);
  }

  async getDashboardTransaction(id) {
    return await this.request(`/user/dashboard/transactions/${id}`);
  }

  // Dashboard Spending
  async getSpendingSummary(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') queryParams.append(key, value);
    });
    const queryString = queryParams.toString();
    return await this.request(`/user/dashboard/spending/summary${queryString ? '?' + queryString : ''}`);
  }

  async getSpendingCategories(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') queryParams.append(key, value);
    });
    const queryString = queryParams.toString();
    return await this.request(`/user/dashboard/spending/categories${queryString ? '?' + queryString : ''}`);
  }

  async getSpendingTrends(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') queryParams.append(key, value);
    });
    const queryString = queryParams.toString();
    return await this.request(`/user/dashboard/spending/trends${queryString ? '?' + queryString : ''}`);
  }

  // Dashboard Transfer
  async executeDashboardTransfer(transferData) {
    return await this.request('/user/dashboard/transfer', {
      method: 'POST',
      body: JSON.stringify(transferData),
    });
  }

  // Dashboard Cards
  async getDashboardCards() {
    return await this.request('/user/dashboard/cards');
  }

  async createDashboardCard(cardData) {
    return await this.request('/user/dashboard/cards', {
      method: 'POST',
      body: JSON.stringify(cardData),
    });
  }

  async freezeDashboardCard(cardId) {
    return await this.request(`/user/dashboard/cards/${cardId}/freeze`, {
      method: 'PATCH',
    });
  }

  async unfreezeDashboardCard(cardId) {
    return await this.request(`/user/dashboard/cards/${cardId}/unfreeze`, {
      method: 'PATCH',
    });
  }

  async updateDashboardCardLimits(cardId, limits) {
    return await this.request(`/user/dashboard/cards/${cardId}/limits`, {
      method: 'PATCH',
      body: JSON.stringify(limits),
    });
  }

  // Dashboard Settings
  async getDashboardSettings() {
    return await this.request('/user/dashboard/settings');
  }

  async updateDashboardProfile(profileData) {
    return await this.request('/user/dashboard/settings/profile', {
      method: 'PATCH',
      body: JSON.stringify(profileData),
    });
  }

  async updateDashboardNotifications(notificationSettings) {
    return await this.request('/user/dashboard/settings/notifications', {
      method: 'PATCH',
      body: JSON.stringify(notificationSettings),
    });
  }

  async changeDashboardPassword(passwordData) {
    return await this.request('/user/dashboard/settings/change-password', {
      method: 'POST',
      body: JSON.stringify(passwordData),
    });
  }

  // Dashboard Bills
  async getDashboardBills(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') queryParams.append(key, value);
    });
    const queryString = queryParams.toString();
    return await this.request(`/user/dashboard/bills${queryString ? '?' + queryString : ''}`);
  }

  async createDashboardBill(billData) {
    return await this.request('/user/dashboard/bills', {
      method: 'POST',
      body: JSON.stringify(billData),
    });
  }

  async payDashboardBill(billId, accountId) {
    return await this.request(`/user/dashboard/bills/${billId}/pay`, {
      method: 'POST',
      body: JSON.stringify({ account_id: accountId }),
    });
  }

  async deleteDashboardBill(billId) {
    return await this.request(`/user/dashboard/bills/${billId}`, {
      method: 'DELETE',
    });
  }

  // Dashboard Loans
  async getDashboardLoans() {
    return await this.request('/user/dashboard/loans');
  }

  async makeLoanPayment(loanId, accountId, amount) {
    return await this.request(`/user/dashboard/loans/${loanId}/pay`, {
      method: 'POST',
      body: JSON.stringify({ account_id: accountId, amount }),
    });
  }

  // Dashboard Investments
  async getDashboardInvestments() {
    return await this.request('/user/dashboard/investments');
  }

  async getDashboardSecurities(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') queryParams.append(key, value);
    });
    const queryString = queryParams.toString();
    return await this.request(`/user/dashboard/investments/securities${queryString ? '?' + queryString : ''}`);
  }

  // Rate methods
  async getCurrentRates() {
    return await this.request('/public/rates');
  }

  async calculateLoanPayment(amount, termMonths, interestRate) {
    return await this.request('/public/calculate-loan-payment', {
      method: 'POST',
      body: JSON.stringify({ amount, termMonths, interestRate }),
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // ADMIN BANNER MANAGEMENT API METHODS
  // ═══════════════════════════════════════════════════════════════════════════════

  async getAdminBanners(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') queryParams.append(key, value);
    });
    const queryString = queryParams.toString();
    return await this.request(`/admin/banners${queryString ? '?' + queryString : ''}`);
  }

  async getAdminBanner(bannerId) {
    return await this.request(`/admin/banners/${bannerId}`);
  }

  async createAdminBanner(bannerData) {
    return await this.request('/admin/banners', {
      method: 'POST',
      body: JSON.stringify(bannerData),
    });
  }

  async updateAdminBanner(bannerId, bannerData) {
    return await this.request(`/admin/banners/${bannerId}`, {
      method: 'PATCH',
      body: JSON.stringify(bannerData),
    });
  }

  async deleteAdminBanner(bannerId) {
    return await this.request(`/admin/banners/${bannerId}`, {
      method: 'DELETE',
    });
  }

  async updateAdminBannerStatus(bannerId, isActive) {
    return await this.request(`/admin/banners/${bannerId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
  }

  async getAdminBannerTargetUsers() {
    return await this.request('/admin/banners/targets/users');
  }

  // User Dashboard Banners
  async getUserDashboardBanners() {
    return await this.request('/user/dashboard/banners');
  }

  // Utility methods
  isAuthenticated() {
    return !!this.token;
  }

  getStoredUser() {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
  }

  // Error handling
  handleApiError(error) {
    if (error.message.includes('Authentication required')) {
      this.logout();
      return { error: 'Please log in to continue' };
    }
    return { error: error.message || 'An error occurred' };
  }
}

// Create singleton instance
const apiService = new ApiService();

export default apiService;
