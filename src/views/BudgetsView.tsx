import React, { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useFinanceAuth } from '../contexts/AuthContext';
import { computeBudgetStatuses } from '../lib/analytics';
import { deleteBudget, upsertBudget } from '../lib/financeService';
import { formatTHB, formatThaiMonth, getCurrentMonthKey } from '../lib/thaiFormat';
import { BLUEPRINT_LIMITS } from '../types/finance';

export function BudgetsView() {
  const { user, profile, categories, transactions, budgets } = useFinanceAuth();

  const [monthKey, setMonthKey] = useState(getCurrentMonthKey());
  const [selectedCategoryId, setSelectedCategoryId] = useState('overall');
  const [limitAmountStr, setLimitAmountStr] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const dateFormat = profile?.dateFormat || 'thai_be';
  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories],
  );

  const budgetStatuses = useMemo(
    () => computeBudgetStatuses(budgets, transactions, monthKey),
    [budgets, transactions, monthKey],
  );

  const totalSpentThisMonth = useMemo(() => {
    return transactions
      .filter((tx) => tx.type === 'expense' && tx.dateKey.startsWith(monthKey))
      .reduce((sum, tx) => sum + tx.amount, 0);
  }, [transactions, monthKey]);

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;
    setError(null);
    setSuccessMsg(null);

    const amount = Number(limitAmountStr);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('กรุณาระบุวงเงินงบประมาณที่มากกว่า 0 บาท');
      return;
    }

    const catName =
      selectedCategoryId === 'overall'
        ? 'งบประมาณรวมทั้งหมด'
        : expenseCategories.find((c) => c.id === selectedCategoryId)?.name || 'หมวดหมู่';

    const existingBudget = budgets.find(
      (b) => b.monthKey === monthKey && b.categoryId === selectedCategoryId,
    );

    setSaving(true);
    try {
      await upsertBudget(user.uid, {
        monthKey,
        categoryId: selectedCategoryId,
        categoryName: catName,
        limitAmount: amount,
        existingBudget,
      });
      setLimitAmountStr('');
      setSuccessMsg(`บันทึกงบประมาณ "${catName}" เรียบร้อยแล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกงบประมาณได้');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBudget = async (budgetId: string) => {
    if (!user?.uid) return;
    await deleteBudget(user.uid, budgetId);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">งบประมาณรายเดือน</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            กำหนดวงเงินและรับแจ้งเตือนอัตโนมัติเมื่อใช้จ่ายเกิน 80% หรือเกินงบ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="budget-month" className="text-xs font-medium text-slate-600 whitespace-nowrap">
            เลือกเดือน:
          </label>
          <input
            id="budget-month"
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="px-3 py-2 text-sm font-numeric bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[42px]"
          />
        </div>
      </div>

      {/* Add/Update Budget Form */}
      <form
        onSubmit={handleSaveBudget}
        className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            ตั้งวงเงินสำหรับ {formatThaiMonth(monthKey, dateFormat, true)}
          </h2>
          <span className="text-xs text-slate-500 font-numeric">
            จ่ายเดือนนี้แล้ว {formatTHB(totalSpentThisMonth)}
          </span>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {successMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label htmlFor="budget-cat" className="block text-xs font-medium text-slate-600 mb-1">
              ขอบเขต / หมวดหมู่รายจ่าย
            </label>
            <select
              id="budget-cat"
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
            >
              <option value="overall">งบประมาณรวมทั้งหมด (ทุกหมวด)</option>
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="budget-limit" className="block text-xs font-medium text-slate-600 mb-1">
              วงเงินที่ตั้งไว้ (บาท)
            </label>
            <input
              id="budget-limit"
              type="number"
              inputMode="decimal"
              min="1"
              max={BLUEPRINT_LIMITS.MAX_AMOUNT}
              step="1"
              placeholder="เช่น 15000"
              value={limitAmountStr}
              onChange={(e) => setLimitAmountStr(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-numeric bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{saving ? 'กำลังบันทึก...' : 'บันทึกงบประมาณ'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Budget List & Progress */}
      {budgetStatuses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-700">
            ยังไม่มีการตั้งงบประมาณสำหรับ {formatThaiMonth(monthKey, dateFormat, true)}
          </p>
          <p className="text-xs text-slate-500">
            ตั้งวงเงินงบประมาณรวมหรือแยกตามหมวดหมู่ด้านบน เพื่อควบคุมค่าใช้จ่ายอย่างมีประสิทธิภาพ
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {budgetStatuses.map(({ budget, spent, remaining, percent, status }) => {
            const barColor =
              status === 'exceeded'
                ? 'bg-rose-600'
                : status === 'warning'
                ? 'bg-amber-500'
                : 'bg-emerald-600';

            return (
              <div
                key={budget.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{budget.categoryName}</h3>
                    <p className="text-xs text-slate-500 font-numeric mt-0.5">
                      วงเงิน {formatTHB(budget.limitAmount)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDeleteBudget(budget.id)}
                    className="min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                    aria-label={`ลบงบประมาณ ${budget.categoryName}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="space-y-2">
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(100, percent)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-numeric">
                    <span className="text-slate-600">
                      ใช้ไป <strong className="text-slate-900">{formatTHB(spent)}</strong> ({percent.toFixed(1)}%)
                    </span>
                    <span
                      className={`font-semibold ${
                        remaining >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {remaining >= 0
                        ? `คงเหลือ ${formatTHB(remaining)}`
                        : `เกินงบ ${formatTHB(Math.abs(remaining))}`}
                    </span>
                  </div>
                </div>

                {/* Explicit Alert State (Color + Icon + Text) */}
                {status === 'exceeded' ? (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs font-semibold text-rose-800">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>แจ้งเตือน: ใช้จ่ายเกินงบประมาณที่ตั้งไว้แล้ว!</span>
                  </div>
                ) : status === 'warning' ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs font-semibold text-amber-800">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>แจ้งเตือน: ใช้เงินเกิน 80% ของงบประมาณแล้ว</span>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>อยู่ในงบประมาณที่ควบคุมได้</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
