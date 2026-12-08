import { apiRequest } from './apiClient';
import { parseDateKeyTimeKey } from './thaiFormat';
import {
  BLUEPRINT_LIMITS,
  type Budget,
  type Category,
  type CategoryInput,
  type ReceiptRecord,
  type ThaiDateFormat,
  type Transaction,
  type TransactionInput,
  type UserProfile,
} from '../types/finance';

export const DATA_CHANGED_EVENT = 'samutngern:data-changed';

function notifyDataChanged(): void {
  window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT));
}

export function validateTransactionInput(input: TransactionInput): string | null {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return 'กรุณาระบุจำนวนเงินที่มากกว่า 0 บาท';
  }
  if (input.amount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
    return 'จำนวนเงินเกินวงเงินสูงสุดที่ระบบรองรับ';
  }
  const title = input.title.trim();
  if (!title) {
    return 'กรุณาระบุชื่อรายการ';
  }
  if (title.length > BLUEPRINT_LIMITS.TITLE_MAX) {
    return `ชื่อรายการต้องไม่เกิน ${BLUEPRINT_LIMITS.TITLE_MAX} ตัวอักษร`;
  }
  if (!BLUEPRINT_LIMITS.DATE_KEY_REGEX.test(input.dateKey)) {
    return 'รูปแบบวันที่ไม่ถูกต้อง';
  }
  if (!BLUEPRINT_LIMITS.TIME_KEY_REGEX.test(input.timeKey)) {
    return 'รูปแบบเวลาไม่ถูกต้อง';
  }
  const parsedMs = parseDateKeyTimeKey(input.dateKey, input.timeKey);
  if (!Number.isFinite(parsedMs) || parsedMs <= 0) {
    return 'วันที่และเวลาไม่ถูกต้อง';
  }
  if (!input.categoryId || !BLUEPRINT_LIMITS.ID_REGEX.test(input.categoryId)) {
    return 'กรุณาเลือกหมวดหมู่';
  }
  if (input.note.length > BLUEPRINT_LIMITS.NOTE_MAX) {
    return `หมายเหตุต้องไม่เกิน ${BLUEPRINT_LIMITS.NOTE_MAX} ตัวอักษร`;
  }
  if (input.receiptImageData && input.receiptImageData.length > BLUEPRINT_LIMITS.RECEIPT_DATA_MAX) {
    return 'ไฟล์รูปภาพหลักฐานมีขนาดใหญ่เกินกำหนด';
  }
  return null;
}

export async function updateUserProfileSettings(
  _uid: string,
  updates: {
    displayName: string;
    dateFormat: ThaiDateFormat;
    monthlySavingsGoal: number;
    initialBalance?: number;
  },
): Promise<UserProfile> {
  const cleanName = updates.displayName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  if (!cleanName) {
    throw new Error('กรุณาระบุชื่อผู้ใช้งาน');
  }
  const res = await apiRequest<{ user: UserProfile }>('/api/profile', {
    method: 'PATCH',
    body: {
      displayName: cleanName,
      dateFormat: updates.dateFormat,
      monthlySavingsGoal: updates.monthlySavingsGoal,
      ...(updates.initialBalance !== undefined ? { initialBalance: updates.initialBalance } : {}),
    },
  });
  notifyDataChanged();
  return res.user;
}

export async function updateInitialBalance(initialBalance: number): Promise<UserProfile> {
  if (!Number.isFinite(initialBalance) || Math.abs(initialBalance) > BLUEPRINT_LIMITS.MAX_AMOUNT) {
    throw new Error('จำนวนเงินไม่ถูกต้อง');
  }
  const res = await apiRequest<{ user: UserProfile }>('/api/profile', {
    method: 'PATCH',
    body: { initialBalance },
  });
  notifyDataChanged();
  return res.user;
}

export async function createTransaction(
  _uid: string,
  input: TransactionInput,
  _category: Category,
): Promise<string> {
  const validationError = validateTransactionInput(input);
  if (validationError) throw new Error(validationError);

  const res = await apiRequest<{ transaction: Transaction }>('/api/transactions', {
    method: 'POST',
    body: input,
  });
  notifyDataChanged();
  return res.transaction.id;
}

export async function updateTransaction(
  _uid: string,
  existingTx: Transaction,
  input: TransactionInput,
  _category: Category,
): Promise<void> {
  const validationError = validateTransactionInput(input);
  if (validationError) throw new Error(validationError);

  await apiRequest<{ transaction: Transaction }>(`/api/transactions/${existingTx.id}`, {
    method: 'PUT',
    body: input,
  });
  notifyDataChanged();
}

export async function deleteTransaction(_uid: string, tx: Transaction): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/api/transactions/${tx.id}`, {
    method: 'DELETE',
  });
  notifyDataChanged();
}

export async function fetchReceipt(_uid: string, receiptId: string): Promise<ReceiptRecord | null> {
  if (!receiptId || !BLUEPRINT_LIMITS.ID_REGEX.test(receiptId)) return null;
  try {
    const res = await apiRequest<{ receipt: ReceiptRecord }>(`/api/receipts/${receiptId}`);
    return res.receipt;
  } catch {
    return null;
  }
}

export async function createCategory(_uid: string, input: CategoryInput): Promise<string> {
  const cleanName = input.name.trim().slice(0, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX);
  if (!cleanName) throw new Error('กรุณาระบุชื่อหมวดหมู่');
  if (!BLUEPRINT_LIMITS.HEX_COLOR_REGEX.test(input.color)) {
    throw new Error('รหัสสีไม่ถูกต้อง');
  }

  const res = await apiRequest<{ category: Category }>('/api/categories', {
    method: 'POST',
    body: {
      name: cleanName,
      type: input.type,
      color: input.color,
      icon: input.icon,
    },
  });
  notifyDataChanged();
  return res.category.id;
}

export async function updateCategory(
  _uid: string,
  categoryId: string,
  input: CategoryInput,
): Promise<void> {
  const cleanName = input.name.trim().slice(0, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX);
  if (!cleanName) throw new Error('กรุณาระบุชื่อหมวดหมู่');
  if (!BLUEPRINT_LIMITS.HEX_COLOR_REGEX.test(input.color)) {
    throw new Error('รหัสสีไม่ถูกต้อง');
  }

  await apiRequest<{ category: Category }>(`/api/categories/${categoryId}`, {
    method: 'PUT',
    body: {
      name: cleanName,
      type: input.type,
      color: input.color,
      icon: input.icon,
    },
  });
  notifyDataChanged();
}

export async function deleteCategory(_uid: string, categoryId: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/api/categories/${categoryId}`, {
    method: 'DELETE',
  });
  notifyDataChanged();
}

export async function upsertBudget(
  _uid: string,
  params: {
    monthKey: string;
    categoryId: string;
    categoryName: string;
    limitAmount: number;
    existingBudget?: Budget;
  },
): Promise<void> {
  if (!BLUEPRINT_LIMITS.MONTH_KEY_REGEX.test(params.monthKey)) {
    throw new Error('รูปแบบเดือนไม่ถูกต้อง');
  }
  if (!Number.isFinite(params.limitAmount) || params.limitAmount <= 0) {
    throw new Error('กรุณาระบุวงเงินงบประมาณที่มากกว่า 0 บาท');
  }
  if (params.limitAmount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
    throw new Error('วงเงินงบประมาณเกินขีดจำกัดสูงสุด');
  }

  await apiRequest<{ budget: Budget }>('/api/budgets', {
    method: 'PUT',
    body: {
      monthKey: params.monthKey,
      categoryId: params.categoryId,
      categoryName: params.categoryName,
      limitAmount: params.limitAmount,
    },
  });
  notifyDataChanged();
}

export async function deleteBudget(_uid: string, budgetId: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/api/budgets/${budgetId}`, {
    method: 'DELETE',
  });
  notifyDataChanged();
}
