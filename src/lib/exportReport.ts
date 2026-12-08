import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import type { Budget, Category, ThaiDateFormat, Transaction, UserProfile } from '../types/finance';
import { formatTHB, formatThaiDate } from './thaiFormat';

interface ReportExportInput {
  periodLabel: string;
  dateFormat: ThaiDateFormat;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  savingsRate: number;
  topExpenseCategories: {
    name: string;
    amount: number;
    percent: number;
    count: number;
    color: string;
  }[];
  transactions: Transaction[];
  fileNameBase: string;
}

export function exportReportToExcel(input: ReportExportInput): void {
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    ['รายงานทางการเงินส่วนบุคคล - สมุดเงิน'],
    ['ช่วงเวลา', input.periodLabel],
    ['สกุลเงิน', 'บาทไทย (THB)'],
    [],
    ['หัวข้อสรุป', 'จำนวนเงิน (บาท)'],
    ['รายรับรวม', input.totalIncome],
    ['รายจ่ายรวม', input.totalExpense],
    ['ยอดคงเหลือสุทธิ', input.netBalance],
    ['อัตราการออม (%)', Number(input.savingsRate.toFixed(2))],
    [],
    ['อันดับหมวดหมู่ที่ใช้จ่ายมากที่สุด', 'จำนวนรายการ', 'ยอดใช้จ่าย (บาท)', 'สัดส่วน (%)'],
    ...input.topExpenseCategories.map((c, idx) => [
      `${idx + 1}. ${c.name}`,
      c.count,
      c.amount,
      Number(c.percent.toFixed(1)),
    ]),
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 36 }, { wch: 16 }, { wch: 20 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'สรุปรายงาน');

  const txHeader = ['วันที่', 'เวลา', 'ประเภท', 'หมวดหมู่', 'ชื่อรายการ', 'จำนวนเงิน (บาท)', 'หมายเหตุ'];
  const txRows = input.transactions.map((tx) => [
    formatThaiDate(tx.dateKey, input.dateFormat, false),
    tx.timeKey,
    tx.type === 'income' ? 'รายรับ' : 'รายจ่าย',
    tx.categoryName,
    tx.title,
    tx.type === 'income' ? tx.amount : -tx.amount,
    tx.note || '-',
  ]);

  const wsTx = XLSX.utils.aoa_to_sheet([txHeader, ...txRows]);
  wsTx['!cols'] = [
    { wch: 16 },
    { wch: 8 },
    { wch: 10 },
    { wch: 18 },
    { wch: 28 },
    { wch: 16 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTx, 'รายการธุรกรรม');

  XLSX.writeFile(wb, `${input.fileNameBase}.xlsx`);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export async function exportReportToPDF(input: ReportExportInput): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const pageW = 1190; // A4 portrait at ~144 DPI
  const pageH = 1684;
  const margin = 64;
  const contentW = pageW - margin * 2;
  const fontStack = '"IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';

  const pages: HTMLCanvasElement[] = [];

  const createPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = pageW;
    canvas.height = pageH;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pageW, pageH);
    pages.push(canvas);
    return ctx;
  };

  let ctx = createPage();
  let y = margin;

  // Header
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 32px ${fontStack}`;
  ctx.fillText('สมุดเงิน · รายงานทางการเงินส่วนบุคคล', margin, y + 32);

  ctx.fillStyle = '#475569';
  ctx.font = `500 20px ${fontStack}`;
  ctx.fillText(`ช่วงเวลา: ${input.periodLabel}`, margin, y + 68);

  const generatedStr = `สร้างเมื่อ: ${new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = `400 18px ${fontStack}`;
  ctx.fillText(generatedStr, pageW - margin, y + 32);
  ctx.textAlign = 'left';

  y += 96;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margin, y);
  ctx.lineTo(pageW - margin, y);
  ctx.stroke();
  y += 28;

  // KPI Boxes (4 columns)
  const kpis = [
    { label: 'รายรับรวม', val: formatTHB(input.totalIncome), bg: '#ECFDF5', border: '#A7F3D0', fg: '#15803D' },
    { label: 'รายจ่ายรวม', val: formatTHB(input.totalExpense), bg: '#FFF1F2', border: '#FECDD3', fg: '#BE123C' },
    { label: 'เงินคงเหลือสุทธิ', val: formatTHB(input.netBalance), bg: '#EFF6FF', border: '#BFDBFE', fg: '#1D4ED8' },
    { label: 'อัตราการออม', val: `${input.savingsRate.toFixed(1)}%`, bg: '#F8FAFC', border: '#E2E8F0', fg: '#0F172A' },
  ];

  const boxGap = 16;
  const boxW = (contentW - boxGap * 3) / 4;
  kpis.forEach((k, i) => {
    const bx = margin + i * (boxW + boxGap);
    drawRoundedRect(ctx, bx, y, boxW, 102, 16, k.bg, k.border);
    ctx.fillStyle = '#475569';
    ctx.font = `500 17px ${fontStack}`;
    ctx.fillText(k.label, bx + 18, y + 36);
    ctx.fillStyle = k.fg;
    ctx.font = `700 22px ${fontStack}`;
    ctx.fillText(k.val, bx + 18, y + 76, boxW - 36);
  });

  y += 136;

  // Top Spending Categories
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 22px ${fontStack}`;
  ctx.fillText('อันดับหมวดหมู่ที่ใช้จ่ายมากที่สุด', margin, y + 22);
  y += 40;

  if (input.topExpenseCategories.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = `400 18px ${fontStack}`;
    ctx.fillText('ไม่มีรายการรายจ่ายในช่วงเวลานี้', margin, y + 20);
    y += 44;
  } else {
    const topItems = input.topExpenseCategories.slice(0, 8);
    topItems.forEach((cat, idx) => {
      drawRoundedRect(ctx, margin, y, contentW, 44, 10, idx % 2 === 0 ? '#F8FAFC' : '#FFFFFF', '#F1F5F9');
      ctx.fillStyle = cat.color;
      ctx.beginPath();
      ctx.arc(margin + 22, y + 22, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.font = `600 18px ${fontStack}`;
      ctx.fillText(`${idx + 1}. ${cat.name}`, margin + 42, y + 28, 380);

      ctx.fillStyle = '#64748B';
      ctx.font = `400 17px ${fontStack}`;
      ctx.fillText(`${cat.count} รายการ`, margin + 460, y + 28);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#0F172A';
      ctx.font = `600 18px ${fontStack}`;
      ctx.fillText(`${formatTHB(cat.amount)} (${cat.percent.toFixed(1)}%)`, pageW - margin - 18, y + 28);
      ctx.textAlign = 'left';

      y += 50;
    });
    y += 20;
  }

  // Transactions Table Header
  const drawTableHeader = () => {
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 22px ${fontStack}`;
    ctx.fillText(`รายการธุรกรรม (${input.transactions.length} รายการ)`, margin, y + 22);
    y += 42;

    drawRoundedRect(ctx, margin, y, contentW, 42, 8, '#F1F5F9');
    ctx.fillStyle = '#334155';
    ctx.font = `600 16px ${fontStack}`;
    ctx.fillText('วันที่/เวลา', margin + 14, y + 27);
    ctx.fillText('หมวดหมู่', margin + 190, y + 27);
    ctx.fillText('รายการ', margin + 370, y + 27);
    ctx.textAlign = 'right';
    ctx.fillText('จำนวนเงิน', pageW - margin - 14, y + 27);
    ctx.textAlign = 'left';
    y += 48;
  };

  drawTableHeader();

  for (let i = 0; i < input.transactions.length; i++) {
    if (y > pageH - margin - 60) {
      ctx = createPage();
      y = margin;
      drawTableHeader();
    }

    const tx = input.transactions[i];
    if (i % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(margin, y, contentW, 42);
    }

    ctx.fillStyle = '#475569';
    ctx.font = `400 16px ${fontStack}`;
    ctx.fillText(`${formatThaiDate(tx.dateKey, input.dateFormat, false)} ${tx.timeKey}`, margin + 14, y + 27, 165);

    ctx.fillStyle = '#334155';
    ctx.font = `500 16px ${fontStack}`;
    ctx.fillText(tx.categoryName, margin + 190, y + 27, 165);

    ctx.fillStyle = '#0F172A';
    ctx.font = `500 16px ${fontStack}`;
    ctx.fillText(tx.title, margin + 370, y + 27, 460);

    ctx.textAlign = 'right';
    ctx.fillStyle = tx.type === 'income' ? '#15803D' : '#BE123C';
    ctx.font = `600 17px ${fontStack}`;
    const prefix = tx.type === 'income' ? '+' : '-';
    ctx.fillText(`${prefix}${formatTHB(tx.amount)}`, pageW - margin - 14, y + 27);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(margin, y + 42);
    ctx.lineTo(pageW - margin, y + 42);
    ctx.stroke();

    y += 42;
  }

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  pages.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = canvas.toDataURL('image/png');
    pdf.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH);
  });

  pdf.save(`${input.fileNameBase}.pdf`);
}

export function exportFullBackupJson(params: {
  profile: UserProfile | null;
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
}): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'สมุดเงิน',
    profile: params.profile,
    categories: params.categories,
    transactions: params.transactions,
    budgets: params.budgets,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `samutngern_backup_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
