import type { PeriodMode, ThaiDateFormat } from '../types/finance';

const THAI_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];

const THAI_MONTHS_FULL = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
];

const THAI_DAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

export function formatTHB(amount: number, showDecimals = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

export function formatCompactTHB(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}฿${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 10_000) {
    return `${sign}฿${(abs / 1_000).toFixed(1)}K`;
  }
  return formatTHB(amount, false);
}

export function getTodayDateKey(): string {
  const d = new Date();
  return toDateKey(d);
}

export function getNowTimeKey(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getCurrentMonthKey(): string {
  return getTodayDateKey().slice(0, 7);
}

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateKeyTimeKey(dateKey: string, timeKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = timeKey.split(':').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  return dt.getTime();
}

export function formatThaiDate(dateKey: string, format: ThaiDateFormat = 'thai_be', fullMonth = false): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateKey;
  const [y, m, d] = parts;
  const monthNames = fullMonth ? THAI_MONTHS_FULL : THAI_MONTHS_SHORT;
  const monthLabel = monthNames[(m - 1 + 12) % 12] || '';
  const displayYear = format === 'thai_be' ? y + 543 : y;
  return `${d} ${monthLabel} ${displayYear}`;
}

export function formatThaiMonth(monthKey: string, format: ThaiDateFormat = 'thai_be', full = true): string {
  const parts = monthKey.split('-').map(Number);
  if (parts.length !== 2 || parts.some(Number.isNaN)) return monthKey;
  const [y, m] = parts;
  const monthNames = full ? THAI_MONTHS_FULL : THAI_MONTHS_SHORT;
  const monthLabel = monthNames[(m - 1 + 12) % 12] || '';
  const displayYear = format === 'thai_be' ? y + 543 : y;
  return `${monthLabel} ${displayYear}`;
}

export function formatThaiYear(year: number, format: ThaiDateFormat = 'thai_be'): string {
  return format === 'thai_be' ? `พ.ศ. ${year + 543}` : `ค.ศ. ${year}`;
}

export function getMonthShortName(monthIndexZeroBased: number): string {
  return THAI_MONTHS_SHORT[monthIndexZeroBased] || '';
}

export function getDayShortName(dayOfWeekZeroBased: number): string {
  return THAI_DAYS_SHORT[dayOfWeekZeroBased] || '';
}

export function shiftAnchorDate(anchorDateKey: string, mode: PeriodMode, delta: number): string {
  const [y, m, d] = anchorDateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (mode === 'daily') {
    dt.setDate(dt.getDate() + delta);
  } else if (mode === 'weekly') {
    dt.setDate(dt.getDate() + delta * 7);
  } else if (mode === 'monthly') {
    dt.setMonth(dt.getMonth() + delta);
  } else {
    dt.setFullYear(dt.getFullYear() + delta);
  }
  return toDateKey(dt);
}

export interface PeriodRange {
  startDateKey: string;
  endDateKey: string;
  label: string;
  monthKey: string;
  year: number;
}

export function getPeriodRange(
  anchorDateKey: string,
  mode: PeriodMode,
  dateFormat: ThaiDateFormat,
): PeriodRange {
  const [y, m, d] = anchorDateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);

  if (mode === 'daily') {
    return {
      startDateKey: anchorDateKey,
      endDateKey: anchorDateKey,
      label: formatThaiDate(anchorDateKey, dateFormat, true),
      monthKey: anchorDateKey.slice(0, 7),
      year: y,
    };
  }

  if (mode === 'weekly') {
    // Monday to Sunday
    const day = dt.getDay();
    const diffToMon = day === 0 ? -6 : 1 - day;
    const start = new Date(dt);
    start.setDate(dt.getDate() + diffToMon);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const startKey = toDateKey(start);
    const endKey = toDateKey(end);
    return {
      startDateKey: startKey,
      endDateKey: endKey,
      label: `${formatThaiDate(startKey, dateFormat, false)} – ${formatThaiDate(endKey, dateFormat, false)}`,
      monthKey: anchorDateKey.slice(0, 7),
      year: y,
    };
  }

  if (mode === 'monthly') {
    const start = new Date(y, m - 1, 1);
    const end = new Date(y, m, 0);
    const monthKey = `${y}-${String(m).padStart(2, '0')}`;
    return {
      startDateKey: toDateKey(start),
      endDateKey: toDateKey(end),
      label: formatThaiMonth(monthKey, dateFormat, true),
      monthKey,
      year: y,
    };
  }

  // Yearly
  return {
    startDateKey: `${y}-01-01`,
    endDateKey: `${y}-12-31`,
    label: `ปี ${formatThaiYear(y, dateFormat)}`,
    monthKey: `${y}-${String(m).padStart(2, '0')}`,
    year: y,
  };
}

export async function compressImageFile(file: File): Promise<{ dataUrl: string; fileName: string }> {
  const cleanName = file.name.replace(/[^\w.\-\u0E00-\u0E7F ]/g, '_').slice(0, 100) || 'receipt.jpg';

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
      image.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('ไม่สามารถเปิดไฟล์รูปภาพได้'));
    reader.readAsDataURL(file);
  });

  const maxDim = 900;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('เบราว์เซอร์ไม่รองรับการประมวลผลรูปภาพ');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  let quality = 0.72;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  while (dataUrl.length > 350000 && quality > 0.25) {
    quality -= 0.12;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  if (dataUrl.length > 390000) {
    throw new Error('ไฟล์รูปภาพมีขนาดใหญ่เกินไป กรุณาเลือกรูปที่เล็กลง');
  }

  return { dataUrl, fileName: cleanName };
}
