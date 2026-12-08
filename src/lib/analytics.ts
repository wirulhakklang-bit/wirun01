import type { BarSeriesPoint, CategorySlice } from '../components/FinanceCharts';
import type { Budget, PeriodMode, ThaiDateFormat, Transaction } from '../types/finance';
import { getDayShortName, getMonthShortName, getPeriodRange, toDateKey } from './thaiFormat';

export function computeAllTimeTotals(transactions: Transaction[], initialBalance = 0) {
  let totalIncome = 0;
  let totalExpense = 0;
  for (const tx of transactions) {
    if (tx.type === 'income') totalIncome += tx.amount;
    else totalExpense += tx.amount;
  }
  return {
    initialBalance,
    totalIncome,
    totalExpense,
    currentBalance: initialBalance + totalIncome - totalExpense,
  };
}

export interface PeriodAnalytics {
  rangeLabel: string;
  monthKey: string;
  filtered: Transaction[];
  income: number;
  expense: number;
  netSavings: number;
  savingsRate: number;
  barSeries: BarSeriesPoint[];
  expenseSlices: CategorySlice[];
}

export function computePeriodAnalytics(
  transactions: Transaction[],
  anchorDateKey: string,
  mode: PeriodMode,
  dateFormat: ThaiDateFormat,
): PeriodAnalytics {
  const range = getPeriodRange(anchorDateKey, mode, dateFormat);
  const filtered = transactions.filter(
    (tx) => tx.dateKey >= range.startDateKey && tx.dateKey <= range.endDateKey,
  );

  let income = 0;
  let expense = 0;
  const catMap = new Map<
    string,
    { categoryId: string; name: string; color: string; amount: number; count: number }
  >();

  for (const tx of filtered) {
    if (tx.type === 'income') {
      income += tx.amount;
    } else {
      expense += tx.amount;
      const existing = catMap.get(tx.categoryId);
      if (existing) {
        existing.amount += tx.amount;
        existing.count += 1;
      } else {
        catMap.set(tx.categoryId, {
          categoryId: tx.categoryId,
          name: tx.categoryName,
          color: tx.categoryColor,
          amount: tx.amount,
          count: 1,
        });
      }
    }
  }

  const netSavings = income - expense;
  const savingsRate = income > 0 ? Math.max(-100, Math.min(100, (netSavings / income) * 100)) : 0;

  const expenseSlices: CategorySlice[] = Array.from(catMap.values())
    .sort((a, b) => b.amount - a.amount)
    .map((item) => ({
      ...item,
      percent: expense > 0 ? (item.amount / expense) * 100 : 0,
    }));

  const barSeries = buildBarSeries(filtered, range.startDateKey, range.endDateKey, mode);

  return {
    rangeLabel: range.label,
    monthKey: range.monthKey,
    filtered,
    income,
    expense,
    netSavings,
    savingsRate,
    barSeries,
    expenseSlices,
  };
}

function buildBarSeries(
  filtered: Transaction[],
  startDateKey: string,
  endDateKey: string,
  mode: PeriodMode,
): BarSeriesPoint[] {
  if (mode === 'daily') {
    // 6 4-hour buckets
    const buckets: BarSeriesPoint[] = [
      { label: '00-04', income: 0, expense: 0 },
      { label: '04-08', income: 0, expense: 0 },
      { label: '08-12', income: 0, expense: 0 },
      { label: '12-16', income: 0, expense: 0 },
      { label: '16-20', income: 0, expense: 0 },
      { label: '20-24', income: 0, expense: 0 },
    ];
    for (const tx of filtered) {
      const hour = Number(tx.timeKey.split(':')[0]) || 0;
      const idx = Math.min(5, Math.max(0, Math.floor(hour / 4)));
      if (tx.type === 'income') buckets[idx].income += tx.amount;
      else buckets[idx].expense += tx.amount;
    }
    return buckets;
  }

  if (mode === 'weekly') {
    const [sy, sm, sd] = startDateKey.split('-').map(Number);
    const start = new Date(sy, sm - 1, sd);
    const buckets: (BarSeriesPoint & { dateKey: string })[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const dk = toDateKey(d);
      buckets.push({
        dateKey: dk,
        label: `${getDayShortName(d.getDay())} ${d.getDate()}`,
        income: 0,
        expense: 0,
      });
    }
    const map = new Map(buckets.map((b) => [b.dateKey, b]));
    for (const tx of filtered) {
      const b = map.get(tx.dateKey);
      if (b) {
        if (tx.type === 'income') b.income += tx.amount;
        else b.expense += tx.amount;
      }
    }
    return buckets.map(({ label, income, expense }) => ({ label, income, expense }));
  }

  if (mode === 'monthly') {
    // Group into 5 clean date buckets inside the month (1-7, 8-14, 15-21, 22-28, 29-สิ้นเดือน)
    const endDay = Number(endDateKey.split('-')[2]) || 30;
    const buckets: BarSeriesPoint[] = [
      { label: '1–7', income: 0, expense: 0 },
      { label: '8–14', income: 0, expense: 0 },
      { label: '15–21', income: 0, expense: 0 },
      { label: '22–28', income: 0, expense: 0 },
    ];
    if (endDay > 28) {
      buckets.push({ label: `29–${endDay}`, income: 0, expense: 0 });
    }
    for (const tx of filtered) {
      const day = Number(tx.dateKey.split('-')[2]) || 1;
      const idx = Math.min(buckets.length - 1, Math.floor((day - 1) / 7));
      if (tx.type === 'income') buckets[idx].income += tx.amount;
      else buckets[idx].expense += tx.amount;
    }
    return buckets;
  }

  // Yearly: 12 Thai months
  const buckets: BarSeriesPoint[] = Array.from({ length: 12 }, (_, idx) => ({
    label: getMonthShortName(idx),
    income: 0,
    expense: 0,
  }));
  for (const tx of filtered) {
    const monthIdx = (Number(tx.dateKey.split('-')[1]) || 1) - 1;
    if (buckets[monthIdx]) {
      if (tx.type === 'income') buckets[monthIdx].income += tx.amount;
      else buckets[monthIdx].expense += tx.amount;
    }
  }
  return buckets;
}

export interface BudgetStatusItem {
  budget: Budget;
  spent: number;
  remaining: number;
  percent: number;
  status: 'normal' | 'warning' | 'exceeded';
}

export function computeBudgetStatuses(
  budgets: Budget[],
  transactions: Transaction[],
  monthKey: string,
): BudgetStatusItem[] {
  const monthBudgets = budgets.filter((b) => b.monthKey === monthKey);
  if (monthBudgets.length === 0) return [];

  const monthExpenses = transactions.filter(
    (tx) => tx.type === 'expense' && tx.dateKey.startsWith(monthKey),
  );

  const totalMonthExpense = monthExpenses.reduce((sum, tx) => sum + tx.amount, 0);
  const byCategory = new Map<string, number>();
  for (const tx of monthExpenses) {
    byCategory.set(tx.categoryId, (byCategory.get(tx.categoryId) || 0) + tx.amount);
  }

  return monthBudgets
    .map((budget) => {
      const spent =
        budget.categoryId === 'overall'
          ? totalMonthExpense
          : byCategory.get(budget.categoryId) || 0;
      const remaining = budget.limitAmount - spent;
      const percent = budget.limitAmount > 0 ? (spent / budget.limitAmount) * 100 : 0;
      let status: 'normal' | 'warning' | 'exceeded' = 'normal';
      if (percent > 100) status = 'exceeded';
      else if (percent >= 80) status = 'warning';

      return {
        budget,
        spent,
        remaining,
        percent,
        status,
      };
    })
    .sort((a, b) => {
      if (a.budget.categoryId === 'overall') return -1;
      if (b.budget.categoryId === 'overall') return 1;
      return b.percent - a.percent;
    });
}
