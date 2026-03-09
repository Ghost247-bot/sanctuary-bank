import { useState, useEffect, useCallback } from 'react';
import apiService from '../services/api';

// Custom hook for banking data management
export const useBankingData = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState({
    user: null,
    accounts: [],
    transactions: [],
    cards: [],
    bills: [],
    notifications: [],
    portfolios: [],
    loans: [],
  });


  // Fetch all banking data
  const fetchBankingData = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Get current user
      const user = apiService.getStoredUser();
      
      // Fetch all data in parallel
      const [
        accountsData,
        transactionsData,
        cardsData,
        billsData,
        notificationsData,
        portfoliosData,
        loansData
      ] = await Promise.allSettled([
        apiService.getAccounts(),
        apiService.getTransactions({ limit: 20 }),
        apiService.getCards(),
        apiService.getBills(),
        apiService.getNotifications(),
        apiService.getInvestmentPortfolios(),
        apiService.getLoans()
      ]);

      // Set data from API responses only - no mock fallback
      setData({
        user: user || null,
        accounts: accountsData.status === 'fulfilled' && accountsData.value ? accountsData.value.data?.accounts || accountsData.value.accounts || [] : [],
        transactions: transactionsData.status === 'fulfilled' && transactionsData.value ? transactionsData.value.data?.transactions || transactionsData.value.transactions || [] : [],
        cards: cardsData.status === 'fulfilled' && cardsData.value ? cardsData.value.data?.cards || cardsData.value.cards || [] : [],
        bills: billsData.status === 'fulfilled' && billsData.value ? billsData.value.data?.bills || billsData.value.bills || [] : [],
        notifications: notificationsData.status === 'fulfilled' && notificationsData.value ? notificationsData.value.data?.notifications || notificationsData.value.notifications || [] : [],
        portfolios: portfoliosData.status === 'fulfilled' && portfoliosData.value ? portfoliosData.value.data?.portfolios || portfoliosData.value.portfolios || [] : [],
        loans: loansData.status === 'fulfilled' && loansData.value ? loansData.value.data?.loans || loansData.value.loans || [] : [],
      });
    } catch (err) {
      console.error('Error fetching banking data:', err);
      setError(err.message || 'Failed to load banking data');
    } finally {
      setLoading(false);
    }
  }, []);

  // Initialize data on mount
  useEffect(() => {
    if (apiService.isAuthenticated()) {
      fetchBankingData();
    } else {
      setLoading(false);
      setError('Please log in to view your banking data');
    }
  }, [fetchBankingData]);

  // Refresh specific data types
  const refreshAccounts = useCallback(async () => {
    try {
      const accountsData = await apiService.getAccounts();
      setData(prev => ({ ...prev, accounts: accountsData.data?.accounts || accountsData.accounts || [] }));
    } catch (err) {
      console.error('Error refreshing accounts:', err);
    }
  }, []);

  const refreshTransactions = useCallback(async () => {
    try {
      const transactionsData = await apiService.getTransactions({ limit: 20 });
      setData(prev => ({ ...prev, transactions: transactionsData.data?.transactions || transactionsData.transactions || [] }));
    } catch (err) {
      console.error('Error refreshing transactions:', err);
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const notificationsData = await apiService.getNotifications();
      setData(prev => ({ ...prev, notifications: notificationsData.value.notifications || [] }));
    } catch (err) {
      console.error('Error refreshing notifications:', err);
    }
  }, []);

  // Transfer funds
  const transferFunds = useCallback(async (fromAccountId, toAccountId, amount, description) => {
    try {
      const result = await apiService.transferFunds(fromAccountId, toAccountId, amount, description);
      
      // Refresh accounts and transactions after transfer
      await Promise.all([refreshAccounts(), refreshTransactions()]);
      
      return { success: true, data: result };
    } catch (err) {
      const errorData = apiService.handleApiError(err);
      return { success: false, error: errorData.error };
    }
  }, [refreshAccounts, refreshTransactions]);

  // Pay bill
  const payBill = useCallback(async (billId, paymentData) => {
    try {
      const result = await apiService.payBill(billId, paymentData);
      
      // Refresh accounts and bills after payment
      await Promise.all([refreshAccounts(), fetchBankingData()]);
      
      return { success: true, data: result };
    } catch (err) {
      const errorData = apiService.handleApiError(err);
      return { success: false, error: errorData.error };
    }
  }, [refreshAccounts, fetchBankingData]);

  // Freeze/unfreeze card
  const toggleCardFreeze = useCallback(async (cardId) => {
    try {
      const result = await apiService.freezeCard(cardId);
      await refreshCards();
      return { success: true, data: result };
    } catch (err) {
      const errorData = apiService.handleApiError(err);
      return { success: false, error: errorData.error };
    }
  }, []);

  const refreshCards = useCallback(async () => {
    try {
      const cardsData = await apiService.getCards();
      setData(prev => ({ ...prev, cards: cardsData.cards || [] }));
    } catch (err) {
      console.error('Error refreshing cards:', err);
    }
  }, []);

  // Mark notification as read
  const markNotificationRead = useCallback(async (notificationId) => {
    try {
      await apiService.markNotificationRead(notificationId);
      setData(prev => ({
        ...prev,
        notifications: prev.notifications.map(n => 
          n.id === notificationId ? { ...n, is_read: true } : n
        )
      }));
    } catch (err) {
      console.error('Error marking notification read:', err);
    }
  }, []);

  // Get account balance total
  const getTotalBalance = useCallback(() => {
    return data.accounts.reduce((total, account) => {
      return total + (parseFloat(account.balance) || 0);
    }, 0);
  }, [data.accounts]);

  // Get recent transactions (last 10)
  const getRecentTransactions = useCallback(() => {
    return data.transactions.slice(0, 10);
  }, [data.transactions]);

  // Get unread notifications count
  const getUnreadNotificationsCount = useCallback(() => {
    return data.notifications.filter(n => !n.is_read).length;
  }, [data.notifications]);

  // Get primary account
  const getPrimaryAccount = useCallback(() => {
    return data.accounts.find(account => account.is_primary) || data.accounts[0];
  }, [data.accounts]);

  return {
    // Data
    data,
    loading,
    error,
    
    // Computed values
    totalBalance: getTotalBalance(),
    recentTransactions: getRecentTransactions(),
    unreadNotificationsCount: getUnreadNotificationsCount(),
    primaryAccount: getPrimaryAccount(),
    
    // Actions
    fetchBankingData,
    refreshAccounts,
    refreshTransactions,
    refreshNotifications,
    refreshCards,
    transferFunds,
    payBill,
    toggleCardFreeze,
    markNotificationRead,
  };
};

// Custom hook for admin data
export const useAdminData = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [adminData, setAdminData] = useState({
    users: [],
    allAccounts: [],
    allTransactions: [],
    disputes: [],
    documents: [],
    messages: [],
    interestRates: [],
    sessions: [],
    siteConfig: {},
  });

  const fetchAdminData = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const [
        usersData,
        accountsData,
        transactionsData,
        disputesData,
        documentsData,
        messagesData,
        ratesData,
        sessionsData,
        configData
      ] = await Promise.allSettled([
        apiService.getAllUsers(),
        apiService.getAllAccounts(),
        apiService.getAllTransactions(),
        apiService.getDisputes(),
        apiService.getDocuments(),
        apiService.getMessages(),
        apiService.getInterestRates(),
        apiService.getSessions(),
        apiService.getSiteConfig()
      ]);

      setAdminData({
        users: usersData.status === 'fulfilled' ? usersData.value.users || [] : [],
        allAccounts: accountsData.status === 'fulfilled' ? accountsData.value.accounts || [] : [],
        allTransactions: transactionsData.status === 'fulfilled' ? transactionsData.value.transactions || [] : [],
        disputes: disputesData.status === 'fulfilled' ? disputesData.value.disputes || [] : [],
        documents: documentsData.status === 'fulfilled' ? documentsData.value.documents || [] : [],
        messages: messagesData.status === 'fulfilled' ? messagesData.value.messages || [] : [],
        interestRates: ratesData.status === 'fulfilled' ? ratesData.value.rates || [] : [],
        sessions: sessionsData.status === 'fulfilled' ? sessionsData.value.sessions || [] : [],
        siteConfig: configData.status === 'fulfilled' ? configData.value.config || {} : {},
      });
    } catch (err) {
      setError(err.message);
      console.error('Error fetching admin data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (apiService.isAuthenticated()) {
      fetchAdminData();
    } else {
      setLoading(false);
    }
  }, [fetchAdminData]);

  return {
    adminData,
    loading,
    error,
    fetchAdminData,
  };
};
