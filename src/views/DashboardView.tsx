import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Image as ImageIcon,
  PiggyBank,
  Plus,
} from 'lucide-react';
import { BalanceModal } from '../components/BalanceModal';
import { CategoryIcon } from '../components/CategoryIcon';
import { ExpenseDonutChart, IncomeExpenseBarChart } from '../components/FinanceCharts';
import { useFinanceAuth } from '../contexts/AuthContext';
import {
  computeAllTimeTotals,
  computeBudgetStatuses,
  computePeriodAnalytics,
} from '../lib/analytics';
import {
  formatTHB,
  formatThaiDate,
  formatThaiMonth,
  getCurrentMonthKey,
  getTodayDateKey,
  shiftAnchorDate,
} from '../lib/thaiFormat';
import type { NavTab, PeriodMode, Transaction, TransactionType } from '../types/finance';

interface DashboardViewProps {
  onOpenNewTransaction: (type: TransactionType) => void;
  onSelectTransaction: (tx: Transaction) => void;
  onNavigate: (tab: NavTab) => void;
}

const PERIOD_TABS: { id: PeriodMode; label: string }[] = [
  { id: 'daily', label: 'รายวัน' },
  { id: 'weekly', label: 'รายสัปดาห์' },
  { id: 'monthly', label: 'รายเดือน' },
  { id: 'yearly', label: 'รายปี' },
];

export function DashboardView({
  onOpenNewTransaction,
  onSelectTransaction,
  onNavigate,
}: DashboardViewProps) {
  const { profile, transactions, budgets, dataLoading } = useFinanceAuth();
  const [periodMode, setPeriodMode] = useState<PeriodMode>('monthly');
  const [anchorDateKey, setAnchorDateKey] = useState<string>(getTodayDateKey());
  const [balanceModalOpen, setBalanceModalOpen] = useState(false);

  const dateFormat = profile?.dateFormat || 'thai_be';
  const currentMonthKey = getCurrentMonthKey();

  const initialBalance = profile?.initialBalance || 0;
  const allTime = useMemo(
    () => computeAllTimeTotals(transactions, initialBalance),
    [transactions, initialBalance],
  );

  const analytics = useMemo(
    () => computePeriodAnalytics(transactions, anchorDateKey, periodMode, dateFormat),
    [transactions, anchorDateKey, periodMode, dateFormat],
  );

  const monthAnalytics = useMemo(
    () => computePeriodAnalytics(transactions, getTodayDateKey(), 'monthly', dateFormat),
    [transactions, dateFormat],
  );

  const budgetAlerts = useMemo(() => {
    return computeBudgetStatuses(budgets, transactions, currentMonthKey).filter(
      (b) => b.status === 'warning' || b.status === 'exceeded',
    );
  }, [budgets, transactions, currentMonthKey]);

  const recentTransactions = useMemo(() => transactions.slice(0, 6), [transactions]);

  const savingsGoal = profile?.monthlySavingsGoal || 0;
  const savingsGoalPercent =
    savingsGoal > 0 ? Math.max(0, Math.min(100, (monthAnalytics.netSavings / savingsGoal) * 100)) : 0;

  const periodCaption =
    periodMode === 'daily'
      ? 'วันนี้/วันที่เลือก'
      : periodMode === 'weekly'
      ? 'สัปดาห์ที่เลือก'
      : periodMode === 'monthly'
      ? 'เดือนที่เลือก'
      : 'ปีที่เลือก';

  if (dataLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 bg-slate-200/70 rounded-2xl w-full" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-32 bg-slate-200/70 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 bg-slate-200/70 rounded-2xl" />
          <div className="lg:col-span-5 h-72 bg-slate-200/70 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Toolbar: Greeting + Prominent Add Income/Expense Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            ภาพรวมการเงิน
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            สรุปสถานะบัญชีและกระแสเงินสด · {formatThaiMonth(currentMonthKey, dateFormat, true)}
          </p>
        </div>

        {/* High-Visibility Quick Record Actions */}
        <div className="grid grid-cols-2 sm:flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenNewTransaction('income')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>บันทึกรายรับ</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenNewTransaction('expense')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>บันทึกรายจ่าย</span>
          </button>
        </div>
      </div>

      {/* Period Filter Control Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
          {PERIOD_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriodMode(tab.id)}
              className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[36px] ${
                periodMode === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2">
          <button
            type="button"
            onClick={() => setAnchorDateKey((d) => shiftAnchorDate(d, periodMode, -1))}
            className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
            aria-label="ช่วงก่อนหน้า"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold text-slate-800 px-2 text-center min-w-[140px]">
            {analytics.rangeLabel}
          </span>
          <button
            type="button"
            onClick={() => setAnchorDateKey((d) => shiftAnchorDate(d, periodMode, 1))}
            className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
            aria-label="ช่วงถัดไป"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          {anchorDateKey !== getTodayDateKey() && (
            <button
              type="button"
              onClick={() => setAnchorDateKey(getTodayDateKey())}
              className="px-3 py-2 rounded-xl bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 whitespace-nowrap cursor-pointer"
            >
              ปัจจุบัน
            </button>
          )}
        </div>
      </div>

      {/* Budget Alert Banner (if >= 80% or > 100%) */}
      {budgetAlerts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-950">
                แจ้งเตือนงบประมาณเดือนนี้ ({budgetAlerts.length} รายการ)
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                {budgetAlerts
                  .slice(0, 2)
                  .map(
                    (a) =>
                      `${a.budget.categoryName}: ${
                        a.status === 'exceeded'
                          ? `เกินงบแล้ว (${a.percent.toFixed(0)}%)`
                          : `ใช้ไปแล้ว ${a.percent.toFixed(0)}%`
                      }`,
                  )
                  .join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('budgets')}
            className="px-4 py-2 rounded-xl bg-white border border-amber-300 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap self-start sm:self-center cursor-pointer min-h-[40px]"
          >
            ตรวจสอบงบประมาณ
          </button>
        </div>
      )}

      {/* 4 Primary Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Current Net Balance */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">ยอดเงินคงเหลือปัจจุบัน</span>
            <button
              type="button"
              onClick={() => setBalanceModalOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>ใส่ยอดเงิน</span>
            </button>
          </div>
          <div className="mt-3">
            <p
              className={`text-2xl font-bold font-numeric ${
                allTime.currentBalance >= 0 ? 'text-slate-900' : 'text-rose-600'
              }`}
            >
              {formatTHB(allTime.currentBalance)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {initialBalance !== 0
                ? `ยอดตั้งต้น ${formatTHB(initialBalance, false)} · ${transactions.length.toLocaleString('th-TH')} รายการ`
                : `คำนวณจากยอดสะสมทั้งหมด (${transactions.length.toLocaleString('th-TH')} รายการ)`}
            </p>
          </div>
        </div>

        {/* 2. Period Income */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              รายรับรวม ({periodMode === 'monthly' && anchorDateKey.slice(0, 7) === currentMonthKey ? 'เดือนนี้' : periodCaption})
            </span>
            <button
              type="button"
              onClick={() => onOpenNewTransaction('income')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>ใส่รายรับ</span>
            </button>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-emerald-600 font-numeric">
              +{formatTHB(analytics.income)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              เดือนนี้รวม {formatTHB(monthAnalytics.income, false)}
            </p>
          </div>
        </div>

        {/* 3. Period Expense */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              รายจ่ายรวม ({periodMode === 'monthly' && anchorDateKey.slice(0, 7) === currentMonthKey ? 'เดือนนี้' : periodCaption})
            </span>
            <button
              type="button"
              onClick={() => onOpenNewTransaction('expense')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>ใส่รายจ่าย</span>
            </button>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-rose-600 font-numeric">
              -{formatTHB(analytics.expense)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              เดือนนี้รวม {formatTHB(monthAnalytics.expense, false)}
            </p>
          </div>
        </div>

        {/* 4. Savings */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">ยอดเงินออม ({periodCaption})</span>
            <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <PiggyBank className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 space-y-2">
            <p
              className={`text-2xl font-bold font-numeric ${
                analytics.netSavings >= 0 ? 'text-blue-700' : 'text-rose-600'
              }`}
            >
              {formatTHB(analytics.netSavings)}
            </p>
            {savingsGoal > 0 ? (
              <div className="space-y-1">
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all"
                    style={{ width: `${savingsGoalPercent}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 font-numeric">
                  ออมเดือนนี้ {savingsGoalPercent.toFixed(0)}% ของเป้า {formatTHB(savingsGoal, false)}
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-500 font-numeric">
                อัตราการออม {analytics.savingsRate.toFixed(1)}%
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">เปรียบเทียบรายรับและรายจ่าย</h2>
              <p className="text-xs text-slate-500">{analytics.rangeLabel}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap cursor-pointer"
            >
              ดูรายงานละเอียด
            </button>
          </div>
          <IncomeExpenseBarChart series={analytics.barSeries} />
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">สัดส่วนค่าใช้จ่ายแยกหมวดหมู่</h2>
              <p className="text-xs text-slate-500">{analytics.rangeLabel}</p>
            </div>
          </div>
          <ExpenseDonutChart items={analytics.expenseSlices} totalExpense={analytics.expense} />
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">รายการธุรกรรมล่าสุด</h2>
            <p className="text-xs text-slate-500">คลิกที่รายการเพื่อดูรายละเอียด แก้ไข หรือดูใบเสร็จ</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap cursor-pointer px-2 py-1"
          >
            ดูทั้งหมด
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700">ยังไม่มีรายการธุรกรรมในสมุดบัญชีของคุณ</p>
            <p className="text-xs text-slate-500">เริ่มต้นบันทึกรายรับหรือรายจ่ายรายการแรกได้เลย</p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenNewTransaction('income')}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer min-h-[40px]"
              >
                + เพิ่มรายรับ
              </button>
              <button
                type="button"
                onClick={() => onOpenNewTransaction('expense')}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer min-h-[40px]"
              >
                + เพิ่มรายจ่าย
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentTransactions.map((tx) => {
              const isIncome = tx.type === 'income';
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onSelectTransaction(tx)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors text-left min-h-[64px] cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: tx.categoryColor }}
                    >
                      <CategoryIcon name={tx.categoryIcon} className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{tx.title}</p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5 truncate">
                        <span>{tx.categoryName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-numeric">{formatThaiDate(tx.dateKey, dateFormat)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-numeric">{tx.timeKey}</span>
                        {tx.hasReceipt && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5 text-blue-600">
                              <ImageIcon className="w-3 h-3" />
                              ใบเสร็จ
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`text-sm sm:text-base font-bold font-numeric shrink-0 ${
                      isIncome ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {isIncome ? '+' : '-'}
                    {formatTHB(tx.amount)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <BalanceModal
        open={balanceModalOpen}
        currentInitialBalance={initialBalance}
        transactionsNet={allTime.totalIncome - allTime.totalExpense}
        onClose={() => setBalanceModalOpen(false)}
      />
    </div>
  );
}
