import { useState } from 'react';
import {
  BarChart3,
  FolderKanban,
  Home,
  ListOrdered,
  Plus,
  Settings,
  Target,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TransactionDetailModal } from './components/TransactionDetailModal';
import { TransactionModal } from './components/TransactionModal';
import { AuthProvider, useFinanceAuth } from './contexts/AuthContext';
import { computeAllTimeTotals } from './lib/analytics';
import { formatTHB } from './lib/thaiFormat';
import type { NavTab, Transaction, TransactionType } from './types/finance';
import { BudgetsView } from './views/BudgetsView';
import { CategoriesView } from './views/CategoriesView';
import { DashboardView } from './views/DashboardView';
import { ReportsView } from './views/ReportsView';
import { SettingsView } from './views/SettingsView';
import { TransactionsView } from './views/TransactionsView';

const DESKTOP_NAV_ITEMS: { id: NavTab; label: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'หน้าหลัก', icon: Home },
  { id: 'transactions', label: 'รายการและประวัติ', icon: ListOrdered },
  { id: 'reports', label: 'รายงานการเงิน', icon: BarChart3 },
  { id: 'budgets', label: 'งบประมาณ', icon: Target },
  { id: 'categories', label: 'หมวดหมู่', icon: FolderKanban },
  { id: 'settings', label: 'ตั้งค่า', icon: Settings },
];

function FinanceAppShell() {
  const { authReady, user, profile, transactions } = useFinanceAuth();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalType, setTxModalType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [detailTx, setDetailTx] = useState<Transaction | null>(null);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center mb-3">
          <Wallet className="w-5 h-5" />
        </div>
        <p className="text-sm font-medium text-slate-700">กำลังเชื่อมต่อสมุดบัญชีของคุณ...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const allTime = computeAllTimeTotals(transactions, profile?.initialBalance || 0);

  const handleOpenNewTx = (type: TransactionType) => {
    setEditingTx(null);
    setTxModalType(type);
    setTxModalOpen(true);
  };

  const handleEditTx = (tx: Transaction) => {
    setDetailTx(null);
    setEditingTx(tx);
    setTxModalType(tx.type);
    setTxModalOpen(true);
  };

  const handleNavigate = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 fixed inset-y-0 left-0 bg-white border-r border-slate-200 flex-col z-30">
        <div className="px-5 py-5 border-b border-slate-100 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            สมุดเงิน
          </span>
        </div>

        {/* Prominent Desktop Add Actions */}
        <div className="p-4 grid grid-cols-2 gap-2 border-b border-slate-100">
          <button
            type="button"
            onClick={() => handleOpenNewTx('income')}
            className="min-h-[42px] px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>รายรับ</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenNewTx('expense')}
            className="min-h-[42px] px-2.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>รายจ่าย</span>
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="เมนูหลัก">
          {DESKTOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors min-h-[44px] cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4.5 h-4.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Account Summary */}
        <div className="p-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => handleNavigate('settings')}
            className="w-full p-2.5 rounded-xl hover:bg-slate-50 flex items-center gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900 truncate">
                {profile?.displayName || 'ผู้ใช้งาน'}
              </p>
              <p className="text-[11px] text-slate-500 font-numeric truncate">
                คงเหลือ {formatTHB(allTime.currentBalance, false)}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Header (48px height, well within 15% sticky cap) */}
      <header className="lg:hidden sticky top-0 z-30 h-12 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
            <Wallet className="w-4 h-4" />
          </span>
          <span className="text-base font-bold text-slate-900">สมุดเงิน</span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNavigate('budgets')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
              activeTab === 'budgets'
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            งบประมาณ
          </button>
          <button
            type="button"
            onClick={() => handleNavigate('settings')}
            className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center bg-slate-100 cursor-pointer"
            aria-label="ตั้งค่าโปรไฟล์"
          >
            <UserIcon className="w-4 h-4 text-slate-600" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="lg:pl-64 pb-24 lg:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
          {activeTab === 'dashboard' && (
            <DashboardView
              onOpenNewTransaction={handleOpenNewTx}
              onSelectTransaction={(tx) => setDetailTx(tx)}
              onNavigate={handleNavigate}
            />
          )}
          {activeTab === 'transactions' && (
            <TransactionsView
              onSelectTransaction={(tx) => setDetailTx(tx)}
              onOpenNewTransaction={handleOpenNewTx}
            />
          )}
          {activeTab === 'reports' && <ReportsView onNavigate={handleNavigate} />}
          {activeTab === 'budgets' && <BudgetsView />}
          {activeTab === 'categories' && <CategoriesView />}
          {activeTab === 'settings' && <SettingsView onNavigate={handleNavigate} />}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (5 Tabs: หน้าหลัก, รายการ, เพิ่มรายการ, รายงาน, ตั้งค่า) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        aria-label="แถบนำทางมือถือ"
      >
        <div className="grid grid-cols-5 items-center h-[60px] px-1">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className={`flex flex-col items-center justify-center min-h-[48px] cursor-pointer ${
              activeTab === 'dashboard' ? 'text-blue-600' : 'text-slate-500'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">หน้าหลัก</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('transactions')}
            className={`flex flex-col items-center justify-center min-h-[48px] cursor-pointer ${
              activeTab === 'transactions' ? 'text-blue-600' : 'text-slate-500'
            }`}
          >
            <ListOrdered className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">รายการ</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenNewTx('expense')}
            className="flex flex-col items-center justify-center min-h-[48px] cursor-pointer"
            aria-label="เพิ่มรายการ"
          >
            <span className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm active:scale-95 transition-transform">
              <Plus className="w-5 h-5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('reports')}
            className={`flex flex-col items-center justify-center min-h-[48px] cursor-pointer ${
              activeTab === 'reports' || activeTab === 'budgets' ? 'text-blue-600' : 'text-slate-500'
            }`}
          >
            <BarChart3 className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">รายงาน</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('settings')}
            className={`flex flex-col items-center justify-center min-h-[48px] cursor-pointer ${
              activeTab === 'settings' || activeTab === 'categories' ? 'text-blue-600' : 'text-slate-500'
            }`}
          >
            <Settings className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">ตั้งค่า</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <TransactionModal
        open={txModalOpen}
        initialType={txModalType}
        editingTransaction={editingTx}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
      />

      <TransactionDetailModal
        transaction={detailTx}
        onClose={() => setDetailTx(null)}
        onEdit={handleEditTx}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <FinanceAppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
