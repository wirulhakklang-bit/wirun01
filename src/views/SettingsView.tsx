import React, { useEffect, useState } from 'react';
import {
  Download,
  FileJson,
  FileSpreadsheet,
  FolderCog,
  KeyRound,
  LogOut,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useFinanceAuth } from '../contexts/AuthContext';
import { computePeriodAnalytics } from '../lib/analytics';
import { exportFullBackupJson, exportReportToExcel } from '../lib/exportReport';
import { updateUserProfileSettings } from '../lib/financeService';
import { getTodayDateKey } from '../lib/thaiFormat';
import { BLUEPRINT_LIMITS, type NavTab, type ThaiDateFormat } from '../types/finance';

interface SettingsViewProps {
  onNavigate: (tab: NavTab) => void;
}

export function SettingsView({ onNavigate }: SettingsViewProps) {
  const { user, profile, categories, transactions, budgets, claimGuestAccount, logout } =
    useFinanceAuth();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [dateFormat, setDateFormat] = useState<ThaiDateFormat>(profile?.dateFormat || 'thai_be');
  const [savingsGoalStr, setSavingsGoalStr] = useState(String(profile?.monthlySavingsGoal ?? 5000));
  const [initialBalanceStr, setInitialBalanceStr] = useState(String(profile?.initialBalance ?? 0));
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Claim guest account form
  const [claimUsername, setClaimUsername] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [claimMsg, setClaimMsg] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setDateFormat(profile.dateFormat);
    setSavingsGoalStr(String(profile.monthlySavingsGoal));
    setInitialBalanceStr(String(profile.initialBalance ?? 0));
  }, [profile]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;
    setErrorMsg(null);
    setStatusMsg(null);

    const parsedGoal = Number(savingsGoalStr) || 0;
    const parsedInitial = Number(initialBalanceStr) || 0;
    if (parsedGoal < 0) {
      setErrorMsg('เป้าหมายเงินออมต้องไม่ติดลบ');
      return;
    }
    if (!Number.isFinite(parsedInitial)) {
      setErrorMsg('ยอดเงินตั้งต้นไม่ถูกต้อง');
      return;
    }

    setSaving(true);
    try {
      await updateUserProfileSettings(user.uid, {
        displayName,
        dateFormat,
        monthlySavingsGoal: parsedGoal,
        initialBalance: parsedInitial,
      });
      setStatusMsg('บันทึกการตั้งค่าบัญชีเรียบร้อยแล้ว');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่าได้');
    } finally {
      setSaving(false);
    }
  };

  const handleClaimAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimError(null);
    setClaimMsg(null);
    setClaiming(true);
    try {
      await claimGuestAccount(claimUsername, claimPassword);
      setClaimUsername('');
      setClaimPassword('');
      setClaimMsg('ตั้งชื่อผู้ใช้และรหัสผ่านเรียบร้อยแล้ว สามารถใช้เข้าสู่ระบบได้ทุกเมื่อ');
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'ไม่สามารถตั้งชื่อผู้ใช้ได้');
    } finally {
      setClaiming(false);
    }
  };

  const handleExportAllExcel = () => {
    const analytics = computePeriodAnalytics(transactions, getTodayDateKey(), 'yearly', dateFormat);
    exportReportToExcel({
      periodLabel: 'ข้อมูลทั้งหมดในสมุดบัญชี',
      dateFormat,
      totalIncome: transactions
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + t.amount, 0),
      totalExpense: transactions
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0),
      netBalance: analytics.netSavings,
      savingsRate: analytics.savingsRate,
      topExpenseCategories: analytics.expenseSlices,
      transactions,
      fileNameBase: `samutngern_all_${getTodayDateKey()}`,
    });
  };

  const handleExportJson = () => {
    exportFullBackupJson({ profile, categories, transactions, budgets });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">ตั้งค่าระบบและโปรไฟล์</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          จัดการข้อมูลส่วนตัว สกุลเงิน รูปแบบวันที่ไทย และการสำรองข้อมูล
        </p>
      </div>

      {/* Quick Shortcuts for Mobile/Tablet */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:hidden">
        <button
          type="button"
          onClick={() => onNavigate('categories')}
          className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between text-left hover:bg-slate-50 cursor-pointer min-h-[60px]"
        >
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <FolderCog className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">จัดการหมวดหมู่</p>
              <p className="text-xs text-slate-500">เพิ่ม แก้ไข สีและไอคอน ({categories.length} หมวด)</p>
            </div>
          </div>
        </button>
      </div>

      {/* Optional Account Claim for Instant Users */}
      {profile?.isGuest && (
        <form
          onSubmit={handleClaimAccount}
          className="bg-blue-50/70 border border-blue-200 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                ตั้งชื่อผู้ใช้และรหัสผ่านสำหรับบัญชีนี้
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                ตอนนี้คุณใช้งานในโหมดเข้าใช้งานด่วน ตั้งชื่อผู้ใช้และรหัสผ่านไว้เพื่อเข้าสู่ระบบได้จากอุปกรณ์อื่นหรือเมื่อออกจากระบบ
              </p>
            </div>
          </div>

          {claimError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {claimError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="ตั้งชื่อผู้ใช้ (3-40 ตัวอักษร)"
              value={claimUsername}
              onChange={(e) => setClaimUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="ตั้งรหัสผ่าน (อย่างน้อย 6 ตัว)"
              value={claimPassword}
              onChange={(e) => setClaimPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={claiming}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold min-h-[40px] cursor-pointer disabled:opacity-60"
            >
              {claiming ? 'กำลังบันทึก...' : 'ตั้งชื่อผู้ใช้และรหัสผ่าน'}
            </button>
          </div>
        </form>
      )}

      {claimMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {claimMsg}
        </div>
      )}

      {/* Profile & Preferences Form */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <UserIcon className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 truncate">
              {profile?.displayName || 'ผู้ใช้งาน'}
            </h2>
            <p className="text-xs text-slate-500 truncate">
              {profile?.username ? `ชื่อผู้ใช้: ${profile.username}` : 'บัญชีเข้าใช้งานด่วน'}
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {statusMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="setting-name" className="block text-sm font-medium text-slate-700 mb-1">
              ชื่อผู้ใช้งาน
            </label>
            <input
              id="setting-name"
              type="text"
              maxLength={BLUEPRINT_LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
            />
          </div>

          <div>
            <label htmlFor="setting-goal" className="block text-sm font-medium text-slate-700 mb-1">
              เป้าหมายเงินออมต่อเดือน (บาท)
            </label>
            <input
              id="setting-goal"
              type="number"
              inputMode="decimal"
              min="0"
              max={BLUEPRINT_LIMITS.MAX_AMOUNT}
              value={savingsGoalStr}
              onChange={(e) => setSavingsGoalStr(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-numeric bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
            />
          </div>

          <div>
            <label htmlFor="setting-initial" className="block text-sm font-medium text-slate-700 mb-1">
              ยอดเงินตั้งต้น / ยอดยกมา (บาท)
            </label>
            <input
              id="setting-initial"
              type="number"
              inputMode="decimal"
              step="0.01"
              value={initialBalanceStr}
              onChange={(e) => setInitialBalanceStr(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-numeric bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700 mb-1">สกุลเงินหลัก</span>
            <div className="px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 min-h-[44px] flex items-center">
              เงินบาทไทย (THB - ฿)
            </div>
          </div>

          <div>
            <label htmlFor="setting-datefmt" className="block text-sm font-medium text-slate-700 mb-1">
              รูปแบบวันที่แบบไทย
            </label>
            <select
              id="setting-datefmt"
              value={dateFormat}
              onChange={(e) => setDateFormat(e.target.value as ThaiDateFormat)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
            >
              <option value="thai_be">พุทธศักราช (พ.ศ. เช่น 7 ธ.ค. 2569)</option>
              <option value="thai_ce">คริสต์ศักราช (ค.ศ. เช่น 7 ธ.ค. 2026)</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold min-h-[44px] cursor-pointer disabled:opacity-60"
          >
            {saving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
          </button>
        </div>
      </form>

      {/* Backup & Export */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">สำรองและส่งออกข้อมูล</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            ดาวน์โหลดข้อมูลบัญชีทั้งหมดเก็บไว้เป็นไฟล์สำรองส่วนตัว
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleExportAllExcel}
            className="p-4 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-3 text-left cursor-pointer min-h-[56px]"
          >
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900">ส่งออก Excel (.xlsx)</p>
                <p className="text-xs text-slate-500">รายการธุรกรรมทั้งหมด</p>
              </div>
            </div>
            <Download className="w-4 h-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="p-4 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-3 text-left cursor-pointer min-h-[56px]"
          >
            <div className="flex items-center gap-3">
              <FileJson className="w-5 h-5 text-blue-600 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900">สำรองข้อมูล (.json)</p>
                <p className="text-xs text-slate-500">โปรไฟล์ หมวดหมู่ งบประมาณ ธุรกรรม</p>
              </div>
            </div>
            <Download className="w-4 h-4 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Security & Sign Out */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-slate-900">ความปลอดภัยบัญชีส่วนตัว</p>
            <p className="text-xs text-slate-500 mt-0.5">
              ข้อมูลทุกชุดถูกผูกสิทธิ์กับบัญชีผู้ใช้ของคุณโดยเฉพาะและจัดเก็บในฐานข้อมูลอย่างปลอดภัย
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void logout()}
          className="px-4 py-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-sm font-semibold inline-flex items-center justify-center gap-2 min-h-[44px] whitespace-nowrap cursor-pointer shrink-0"
        >
          <LogOut className="w-4 h-4" />
          <span>ออกจากระบบ</span>
        </button>
      </div>
    </div>
  );
}
