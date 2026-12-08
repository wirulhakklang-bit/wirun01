import { useEffect, useState } from 'react';
import { Calendar, Clock, Edit3, FileText, Image as ImageIcon, Trash2, X } from 'lucide-react';
import { useFinanceAuth } from '../contexts/AuthContext';
import { deleteTransaction, fetchReceipt } from '../lib/financeService';
import { formatTHB, formatThaiDate } from '../lib/thaiFormat';
import type { Transaction } from '../types/finance';
import { CategoryIcon } from './CategoryIcon';

interface TransactionDetailModalProps {
  transaction: Transaction | null;
  onClose: () => void;
  onEdit: (tx: Transaction) => void;
}

export function TransactionDetailModal({
  transaction,
  onClose,
  onEdit,
}: TransactionDetailModalProps) {
  const { user, profile } = useFinanceAuth();
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const dateFormat = profile?.dateFormat || 'thai_be';

  useEffect(() => {
    setConfirmDelete(false);
    setReceiptUrl(null);
    if (!transaction || !transaction.hasReceipt || !transaction.receiptId || !user?.uid) {
      setLoadingReceipt(false);
      return;
    }

    let cancelled = false;
    setLoadingReceipt(true);
    void fetchReceipt(user.uid, transaction.receiptId)
      .then((rec) => {
        if (!cancelled && rec) {
          setReceiptUrl(rec.imageData);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingReceipt(false);
      });

    return () => {
      cancelled = true;
    };
  }, [transaction, user?.uid]);

  if (!transaction) return null;

  const isIncome = transaction.type === 'income';

  const handleDelete = async () => {
    if (!user?.uid) return;
    setDeleting(true);
    try {
      await deleteTransaction(user.uid, transaction);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="รายละเอียดธุรกรรม"
    >
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <span className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">รายละเอียดรายการ</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Amount & Category Header */}
          <div className="flex items-center gap-4">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: transaction.categoryColor }}
            >
              <CategoryIcon name={transaction.categoryIcon} className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-500">
                {isIncome ? 'รายรับ' : 'รายจ่าย'} · {transaction.categoryName}
              </p>
              <h3 className="text-lg font-bold text-slate-900 truncate">{transaction.title}</h3>
            </div>
          </div>

          <div
            className={`p-4 rounded-2xl border ${
              isIncome ? 'bg-emerald-50/70 border-emerald-200' : 'bg-rose-50/70 border-rose-200'
            }`}
          >
            <p className="text-xs text-slate-600">จำนวนเงิน</p>
            <p
              className={`text-2xl font-bold font-numeric mt-0.5 ${
                isIncome ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {isIncome ? '+' : '-'}
              {formatTHB(transaction.amount)}
            </p>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl px-4">
            <div className="py-3 flex items-center justify-between text-sm">
              <span className="text-slate-500 inline-flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                วันที่
              </span>
              <span className="font-medium text-slate-900 font-numeric">
                {formatThaiDate(transaction.dateKey, dateFormat, true)}
              </span>
            </div>
            <div className="py-3 flex items-center justify-between text-sm">
              <span className="text-slate-500 inline-flex items-center gap-2">
                <Clock className="w-4 h-4" />
                เวลา
              </span>
              <span className="font-medium text-slate-900 font-numeric">{transaction.timeKey} น.</span>
            </div>
            <div className="py-3 space-y-1 text-sm">
              <span className="text-slate-500 inline-flex items-center gap-2">
                <FileText className="w-4 h-4" />
                หมายเหตุ
              </span>
              <p className="text-slate-800 leading-relaxed pl-6">
                {transaction.note || 'ไม่มีหมายเหตุเพิ่มเติม'}
              </p>
            </div>
          </div>

          {transaction.hasReceipt && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-700 inline-flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-slate-500" />
                <span>รูปภาพหลักฐาน / ใบเสร็จ</span>
              </p>
              {loadingReceipt ? (
                <div className="h-40 rounded-2xl bg-slate-100 flex items-center justify-center text-xs text-slate-500">
                  กำลังโหลดรูปภาพ...
                </div>
              ) : receiptUrl ? (
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                  <img
                    src={receiptUrl}
                    alt="หลักฐานประกอบรายการ"
                    className="w-full max-h-72 object-contain"
                  />
                </div>
              ) : (
                <p className="text-xs text-slate-400">ไม่พบรูปภาพแนบ</p>
              )}
            </div>
          )}

          {confirmDelete && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-rose-800">ต้องการลบรายการนี้ใช่หรือไม่?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 cursor-pointer"
                >
                  {deleting ? 'กำลังลบ...' : 'ยืนยันลบ'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="px-4 py-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-sm font-medium inline-flex items-center gap-1.5 min-h-[44px] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>ลบ</span>
          </button>

          <button
            type="button"
            onClick={() => onEdit(transaction)}
            className="flex-1 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 min-h-[44px] cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            <span>แก้ไขรายการ</span>
          </button>
        </div>
      </div>
    </div>
  );
}
