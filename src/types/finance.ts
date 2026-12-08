export type TransactionType = 'income' | 'expense';
export type ThaiDateFormat = 'thai_be' | 'thai_ce';
export type PeriodMode = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type NavTab = 'dashboard' | 'transactions' | 'reports' | 'budgets' | 'categories' | 'settings';

export const BLUEPRINT_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  HEX_COLOR_REGEX: /^#[0-9A-Fa-f]{6}$/,
  DATE_KEY_REGEX: /^\d{4}-\d{2}-\d{2}$/,
  TIME_KEY_REGEX: /^\d{2}:\d{2}$/,
  MONTH_KEY_REGEX: /^\d{4}-\d{2}$/,
  DISPLAY_NAME_MAX: 80,
  USERNAME_MAX: 40,
  CATEGORY_NAME_MAX: 50,
  ICON_MAX: 32,
  TITLE_MAX: 120,
  NOTE_MAX: 500,
  FILE_NAME_MAX: 120,
  RECEIPT_DATA_MAX: 400000,
  MAX_AMOUNT: 1000000000,
} as const;

export interface UserProfile {
  uid: string;
  username: string;
  isGuest: boolean;
  displayName: string;
  currency: 'THB';
  dateFormat: ThaiDateFormat;
  monthlySavingsGoal: number;
  initialBalance: number;
}

export interface Category {
  id: string;
  userId: string;
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
  isDefault: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  title: string;
  note: string;
  dateKey: string;
  timeKey: string;
  occurredAtMs: number;
  hasReceipt: boolean;
  receiptId: string;
  createdAt: number;
  updatedAt: number;
}

export interface ReceiptRecord {
  id: string;
  userId: string;
  transactionId: string;
  imageData: string;
  fileName: string;
  createdAt: number;
}

export interface Budget {
  id: string;
  userId: string;
  monthKey: string;
  categoryId: string;
  categoryName: string;
  limitAmount: number;
  createdAt: number;
  updatedAt: number;
}

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  categoryId: string;
  title: string;
  note: string;
  dateKey: string;
  timeKey: string;
  receiptImageData?: string | null;
  receiptFileName?: string | null;
  removeExistingReceipt?: boolean;
}

export interface CategoryInput {
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
}
