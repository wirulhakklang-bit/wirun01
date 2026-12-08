import type { CategoryInput } from '../types/finance';

export const CATEGORY_COLOR_PALETTE = [
  '#16A34A', // Emerald
  '#0D9488', // Teal
  '#2563EB', // Royal Blue
  '#4F46E5', // Indigo
  '#0284C7', // Sky
  '#EA580C', // Orange
  '#DC2626', // Crimson
  '#D97706', // Amber
  '#9333EA', // Violet
  '#DB2777', // Pink
  '#475569', // Slate
  '#65A30D', // Lime
] as const;

export const CATEGORY_ICON_KEYS = [
  'wallet',
  'briefcase',
  'gift',
  'trending-up',
  'coins',
  'utensils',
  'coffee',
  'car',
  'home',
  'shopping-bag',
  'zap',
  'heart-pulse',
  'film',
  'smartphone',
  'graduation-cap',
  'plane',
  'credit-card',
  'piggy-bank',
  'repeat',
  'tag',
] as const;

export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];

export const STARTER_CATEGORIES: (CategoryInput & { id: string })[] = [
  // Income (รายรับ)
  { id: 'cat_inc_salary', name: 'เงินเดือน', type: 'income', color: '#16A34A', icon: 'wallet' },
  { id: 'cat_inc_freelance', name: 'รายได้เสริม', type: 'income', color: '#0D9488', icon: 'briefcase' },
  { id: 'cat_inc_bonus', name: 'โบนัส', type: 'income', color: '#2563EB', icon: 'gift' },
  { id: 'cat_inc_commission', name: 'ค่าคอมมิชชัน', type: 'income', color: '#0284C7', icon: 'trending-up' },
  { id: 'cat_inc_other', name: 'รายได้อื่น ๆ', type: 'income', color: '#65A30D', icon: 'coins' },

  // Expense (รายจ่าย)
  { id: 'cat_exp_food', name: 'อาหาร', type: 'expense', color: '#EA580C', icon: 'utensils' },
  { id: 'cat_exp_drink', name: 'เครื่องดื่ม', type: 'expense', color: '#D97706', icon: 'coffee' },
  { id: 'cat_exp_travel', name: 'เดินทาง', type: 'expense', color: '#2563EB', icon: 'car' },
  { id: 'cat_exp_housing', name: 'ที่พัก', type: 'expense', color: '#4F46E5', icon: 'home' },
  { id: 'cat_exp_shopping', name: 'ช้อปปิ้ง', type: 'expense', color: '#DB2777', icon: 'shopping-bag' },
  { id: 'cat_exp_bills', name: 'บิลค่าน้ำค่าไฟ', type: 'expense', color: '#0284C7', icon: 'zap' },
  { id: 'cat_exp_health', name: 'สุขภาพ', type: 'expense', color: '#DC2626', icon: 'heart-pulse' },
  { id: 'cat_exp_fun', name: 'ความบันเทิง', type: 'expense', color: '#9333EA', icon: 'film' },
  { id: 'cat_exp_other', name: 'อื่น ๆ', type: 'expense', color: '#475569', icon: 'tag' },
];
