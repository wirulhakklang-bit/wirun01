import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { ExpenseDonutChart, IncomeExpenseBarChart } from '../components/FinanceCharts';
import { useFinanceAuth } from '../contexts/AuthContext';
import { computePeriodAnalytics } from '../lib/analytics';
import { exportReportToExcel, exportReportToPDF } from '../lib/exportReport';
import { formatTHB, getTodayDateKey, shiftAnchorDate } from '../lib/thaiFormat';
import type { NavTab, PeriodMode } from '../types/finance';

interface ReportsViewProps {
  onNavigate: (tab: NavTab) => void;
}

const REPORT_MODES: { id: PeriodMode; label: string }[] = [
  { id: 'daily', label: 'รายวัน' },
  { id: 'monthly', label: 'รายเดือน' },
  { id: 'yearly', label: 'รายปี' },
];

export function ReportsView({ onNavigate }: ReportsViewProps) {
  const { transactions, profile } = useFinanceAuth();
  const [mode, setMode] = useState<PeriodMode>('monthly');
  const [anchorDateKey, setAnchorDateKey] = useState<string>(getTodayDateKey());
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const dateFormat = profile?.dateFormat || 'thai_be';

  const analytics = useMemo(
    () => computePeriodAnalytics(transactions, anchorDateKey, mode, dateFormat),
    [transactions, anchorDateKey, mode, dateFormat],
  );

  const handleExportExcel = () => {
    setExportMessage(null);
    exportReportToExcel({
      periodLabel: analytics.rangeLabel,
      dateFormat,
      totalIncome: analytics.income,
      totalExpense: analytics.expense,
      netBalance: analytics.netSavings,
      savingsRate: analytics.savingsRate,
      topExpenseCategories: analytics.expenseSlices,
      transactions: analytics.filtered,
      fileNameBase: `รายงานการเงิน_${anchorDateKey}`,
    });
    setExportMessage('ส่งออกไฟล์ Excel (.xlsx) เรียบร้อยแล้ว');
  };

  const handleExportPDF = async () => {
    setExportMessage(null);
    setExportingPdf(true);
    try {
      await exportReportToPDF({
        periodLabel: analytics.rangeLabel,
        dateFormat,
        totalIncome: analytics.income,
        totalExpense: analytics.expense,
        netBalance: analytics.netSavings,
        savingsRate: analytics.savingsRate,
        topExpenseCategories: analytics.expenseSlices,
        transactions: analytics.filtered,
        fileNameBase: `รายงานการเงิน_${anchorDateKey}`,
      });
      setExportMessage('ส่งออกไฟล์ PDF (.pdf) เรียบร้อยแล้ว');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Switch to Budgets for mobile */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">รายงานทางการเงิน</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            วิเคราะห์รายรับ-รายจ่าย จัดอันดับหมวดหมู่ และส่งออกรายงาน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('budgets')}
            className="lg:hidden min-h-[42px] px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            จัดการงบประมาณ
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>ส่งออก Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exportingPdf}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {exportingPdf ? <Download className="w-4 h-4 animate-bounce" /> : <FileText className="w-4 h-4" />}
            <span>{exportingPdf ? 'กำลังสร้าง PDF...' : 'ส่งออก PDF'}</span>
          </button>
        </div>
      </div>

      {exportMessage && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
          {exportMessage}
        </div>
      )}

      {/* Period Selector */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
          {REPORT_MODES.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[36px] ${
                mode === tab.id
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
            onClick={() => setAnchorDateKey((d) => shiftAnchorDate(d, mode, -1))}
            className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
            aria-label="ช่วงก่อนหน้า"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold text-slate-800 px-2 min-w-[140px] text-center">
            {analytics.rangeLabel}
          </span>
          <button
            type="button"
            onClick={() => setAnchorDateKey((d) => shiftAnchorDate(d, mode, 1))}
            className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
            aria-label="ช่วงถัดไป"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">รายรับรวม</p>
          <p className="text-xl font-bold text-emerald-600 font-numeric mt-1">
            +{formatTHB(analytics.income)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">รายจ่ายรวม</p>
          <p className="text-xl font-bold text-rose-600 font-numeric mt-1">
            -{formatTHB(analytics.expense)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">เงินคงเหลือสุทธิ</p>
          <p
            className={`text-xl font-bold font-numeric mt-1 ${
              analytics.netSavings >= 0 ? 'text-blue-700' : 'text-rose-600'
            }`}
          >
            {formatTHB(analytics.netSavings)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">อัตราการออม</p>
          <p className="text-xl font-bold text-slate-900 font-numeric mt-1">
            {analytics.savingsRate.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">กราฟแท่งเปรียบเทียบรายรับและรายจ่าย</h2>
          <IncomeExpenseBarChart series={analytics.barSeries} />
        </div>
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">กราฟวงกลมสัดส่วนค่าใช้จ่าย</h2>
          <ExpenseDonutChart items={analytics.expenseSlices} totalExpense={analytics.expense} />
        </div>
      </div>

      {/* Top Spending Categories Ranking */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">อันดับหมวดหมู่ที่ใช้จ่ายมากที่สุด</h2>
          <p className="text-xs text-slate-500 mt-0.5">{analytics.rangeLabel}</p>
        </div>

        {analytics.expenseSlices.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            ยังไม่มีรายการรายจ่ายในช่วงเวลานี้
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {analytics.expenseSlices.map((cat, idx) => (
              <div key={cat.categoryId} className="px-5 py-4 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-xs font-bold text-slate-400 font-numeric">
                      {idx + 1}.
                    </span>
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="text-sm font-semibold text-slate-900 truncate">{cat.name}</span>
                    <span className="text-xs text-slate-400 font-numeric">({cat.count} รายการ)</span>
                  </div>
                  <div className="text-right font-numeric shrink-0">
                    <span className="text-sm font-bold text-slate-900">{formatTHB(cat.amount)}</span>
                    <span className="text-xs text-slate-500 ml-2">{cat.percent.toFixed(1)}%</span>
                  </div>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${Math.min(100, cat.percent)}%`, backgroundColor: cat.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
