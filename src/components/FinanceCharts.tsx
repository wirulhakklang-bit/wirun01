import { useState } from 'react';
import { BarChart3, PieChart } from 'lucide-react';
import { formatCompactTHB, formatTHB } from '../lib/thaiFormat';

export interface BarSeriesPoint {
  label: string;
  income: number;
  expense: number;
}

export interface CategorySlice {
  categoryId: string;
  name: string;
  color: string;
  amount: number;
  percent: number;
  count: number;
}

export function IncomeExpenseBarChart({ series }: { series: BarSeriesPoint[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const hasData = series.some((s) => s.income > 0 || s.expense > 0);
  if (!hasData) {
    return (
      <div className="h-64 flex flex-col items-center justify-center text-center px-4">
        <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
          <BarChart3 className="w-5 h-5" />
        </div>
        <p className="text-sm font-medium text-slate-700">ยังไม่มีข้อมูลเปรียบเทียบในช่วงนี้</p>
        <p className="text-xs text-slate-500 mt-1">บันทึกรายรับหรือรายจ่ายเพื่อดูแนวโน้มทางการเงินของคุณ</p>
      </div>
    );
  }

  const maxVal = Math.max(
    100,
    ...series.map((s) => Math.max(s.income, s.expense)),
  );
  // Nice rounded top tick
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const niceMax = Math.ceil(maxVal / magnitude) * magnitude;

  const width = 640;
  const height = 240;
  const padLeft = 58;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const slotW = plotW / Math.max(1, series.length);
  const barW = Math.min(18, Math.max(6, slotW * 0.28));
  const gap = Math.max(3, barW * 0.25);

  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const activePoint = activeIndex !== null ? series[activeIndex] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 min-h-[28px]">
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />
            รายรับ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
            รายจ่าย
          </span>
        </div>

        {activePoint ? (
          <div className="text-xs text-slate-700 font-numeric flex items-center gap-2">
            <span className="font-medium text-slate-900">{activePoint.label}</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-emerald-700 font-semibold">+{formatTHB(activePoint.income, false)}</span>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <span className="text-rose-600 font-semibold">-{formatTHB(activePoint.expense, false)}</span>
          </div>
        ) : (
          <span className="text-xs text-slate-400">แตะหรือชี้ที่แท่งกราฟเพื่อดูยอดละเอียด</span>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[440px] h-auto select-none"
          role="img"
          aria-label="กราฟแท่งเปรียบเทียบรายรับและรายจ่าย"
        >
          {ticks.map((ratio) => {
            const y = padTop + plotH * (1 - ratio);
            const val = niceMax * ratio;
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={ratio === 0 ? '#CBD5E1' : '#E2E8F0'}
                  strokeDasharray={ratio === 0 ? undefined : '4 4'}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono-num"
                >
                  {ratio === 0 ? '฿0' : formatCompactTHB(val)}
                </text>
              </g>
            );
          })}

          {series.map((point, idx) => {
            const cx = padLeft + slotW * idx + slotW / 2;
            const incH = (point.income / niceMax) * plotH;
            const expH = (point.expense / niceMax) * plotH;
            const incY = padTop + plotH - incH;
            const expY = padTop + plotH - expH;
            const isHovered = activeIndex === idx;

            return (
              <g
                key={`${point.label}-${idx}`}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onClick={() => setActiveIndex(isHovered ? null : idx)}
              >
                <rect
                  x={padLeft + slotW * idx + 2}
                  y={padTop}
                  width={Math.max(10, slotW - 4)}
                  height={plotH}
                  rx={6}
                  fill={isHovered ? '#F1F5F9' : 'transparent'}
                />
                {/* Income Bar */}
                <rect
                  x={cx - barW - gap / 2}
                  y={point.income > 0 ? Math.min(incY, padTop + plotH - 3) : padTop + plotH}
                  width={barW}
                  height={point.income > 0 ? Math.max(3, incH) : 0}
                  rx={3}
                  fill={isHovered ? '#15803D' : '#16A34A'}
                />
                {/* Expense Bar */}
                <rect
                  x={cx + gap / 2}
                  y={point.expense > 0 ? Math.min(expY, padTop + plotH - 3) : padTop + plotH}
                  width={barW}
                  height={point.expense > 0 ? Math.max(3, expH) : 0}
                  rx={3}
                  fill={isHovered ? '#E11D48' : '#F43F5E'}
                />
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[10px] ${isHovered ? 'fill-slate-900 font-semibold' : 'fill-slate-500'}`}
                >
                  {point.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function ExpenseDonutChart({
  items,
  totalExpense,
}: {
  items: CategorySlice[];
  totalExpense: number;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (items.length === 0 || totalExpense <= 0) {
    return (
      <div className="h-64 flex flex-col items-center justify-center text-center px-4">
        <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
          <PieChart className="w-5 h-5" />
        </div>
        <p className="text-sm font-medium text-slate-700">ยังไม่มีรายการรายจ่ายในช่วงนี้</p>
        <p className="text-xs text-slate-500 mt-1">เมื่อบันทึกรายจ่าย ระบบจะสรุปสัดส่วนแต่ละหมวดหมู่อัตโนมัติ</p>
      </div>
    );
  }

  const size = 180;
  const strokeWidth = 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPercent = 0;
  const activeSlice = items.find((i) => i.categoryId === hoveredId) || null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0 w-[180px] h-[180px]">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#F1F5F9"
            strokeWidth={strokeWidth}
          />
          {items.map((item) => {
            const fraction = Math.max(0, item.percent / 100);
            const dashLength = fraction * circumference;
            const dashOffset = -accumulatedPercent * circumference;
            accumulatedPercent += fraction;
            const isActive = hoveredId === item.categoryId;

            return (
              <circle
                key={item.categoryId}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={item.color}
                strokeWidth={isActive ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="cursor-pointer transition-all duration-150"
                opacity={hoveredId && !isActive ? 0.45 : 1}
                onMouseEnter={() => setHoveredId(item.categoryId)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => setHoveredId(isActive ? null : item.categoryId)}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
          <span className="text-[11px] text-slate-500 truncate max-w-[110px]">
            {activeSlice ? activeSlice.name : 'รายจ่ายรวม'}
          </span>
          <span className="text-base font-bold text-slate-900 font-numeric mt-0.5">
            {formatCompactTHB(activeSlice ? activeSlice.amount : totalExpense)}
          </span>
          {activeSlice && (
            <span className="text-[11px] font-medium text-slate-600 font-numeric">
              {activeSlice.percent.toFixed(1)}%
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 w-full space-y-2 max-h-[210px] overflow-y-auto pr-1">
        {items.map((item) => {
          const isActive = hoveredId === item.categoryId;
          return (
            <button
              key={item.categoryId}
              type="button"
              onMouseEnter={() => setHoveredId(item.categoryId)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => setHoveredId(isActive ? null : item.categoryId)}
              className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-left transition-colors min-h-[40px] ${
                isActive ? 'bg-slate-100' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-sm font-medium text-slate-800 truncate">
                  {item.name}
                </span>
                <span className="text-xs text-slate-400 shrink-0 font-numeric">
                  ({item.count})
                </span>
              </div>
              <div className="text-right shrink-0 font-numeric">
                <span className="text-sm font-semibold text-slate-900">
                  {formatTHB(item.amount, false)}
                </span>
                <span className="text-xs text-slate-500 ml-1.5">
                  {item.percent.toFixed(0)}%
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
