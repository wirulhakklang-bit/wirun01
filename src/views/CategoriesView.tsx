import React, { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Trash2, X } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { useFinanceAuth } from '../contexts/AuthContext';
import { CATEGORY_COLOR_PALETTE, CATEGORY_ICON_KEYS } from '../lib/defaultCategories';
import { createCategory, deleteCategory, updateCategory } from '../lib/financeService';
import { formatTHB } from '../lib/thaiFormat';
import { BLUEPRINT_LIMITS, type Category, type TransactionType } from '../types/finance';

export function CategoriesView() {
  const { user, categories, transactions } = useFinanceAuth();

  const [activeType, setActiveType] = useState<TransactionType>('expense');
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(CATEGORY_COLOR_PALETTE[0]);
  const [icon, setIcon] = useState<string>('utensils');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.type === activeType),
    [categories, activeType],
  );

  const usageMap = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const tx of transactions) {
      const prev = map.get(tx.categoryId) || { count: 0, total: 0 };
      prev.count += 1;
      prev.total += tx.amount;
      map.set(tx.categoryId, prev);
    }
    return map;
  }, [transactions]);

  const openNewForm = () => {
    setEditingCat(null);
    setName('');
    setColor(activeType === 'income' ? '#16A34A' : '#EA580C');
    setIcon(activeType === 'income' ? 'wallet' : 'utensils');
    setError(null);
    setShowForm(true);
  };

  const openEditForm = (cat: Category) => {
    setEditingCat(cat);
    setName(cat.name);
    setColor(cat.color);
    setIcon(cat.icon);
    setError(null);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;
    setError(null);
    if (!name.trim()) {
      setError('กรุณาระบุชื่อหมวดหมู่');
      return;
    }

    setSaving(true);
    try {
      if (editingCat) {
        await updateCategory(user.uid, editingCat.id, {
          name: name.trim(),
          type: activeType,
          color,
          icon,
        });
      } else {
        await createCategory(user.uid, {
          name: name.trim(),
          type: activeType,
          color,
          icon,
        });
      }
      setShowForm(false);
      setEditingCat(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกหมวดหมู่ได้');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!user?.uid) return;
    await deleteCategory(user.uid, id);
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">จัดการหมวดหมู่</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            เพิ่ม แก้ไข ลบ และกำหนดสีกับไอคอนสำหรับหมวดหมู่รายรับ-รายจ่ายของคุณ
          </p>
        </div>

        <button
          type="button"
          onClick={openNewForm}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มหมวดหมู่ใหม่</span>
        </button>
      </div>

      {/* Type Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
        <button
          type="button"
          onClick={() => {
            setActiveType('expense');
            setShowForm(false);
          }}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer min-h-[38px] ${
            activeType === 'expense'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          หมวดหมู่รายจ่าย
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveType('income');
            setShowForm(false);
          }}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer min-h-[38px] ${
            activeType === 'income'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          หมวดหมู่รายรับ
        </button>
      </div>

      {/* Create / Edit Category Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              {editingCat ? `แก้ไขหมวดหมู่ "${editingCat.name}"` : 'สร้างหมวดหมู่ใหม่'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              aria-label="ปิดแบบฟอร์ม"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center gap-4">
            <span
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: color }}
            >
              <CategoryIcon name={icon} className="w-6 h-6" />
            </span>
            <div className="flex-1">
              <label htmlFor="cat-name" className="block text-xs font-medium text-slate-600 mb-1">
                ชื่อหมวดหมู่
              </label>
              <input
                id="cat-name"
                type="text"
                maxLength={BLUEPRINT_LIMITS.CATEGORY_NAME_MAX}
                placeholder="เช่น ค่ากาแฟ, ค่าประกัน, รายได้ปันผล..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-600">เลือกสี</span>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLOR_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                    color === c ? 'ring-2 ring-offset-2 ring-slate-900' : ''
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`สี ${c}`}
                >
                  {color === c && <Check className="w-4 h-4 text-white" />}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-600">เลือกไอคอน</span>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {CATEGORY_ICON_KEYS.map((iconKey) => {
                const selected = icon === iconKey;
                return (
                  <button
                    key={iconKey}
                    type="button"
                    onClick={() => setIcon(iconKey)}
                    className={`min-h-[44px] rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                      selected
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                    aria-label={`ไอคอน ${iconKey}`}
                  >
                    <CategoryIcon name={iconKey} className="w-5 h-5" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[42px] cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold min-h-[42px] cursor-pointer disabled:opacity-60"
            >
              {saving ? 'กำลังบันทึก...' : editingCat ? 'บันทึกการแก้ไข' : 'สร้างหมวดหมู่'}
            </button>
          </div>
        </form>
      )}

      {/* Category Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleCategories.map((cat) => {
          const stats = usageMap.get(cat.id) || { count: 0, total: 0 };
          return (
            <div
              key={cat.id}
              className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: cat.color }}
                  >
                    <CategoryIcon name={cat.icon} className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 truncate">{cat.name}</h3>
                    <p className="text-xs text-slate-500 font-numeric">
                      {stats.count} รายการ · {formatTHB(stats.total, false)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditForm(cat)}
                    className="min-w-[36px] min-h-[36px] rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 flex items-center justify-center cursor-pointer"
                    aria-label={`แก้ไข ${cat.name}`}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(cat.id)}
                    className="min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                    aria-label={`ลบ ${cat.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {confirmDeleteId === cat.id && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2 text-xs">
                  <span className="text-rose-800 font-medium">ลบหมวดหมู่นี้?</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(cat.id)}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer"
                    >
                      ยืนยันลบ
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
