import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Filter,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { useFinanceAuth } from '../contexts/AuthContext';
import {
  formatTHB,
  formatThaiDate,
  getCurrentMonthKey,
  getTodayDateKey,
} from '../lib/thaiFormat';
import type { Transaction, TransactionType } from '../types/finance';

interface TransactionsViewProps {
  onSelectTransaction: (tx: Transaction) => void;
  onOpenNewTransaction: (type: TransactionType) => void;
}

type SortMode = 'newest' | 'oldest' | 'amount_desc';

export function TransactionsView({
  onSelectTransaction,
  onOpenNewTransaction,
}: TransactionsViewProps) {
  const { transactions, categories, profile, hasMoreTx, loadMoreTransactions } = useFinanceAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [showFilters, setShowFilters] = useState(false);

  const dateFormat = profile?.dateFormat || 'thai_be';

  const filteredCategories = useMemo(() => {
    if (typeFilter === 'all') return categories;
    return categories.filter((c) => c.type === typeFilter);
  }, [categories, typeFilter]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
      if (startDate && tx.dateKey < startDate) return false;
      if (endDate && tx.dateKey > endDate) return false;
      if (q) {
        const hay = `${tx.title} ${tx.note} ${tx.categoryName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortMode === 'oldest') {
      return [...list].sort((a, b) => a.occurredAtMs - b.occurredAtMs);
    }
    if (sortMode === 'amount_desc') {
      return [...list].sort((a, b) => b.amount - a.amount);
    }
    return [...list].sort((a, b) => b.occurredAtMs - a.occurredAtMs);
  }, [transactions, searchQuery, typeFilter, categoryFilter, startDate, endDate, sortMode]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filteredTransactions) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [filteredTransactions]);

  const applyPresetRange = (preset: 'all' | 'today' | 'month') => {
    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'today') {
      const today = getTodayDateKey();
      setStartDate(today);
      setEndDate(today);
    } else {
      const mk = getCurrentMonthKey();
      setStartDate(`${mk}-01`);
      setEndDate(`${mk}-31`);
    }
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setStartDate('');
    setEndDate('');
    setSortMode('newest');
  };

  const hasActiveFilter =
    Boolean(searchQuery) ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    Boolean(startDate) ||
    Boolean(endDate);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">รายการและประวัติธุรกรรม</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            ค้นหา กรองตามวันที่ หมวดหมู่ และแก้ไขรายการย้อนหลัง
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenNewTransaction('income')}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>รายรับ</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenNewTransaction('expense')}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>รายจ่าย</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Panel */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาตามชื่อรายการ หมายเหตุ หรือหมวดหมู่..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white min-h-[44px]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`px-3.5 py-2.5 rounded-xl border text-sm font-medium inline-flex items-center gap-2 min-h-[44px] cursor-pointer whitespace-nowrap ${
                showFilters || hasActiveFilter
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Filter className="w-4 h-4" />
              <span>ตัวกรอง</span>
            </button>

            <div className="relative">
              <ArrowDownUp className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label="เรียงลำดับรายการ"
                className="pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px] cursor-pointer"
              >
                <option value="newest">ใหม่ไปเก่า</option>
                <option value="oldest">เก่าไปใหม่</option>
                <option value="amount_desc">ยอดเงินสูงสุด</option>
              </select>
            </div>
          </div>
        </div>

        {/* Type Segmented Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'income', label: 'รายรับ' },
                { id: 'expense', label: 'รายจ่าย' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setTypeFilter(opt.id);
                  setCategoryFilter('all');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  typeFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyPresetRange('today')}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              วันนี้
            </button>
            <button
              type="button"
              onClick={() => applyPresetRange('month')}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              เดือนนี้
            </button>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-blue-600 hover:bg-blue-50 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ล้างตัวกรอง</span>
              </button>
            )}
          </div>
        </div>

        {/* Expanded Filter Controls */}
        {showFilters && (
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="filter-cat" className="block text-xs font-medium text-slate-600 mb-1">
                หมวดหมู่
              </label>
              <select
                id="filter-cat"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[42px]"
              >
                <option value="all">ทุกหมวดหมู่</option>
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.type === 'income' ? 'รายรับ' : 'รายจ่าย'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-start" className="block text-xs font-medium text-slate-600 mb-1">
                ตั้งแต่วันที่
              </label>
              <input
                id="filter-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-numeric bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[42px]"
              />
            </div>

            <div>
              <label htmlFor="filter-end" className="block text-xs font-medium text-slate-600 mb-1">
                ถึงวันที่
              </label>
              <input
                id="filter-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-numeric bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[42px]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Filtered Summary Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
        <span className="text-slate-600 font-numeric">
          พบทั้งหมด <strong className="text-slate-900">{filteredTransactions.length}</strong> รายการ
        </span>
        <div className="flex flex-wrap items-center gap-3 font-numeric">
          <span className="text-emerald-700 font-semibold">
            รายรับ +{formatTHB(summary.income)}
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="text-rose-600 font-semibold">
            รายจ่าย -{formatTHB(summary.expense)}
          </span>
        </div>
      </div>

      {/* Transactions List */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">ไม่พบรายการที่ตรงกับเงื่อนไข</p>
            <p className="text-xs text-slate-500">
              ลองปรับคำค้นหาหรือล้างตัวกรองเพื่อดูรายการทั้งหมด
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredTransactions.map((tx) => {
              const isIncome = tx.type === 'income';
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onSelectTransaction(tx)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors text-left min-h-[68px] cursor-pointer"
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
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mt-0.5">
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
                      {tx.note && (
                        <p className="text-xs text-slate-400 truncate mt-0.5 max-w-md">{tx.note}</p>
                      )}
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

        {hasMoreTx && (
          <div className="p-4 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={loadMoreTransactions}
              className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer min-h-[40px]"
            >
              โหลดรายการเก่าเพิ่มเติม
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
