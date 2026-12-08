import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/apiClient';
import { DATA_CHANGED_EVENT } from '../lib/financeService';
import type { Budget, Category, Transaction, UserProfile } from '../types/finance';

interface AuthContextValue {
  authReady: boolean;
  user: UserProfile | null;
  profile: UserProfile | null;
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  dataLoading: boolean;
  authError: string | null;
  signInInstant: () => Promise<void>;
  loginWithUsername: (username: string, password: string) => Promise<void>;
  registerWithUsername: (username: string, password: string, displayName: string) => Promise<void>;
  claimGuestAccount: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;
  txLimit: number;
  loadMoreTransactions: () => void;
  hasMoreTx: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [txLimit, setTxLimit] = useState(500);

  const loadFinanceState = useCallback(async (limitCount: number) => {
    const state = await apiRequest<{
      categories: Category[];
      transactions: Transaction[];
      budgets: Budget[];
    }>(`/api/finance/state?limit=${limitCount}`);
    setCategories(state.categories);
    setTransactions(state.transactions);
    setBudgets(state.budgets);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const me = await apiRequest<{ user: UserProfile | null }>('/api/auth/me');
      setUser(me.user);
      if (me.user) {
        await loadFinanceState(txLimit);
      }
    } catch {
      // ignore background refresh error
    }
  }, [loadFinanceState, txLimit]);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const me = await apiRequest<{ user: UserProfile | null }>('/api/auth/me');
        if (!active) return;
        setUser(me.user);
        if (me.user) {
          await loadFinanceState(txLimit);
        }
      } catch (err) {
        if (active) {
          setAuthError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลบัญชีได้');
        }
      } finally {
        if (active) {
          setAuthReady(true);
          setDataLoading(false);
        }
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadFinanceState, txLimit]);

  useEffect(() => {
    const handler = () => {
      void refreshData();
    };
    window.addEventListener(DATA_CHANGED_EVENT, handler);
    return () => {
      window.removeEventListener(DATA_CHANGED_EVENT, handler);
    };
  }, [refreshData]);

  const signInInstant = async () => {
    setAuthError(null);
    setDataLoading(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/instant', {
        method: 'POST',
      });
      setUser(res.user);
      await loadFinanceState(txLimit);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'ไม่สามารถเริ่มใช้งานได้');
      throw err;
    } finally {
      setDataLoading(false);
    }
  };

  const loginWithUsername = async (username: string, password: string) => {
    setAuthError(null);
    setDataLoading(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: { username, password },
      });
      setUser(res.user);
      await loadFinanceState(txLimit);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ';
      setAuthError(msg);
      throw err;
    } finally {
      setDataLoading(false);
    }
  };

  const registerWithUsername = async (username: string, password: string, displayName: string) => {
    setAuthError(null);
    setDataLoading(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/register', {
        method: 'POST',
        body: { username, password, displayName },
      });
      setUser(res.user);
      await loadFinanceState(txLimit);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'สมัครบัญชีไม่สำเร็จ';
      setAuthError(msg);
      throw err;
    } finally {
      setDataLoading(false);
    }
  };

  const claimGuestAccount = async (username: string, password: string) => {
    const res = await apiRequest<{ user: UserProfile }>('/api/auth/claim', {
      method: 'POST',
      body: { username, password },
    });
    setUser(res.user);
  };

  const logout = async () => {
    await apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setCategories([]);
    setTransactions([]);
    setBudgets([]);
  };

  const loadMoreTransactions = () => {
    setTxLimit((prev) => prev + 500);
  };

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile: user,
        categories,
        transactions,
        budgets,
        dataLoading,
        authError,
        signInInstant,
        loginWithUsername,
        registerWithUsername,
        claimGuestAccount,
        logout,
        refreshData,
        txLimit,
        loadMoreTransactions,
        hasMoreTx: transactions.length >= txLimit,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useFinanceAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useFinanceAuth must be used inside AuthProvider');
  return ctx;
}
