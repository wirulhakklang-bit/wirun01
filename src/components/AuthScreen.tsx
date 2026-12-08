import React, { useState } from 'react';
import { ArrowRight, BarChart3, Lock, ShieldCheck, UserPlus, Wallet } from 'lucide-react';
import { useFinanceAuth } from '../contexts/AuthContext';

export function AuthScreen() {
  const { signInInstant, loginWithUsername, registerWithUsername, authError } = useFinanceAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleInstant = async () => {
    setLocalError(null);
    setSubmitting(true);
    try {
      await signInInstant();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'ไม่สามารถเริ่มใช้งานได้');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithUsername(username, password);
      } else {
        await registerWithUsername(username, password, displayName);
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่');
    } finally {
      setSubmitting(false);
    }
  };

  const shownError = localError || authError;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-10">
      <div className="max-w-4xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Feature Summary */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">สมุดเงิน</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 leading-tight text-balance">
            สมุดบัญชีรายรับรายจ่ายส่วนตัว ใช้งานได้ทันทีไม่ต้องใช้บัญชี Google
          </h1>

          <p className="text-base text-slate-600 leading-relaxed">
            บันทึกรายรับและค่าใช้จ่ายประจำวัน พร้อมแนบรูปใบเสร็จ ตั้งงบประมาณรายเดือน
            และดูรายงานเปรียบเทียบแบบเรียลไทม์ จัดเก็บลงฐานข้อมูลจริงอย่างปลอดภัย
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <BarChart3 className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-semibold text-slate-900">สรุปยอดและกราฟอัตโนมัติ</h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                ดูรายรับ รายจ่าย ยอดคงเหลือ และสัดส่วนค่าใช้จ่ายรายวัน-รายปี
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-semibold text-slate-900">แยกบัญชีส่วนตัวชัดเจน</h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                เข้าใช้งานได้ทันที หรือสร้างชื่อผู้ใช้ส่วนตัวเพื่อป้องกันข้อมูลปะปนกัน
              </p>
            </div>
          </div>
        </div>

        {/* Right Sign-in / Instant Entry Card */}
        <div className="lg:col-span-6">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6">
            {/* Primary 1-click Instant Start */}
            <div className="space-y-3">
              <h2 className="text-xl font-bold text-slate-900">เริ่มใช้งานสมุดบัญชี</h2>
              <button
                type="button"
                onClick={handleInstant}
                disabled={submitting}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>{submitting ? 'กำลังเปิดสมุดบัญชี...' : 'เข้าใช้งานทันที (ไม่ต้องสมัครบัญชี)'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-xs text-slate-500 text-center">
                ระบบจะสร้างสมุดบัญชีส่วนตัวให้ทันที และคุณสามารถตั้งชื่อผู้ใช้ภายหลังได้ในหน้าตั้งค่า
              </p>
            </div>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200" />
              <span className="shrink mx-3 text-xs text-slate-400">หรือเข้าด้วยชื่อผู้ใช้ส่วนตัว</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            {/* Login / Register Toggle */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setLocalError(null);
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer min-h-[38px] ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                เข้าสู่ระบบ
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setLocalError(null);
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer min-h-[38px] ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                สร้างบัญชีใหม่
              </button>
            </div>

            {shownError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {shownError}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-displayname" className="block text-xs font-medium text-slate-700 mb-1">
                    ชื่อที่แสดงในสมุดบัญชี (ไม่บังคับ)
                  </label>
                  <input
                    id="auth-displayname"
                    type="text"
                    maxLength={80}
                    placeholder="เช่น สมชาย, บัญชีส่วนตัว"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-username" className="block text-xs font-medium text-slate-700 mb-1">
                  ชื่อผู้ใช้ (3–40 ตัวอักษร)
                </label>
                <input
                  id="auth-username"
                  type="text"
                  autoComplete="username"
                  required
                  placeholder="เช่น somchai_2026"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 mb-1">
                  รหัสผ่าน (อย่างน้อย 6 ตัวอักษร)
                </label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {mode === 'register' && <UserPlus className="w-4 h-4" />}
                <span>
                  {submitting
                    ? 'กำลังดำเนินการ...'
                    : mode === 'login'
                    ? 'เข้าสู่ระบบ'
                    : 'สร้างบัญชีและเริ่มใช้งาน'}
                </span>
              </button>
            </form>

            <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
              <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>ข้อมูลทั้งหมดจัดเก็บในฐานข้อมูลจริงและแยกสิทธิ์การเข้าถึงเฉพาะบัญชีของคุณ</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
