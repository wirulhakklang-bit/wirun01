import React, { useEffect, useState } from 'react';
import { Calendar, Check, Clock, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { useFinanceAuth } from '../contexts/AuthContext';
import {
  createCategory,
  createTransaction,
  deleteTransaction,
  fetchReceipt,
  updateTransaction,
} from '../lib/financeService';
import { CATEGORY_COLOR_PALETTE } from '../lib/defaultCategories';
import { compressImageFile, getNowTimeKey, getTodayDateKey } from '../lib/thaiFormat';
import { BLUEPRINT_LIMITS, type Transaction, type TransactionType } from '../types/finance';
import { CategoryIcon } from './CategoryIcon';

interface TransactionModalProps {
  open: boolean;
  initialType: TransactionType;
  editingTransaction?: Transaction | null;
  onClose: () => void;
}

const QUICK_AMOUNTS = [50, 100, 300, 500, 1000];

export function TransactionModal({
  open,
  initialType,
  editingTransaction,
  onClose,
}: TransactionModalProps) {
  const { user, categories } = useFinanceAuth();

  const [type, setType] = useState<TransactionType>(initialType);
  const [amountStr, setAmountStr] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [dateKey, setDateKey] = useState(getTodayDateKey());
  const [timeKey, setTimeKey] = useState(getNowTimeKey());

  const [receiptData, setReceiptData] = useState<string | null>(null);
  const [receiptName, setReceiptName] = useState<string | null>(null);
  const [existingReceiptUrl, setExistingReceiptUrl] = useState<string | null>(null);
  const [removeExistingReceipt, setRemoveExistingReceipt] = useState(false);

  const [showQuickNewCat, setShowQuickNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState<string>(CATEGORY_COLOR_PALETTE[0]);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const filteredCategories = categories.filter((c) => c.type === type);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    setShowQuickNewCat(false);
    setNewCatName('');

    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmountStr(String(editingTransaction.amount));
      setCategoryId(editingTransaction.categoryId);
      setTitle(editingTransaction.title);
      setNote(editingTransaction.note || '');
      setDateKey(editingTransaction.dateKey);
      setTimeKey(editingTransaction.timeKey);
      setReceiptData(null);
      setReceiptName(null);
      setExistingReceiptUrl(null);
      setRemoveExistingReceipt(false);

      if (editingTransaction.hasReceipt && editingTransaction.receiptId && user?.uid) {
        void fetchReceipt(user.uid, editingTransaction.receiptId).then((rec) => {
          if (rec) {
            setExistingReceiptUrl(rec.imageData);
            setReceiptName(rec.fileName);
          }
        });
      }
    } else {
      setType(initialType);
      setAmountStr('');
      const firstCat = categories.find((c) => c.type === initialType);
      setCategoryId(firstCat?.id || '');
      setTitle('');
      setNote('');
      setDateKey(getTodayDateKey());
      setTimeKey(getNowTimeKey());
      setReceiptData(null);
      setReceiptName(null);
      setExistingReceiptUrl(null);
      setRemoveExistingReceipt(false);
    }
  }, [open, initialType, editingTransaction, categories, user?.uid]);

  if (!open) return null;

  const handleSwitchType = (nextType: TransactionType) => {
    setType(nextType);
    const matching = categories.filter((c) => c.type === nextType);
    if (!matching.some((c) => c.id === categoryId)) {
      setCategoryId(matching[0]?.id || '');
    }
  };

  const handleAddQuickAmount = (delta: number) => {
    const current = Number(amountStr) || 0;
    setAmountStr(String(current + delta));
  };

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file);
      setReceiptData(compressed.dataUrl);
      setReceiptName(compressed.fileName);
      setRemoveExistingReceipt(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถแนบรูปภาพได้');
    }
  };

  const handleCreateQuickCategory = async () => {
    if (!user?.uid) return;
    const clean = newCatName.trim();
    if (!clean) {
      setError('กรุณาระบุชื่อหมวดหมู่ใหม่');
      return;
    }
    setError(null);
    try {
      const newId = await createCategory(user.uid, {
        name: clean,
        type,
        color: newCatColor,
        icon: type === 'income' ? 'wallet' : 'tag',
      });
      setCategoryId(newId);
      setNewCatName('');
      setShowQuickNewCat(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถสร้างหมวดหมู่ได้');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;
    setError(null);

    const parsedAmount = Number(amountStr);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('กรุณาระบุจำนวนเงินที่มากกว่า 0 บาท');
      return;
    }

    const selectedCat = categories.find((c) => c.id === categoryId);
    if (!selectedCat) {
      setError('กรุณาเลือกหมวดหมู่');
      return;
    }

    const finalTitle = title.trim() || selectedCat.name;

    setSubmitting(true);
    try {
      const payload = {
        type,
        amount: parsedAmount,
        categoryId: selectedCat.id,
        title: finalTitle,
        note: note.trim(),
        dateKey,
        timeKey,
        receiptImageData: receiptData,
        receiptFileName: receiptName,
        removeExistingReceipt,
      };

      if (editingTransaction) {
        await updateTransaction(user.uid, editingTransaction, payload, selectedCat);
      } else {
        await createTransaction(user.uid, payload, selectedCat);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกรายการได้');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!user?.uid || !editingTransaction) return;
    setSubmitting(true);
    try {
      await deleteTransaction(user.uid, editingTransaction);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถลบรายการได้');
      setSubmitting(false);
    }
  };

  const activePreviewUrl = receiptData || (!removeExistingReceipt ? existingReceiptUrl : null);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingTransaction ? 'แก้ไขรายการ' : 'บันทึกรายการ'}
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <span className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-900">
            {editingTransaction ? 'แก้ไขรายการ' : 'บันทึกรายการใหม่'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Type Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => handleSwitchType('expense')}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                type === 'expense'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              รายจ่าย
            </button>
            <button
              type="button"
              onClick={() => handleSwitchType('income')}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                type === 'income'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              รายรับ
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          )}

          {/* Amount Input */}
          <div className="space-y-2">
            <label htmlFor="tx-amount" className="block text-sm font-medium text-slate-700">
              จำนวนเงิน (บาท)
            </label>
            <div className="relative">
              <span
                className={`absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold font-numeric ${
                  type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                ฿
              </span>
              <input
                id="tx-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max={BLUEPRINT_LIMITS.MAX_AMOUNT}
                placeholder="0.00"
                autoFocus={!editingTransaction}
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                required
                className="w-full pl-11 pr-4 py-3.5 text-2xl font-bold font-numeric bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleAddQuickAmount(val)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 font-numeric transition-colors cursor-pointer whitespace-nowrap"
                >
                  +{val.toLocaleString('th-TH')}
                </button>
              ))}
              {amountStr && (
                <button
                  type="button"
                  onClick={() => setAmountStr('')}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-600 transition-colors cursor-pointer whitespace-nowrap"
                >
                  ล้างยอด
                </button>
              )}
            </div>
          </div>

          {/* Category Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">หมวดหมู่</span>
              <button
                type="button"
                onClick={() => setShowQuickNewCat((v) => !v)}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 py-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>เพิ่มหมวดหมู่</span>
              </button>
            </div>

            {showQuickNewCat && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.CATEGORY_NAME_MAX}
                  placeholder="ชื่อหมวดหมู่ใหม่..."
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {CATEGORY_COLOR_PALETTE.slice(0, 7).map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setNewCatColor(color)}
                        className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer ${
                          newCatColor === color ? 'ring-2 ring-offset-1 ring-slate-900' : ''
                        }`}
                        style={{ backgroundColor: color }}
                        aria-label={`เลือกสี ${color}`}
                      >
                        {newCatColor === color && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleCreateQuickCategory}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 whitespace-nowrap cursor-pointer"
                  >
                    บันทึกหมวดหมู่
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {filteredCategories.map((cat) => {
                const selected = cat.id === categoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border text-center transition-colors min-h-[68px] cursor-pointer ${
                      selected
                        ? 'border-blue-600 bg-blue-50/70 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
                      style={{ backgroundColor: cat.color }}
                    >
                      <CategoryIcon name={cat.icon} className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-medium truncate w-full">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title & Date/Time */}
          <div className="space-y-3">
            <div>
              <label htmlFor="tx-title" className="block text-sm font-medium text-slate-700 mb-1">
                ชื่อรายการ
              </label>
              <input
                id="tx-title"
                type="text"
                maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                placeholder={
                  type === 'income'
                    ? 'เช่น เงินเดือนเดือนนี้, ค่าฟรีแลนซ์...'
                    : 'เช่น ข้าวกลางวัน, ค่าน้ำมัน, ค่าไฟฟ้า...'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="tx-date" className="block text-sm font-medium text-slate-700 mb-1">
                  วันที่
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="tx-date"
                    type="date"
                    value={dateKey}
                    onChange={(e) => setDateKey(e.target.value)}
                    required
                    className="w-full pl-9 pr-3 py-2 text-sm font-numeric bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="tx-time" className="block text-sm font-medium text-slate-700 mb-1">
                  เวลา
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="tx-time"
                    type="time"
                    value={timeKey}
                    onChange={(e) => setTimeKey(e.target.value)}
                    required
                    className="w-full pl-9 pr-3 py-2 text-sm font-numeric bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="tx-note" className="block text-sm font-medium text-slate-700 mb-1">
                รายละเอียดและหมายเหตุ (ไม่บังคับ)
              </label>
              <textarea
                id="tx-note"
                rows={2}
                maxLength={BLUEPRINT_LIMITS.NOTE_MAX}
                placeholder="เพิ่มรายละเอียดเพิ่มเติม เช่น ชื่อร้าน เลขที่อ้างอิง..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>
          </div>

          {/* Receipt / Proof Image Attachment */}
          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-700">
              {type === 'income' ? 'แนบหลักฐานการรับเงิน (ไม่บังคับ)' : 'แนบรูปใบเสร็จ / สลิปโอนเงิน (ไม่บังคับ)'}
            </span>

            {activePreviewUrl ? (
              <div className="relative rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                <img
                  src={activePreviewUrl}
                  alt="หลักฐานประกอบรายการ"
                  className="w-full max-h-48 object-contain"
                />
                <div className="p-2.5 bg-white border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 truncate">{receiptName || 'รูปภาพหลักฐาน'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setReceiptData(null);
                      setReceiptName(null);
                      setRemoveExistingReceipt(true);
                    }}
                    className="text-xs font-medium text-rose-600 hover:text-rose-700 px-2 py-1 cursor-pointer"
                  >
                    ลบรูปภาพ
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2.5 p-4 border border-dashed border-slate-300 rounded-2xl bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer min-h-[56px]">
                <ImagePlus className="w-5 h-5 text-slate-500" />
                <span className="text-sm font-medium text-slate-600">
                  เลือกรูปภาพหรือถ่ายภาพใบเสร็จ
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleReceiptChange}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          {/* Delete confirmation inside edit mode */}
          {editingTransaction && (
            <div className="pt-2 border-t border-slate-100">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-rose-600 hover:text-rose-700 py-2 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>ลบรายการนี้</span>
                </button>
              ) : (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-rose-800">ยืนยันการลบรายการนี้อย่างถาวร?</span>
                  <div className="flex items-center gap-2 shrink-0">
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
                      disabled={submitting}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 cursor-pointer"
                    >
                      ยืนยันลบ
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>

        {/* Footer Submit Bar */}
        <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px] cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={(e) => void handleSubmit(e)}
            disabled={submitting}
            className={`px-6 py-2.5 rounded-xl text-sm font-semibold text-white min-h-[44px] transition-colors cursor-pointer disabled:opacity-60 ${
              type === 'income'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {submitting
              ? 'กำลังบันทึก...'
              : editingTransaction
              ? 'บันทึกการแก้ไข'
              : type === 'income'
              ? 'บันทึกรายรับ'
              : 'บันทึกรายจ่าย'}
          </button>
        </div>
      </div>
    </div>
  );
}
