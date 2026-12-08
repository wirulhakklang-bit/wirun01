import React, { useEffect, useState } from 'react';
import { Wallet, X } from 'lucide-react';
import { updateInitialBalance } from '../lib/financeService';
import { formatTHB } from '../lib/thaiFormat';
import { BLUEPRINT_LIMITS } from '../types/finance';

interface BalanceModalProps {
  open: boolean;
  currentInitialBalance: number;
  transactionsNet: number;
  onClose: () => void;
}

const PRESET_BALANCES = [1000, 5000, 10000, 50000];

export function BalanceModal({
  open,
  currentInitialBalance,
  transactionsNet,
  onClose,
}: BalanceModalProps) {
  const [mode, setMode] = useState<'current' | 'initial'>('current');
  const [amountStr, setAmountStr] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setMode('current');
    setAmountStr(String(Math.round((currentInitialBalance + transactionsNet) * 100) / 100));
  }, [open, currentInitialBalance, transactionsNet]);

  if (!open) return null;

  const handleModeChange = (nextMode: 'current' | 'initial') => {
    setMode(nextMode);
    if (nextMode === 'current') {
      setAmountStr(String(Math.round((currentInitialBalance + transactionsNet) * 100) / 100));
    } else {
      setAmountStr(String(Math.round(currentInitialBalance * 100) / 100));
    }
  };

  const parsedInput = Number(amountStr);
  const previewInitial = Number.isFinite(parsedInput)
    ? mode === 'current'
      ? parsedInput - transactionsNet
      : parsedInput
    : currentInitialBalance;
  const previewCurrent = previewInitial + transactionsNet;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!Number.isFinite(parsedInput) || Math.abs(parsedInput) > BLUEPRINT_LIMITS.MAX_AMOUNT) {
      setError('กรุณาระบุยอดเงินที่ถูกต้อง');
      return;
    }

    const nextInitial = mode === 'current' ? parsedInput - transactionsNet : parsedInput;
    if (Math.abs(nextInitial) > BLUEPRINT_LIMITS.MAX_AMOUNT) {
      setError('ยอดเงินเกินวงเงินสูงสุดที่ระบบรองรับ');
      return;
    }

    setSaving(true);
    try {
      await updateInitialBalance(nextInitial);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกยอดเงินได้');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="กำหนดยอดเงินคงเหลือ"
    >
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-slate-200 overflow-hidden">
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <span className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </span>
            <h2 className="text-base font-bold text-slate-900">ใส่ยอดเงินคงเหลือ</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => handleModeChange('current')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer min-h-[38px] ${
                mode === 'current' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              ยอดเงินคงเหลือปัจจุบัน
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('initial')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer min-h-[38px] ${
                mode === 'initial' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              ยอดเงินตั้งต้น (ยกมา)
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="balance-input" className="block text-sm font-medium text-slate-700">
              {mode === 'current'
                ? 'จำนวนเงินคงเหลือที่มีอยู่จริงตอนนี้ (บาท)'
                : 'จำนวนเงินตั้งต้นก่อนเริ่มบันทึกรายการ (บาท)'}
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold font-numeric text-blue-600">
                ฿
              </span>
              <input
                id="balance-input"
                type="number"
                inputMode="decimal"
                step="0.01"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                required
                className="w-full pl-11 pr-4 py-3.5 text-2xl font-bold font-numeric bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_BALANCES.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountStr(String((Number(amountStr) || 0) + val))}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 font-numeric cursor-pointer"
                >
                  +{val.toLocaleString('th-TH')}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setAmountStr('0')}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-600 cursor-pointer"
              >
                ตั้งเป็น 0
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-slate-600">
              <span>ยอดเงินตั้งต้น (ยกมา)</span>
              <span className="font-semibold text-slate-900 font-numeric">
                {formatTHB(previewInitial)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>ผลต่างรายรับ-รายจ่ายที่บันทึกไว้</span>
              <span className="font-semibold text-slate-900 font-numeric">
                {transactionsNet >= 0 ? '+' : ''}
                {formatTHB(transactionsNet)}
              </span>
            </div>
            <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between text-sm font-bold">
              <span className="text-slate-900">ยอดคงเหลือสุทธิ</span>
              <span className="text-blue-700 font-numeric">{formatTHB(previewCurrent)}</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px] cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold min-h-[44px] cursor-pointer disabled:opacity-60"
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกยอดเงิน'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
