import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// =====================================================================
// SQLite Database Initialization
// =====================================================================
const dataDir = path.resolve(__dirname, '.data');
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = path.join(dataDir, 'samutngern.db');
const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE,
    password_hash TEXT,
    is_guest INTEGER NOT NULL DEFAULT 0,
    display_name TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'THB',
    date_format TEXT NOT NULL DEFAULT 'thai_be',
    monthly_savings_goal REAL NOT NULL DEFAULT 5000,
    initial_balance REAL NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
    color TEXT NOT NULL,
    icon TEXT NOT NULL,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
    amount REAL NOT NULL,
    category_id TEXT NOT NULL,
    category_name TEXT NOT NULL,
    category_color TEXT NOT NULL,
    category_icon TEXT NOT NULL,
    title TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    date_key TEXT NOT NULL,
    time_key TEXT NOT NULL,
    occurred_at_ms INTEGER NOT NULL,
    has_receipt INTEGER NOT NULL DEFAULT 0,
    receipt_id TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS receipts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    transaction_id TEXT NOT NULL,
    image_data TEXT NOT NULL,
    file_name TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    month_key TEXT NOT NULL,
    category_id TEXT NOT NULL,
    category_name TEXT NOT NULL,
    limit_amount REAL NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_tx_user_occurred ON transactions(user_id, occurred_at_ms DESC);
  CREATE INDEX IF NOT EXISTS idx_cat_user ON categories(user_id);
  CREATE INDEX IF NOT EXISTS idx_budget_user_month ON budgets(user_id, month_key);
`);

try {
  db.exec('ALTER TABLE users ADD COLUMN initial_balance REAL NOT NULL DEFAULT 0');
} catch {
  // Column already exists
}

// =====================================================================
// Starter Thai Categories
// =====================================================================
const STARTER_CATEGORIES = [
  { idSuffix: 'cat_inc_salary', name: 'เงินเดือน', type: 'income', color: '#16A34A', icon: 'wallet' },
  { idSuffix: 'cat_inc_freelance', name: 'รายได้เสริม', type: 'income', color: '#0D9488', icon: 'briefcase' },
  { idSuffix: 'cat_inc_bonus', name: 'โบนัส', type: 'income', color: '#2563EB', icon: 'gift' },
  { idSuffix: 'cat_inc_commission', name: 'ค่าคอมมิชชัน', type: 'income', color: '#0284C7', icon: 'trending-up' },
  { idSuffix: 'cat_inc_other', name: 'รายได้อื่น ๆ', type: 'income', color: '#65A30D', icon: 'coins' },
  { idSuffix: 'cat_exp_food', name: 'อาหาร', type: 'expense', color: '#EA580C', icon: 'utensils' },
  { idSuffix: 'cat_exp_drink', name: 'เครื่องดื่ม', type: 'expense', color: '#D97706', icon: 'coffee' },
  { idSuffix: 'cat_exp_travel', name: 'เดินทาง', type: 'expense', color: '#2563EB', icon: 'car' },
  { idSuffix: 'cat_exp_housing', name: 'ที่พัก', type: 'expense', color: '#4F46E5', icon: 'home' },
  { idSuffix: 'cat_exp_shopping', name: 'ช้อปปิ้ง', type: 'expense', color: '#DB2777', icon: 'shopping-bag' },
  { idSuffix: 'cat_exp_bills', name: 'บิลค่าน้ำค่าไฟ', type: 'expense', color: '#0284C7', icon: 'zap' },
  { idSuffix: 'cat_exp_health', name: 'สุขภาพ', type: 'expense', color: '#DC2626', icon: 'heart-pulse' },
  { idSuffix: 'cat_exp_fun', name: 'ความบันเทิง', type: 'expense', color: '#9333EA', icon: 'film' },
  { idSuffix: 'cat_exp_other', name: 'อื่น ๆ', type: 'expense', color: '#475569', icon: 'tag' },
];

// =====================================================================
// Validation & Security Helpers
// =====================================================================
const COOKIE_NAME = 'samutngern_sid';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_KEY_REGEX = /^\d{2}:\d{2}$/;
const MONTH_KEY_REGEX = /^\d{4}-\d{2}$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_\u0E00-\u0E7F.-]{3,40}$/;
const RECEIPT_DATA_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_AMOUNT = 1_000_000_000;

interface UserRow {
  id: string;
  username: string | null;
  password_hash: string | null;
  is_guest: number;
  display_name: string;
  currency: string;
  date_format: string;
  monthly_savings_goal: number;
  initial_balance: number;
  created_at: number;
  updated_at: number;
}

interface AuthenticatedRequest extends Request {
  authUser?: UserRow;
  sessionTokenHash?: string;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function parseCookies(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const proto = req.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim() === 'https';
  return req.secure;
}

function setSessionCookie(req: Request, res: Response, rawToken: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function createSessionForUser(req: Request, res: Response, userId: string): void {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
  ).run(tokenHash, userId, now + SESSION_TTL_MS, now);
  setSessionCookie(req, res, rawToken);
}

function seedStarterCategoriesForUser(userId: string): void {
  const now = Date.now();
  const stmt = db.prepare(`
    INSERT INTO categories (id, user_id, name, type, color, icon, is_default, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);
  for (const cat of STARTER_CATEGORIES) {
    const id = `${cat.idSuffix}_${crypto.randomBytes(3).toString('hex')}`;
    stmt.run(id, userId, cat.name, cat.type, cat.color, cat.icon, now, now);
  }
}

function serializeUserProfile(row: UserRow) {
  return {
    uid: row.id,
    username: row.username || '',
    isGuest: Boolean(row.is_guest),
    displayName: row.display_name,
    currency: 'THB' as const,
    dateFormat: row.date_format === 'thai_ce' ? 'thai_ce' : 'thai_be',
    monthlySavingsGoal: Number(row.monthly_savings_goal) || 0,
    initialBalance: Number(row.initial_balance) || 0,
  };
}

function serializeCategory(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    name: String(row.name),
    type: String(row.type),
    color: String(row.color),
    icon: String(row.icon),
    isDefault: Boolean(row.is_default),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function serializeTransaction(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    type: String(row.type),
    amount: Number(row.amount),
    categoryId: String(row.category_id),
    categoryName: String(row.category_name),
    categoryColor: String(row.category_color),
    categoryIcon: String(row.category_icon),
    title: String(row.title),
    note: String(row.note || ''),
    dateKey: String(row.date_key),
    timeKey: String(row.time_key),
    occurredAtMs: Number(row.occurred_at_ms),
    hasReceipt: Boolean(row.has_receipt),
    receiptId: String(row.receipt_id || ''),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function serializeBudget(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    monthKey: String(row.month_key),
    categoryId: String(row.category_id),
    categoryName: String(row.category_name),
    limitAmount: Number(row.limit_amount),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function parseOccurredAtMs(dateKey: string, timeKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = timeKey.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
}

// =====================================================================
// Middleware: CSRF Check & Auth Gate
// =====================================================================
function verifySameOriginMutation(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  if (req.get('x-requested-with') !== 'SamutNgern') {
    res.status(403).json({ error: 'คำขอไม่ผ่านการตรวจสอบความปลอดภัย' });
    return;
  }

  const origin = req.get('origin');
  const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  if (origin && expectedHost) {
    try {
      const parsedOrigin = new URL(origin);
      if (parsedOrigin.host !== expectedHost) {
        res.status(403).json({ error: 'ไม่อนุญาตให้ส่งคำขอข้ามโดเมน' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Origin ไม่ถูกต้อง' });
      return;
    }
  }
  next();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[COOKIE_NAME];
  if (!rawToken) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    return;
  }

  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(tokenHash, now) as UserRow | undefined;

  if (!row) {
    res.status(401).json({ error: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง' });
    return;
  }

  req.authUser = row;
  req.sessionTokenHash = tokenHash;
  next();
}

// =====================================================================
// Express App & API Routes
// =====================================================================
const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));
app.use('/api', verifySameOriginMutation);

// 1. Auth Routes
app.get('/api/auth/me', (req: AuthenticatedRequest, res: Response) => {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[COOKIE_NAME];
  if (!rawToken) {
    res.json({ user: null });
    return;
  }

  const tokenHash = hashToken(rawToken);
  const user = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(tokenHash, Date.now()) as UserRow | undefined;

  if (!user) {
    clearSessionCookie(req, res);
    res.json({ user: null });
    return;
  }

  res.json({ user: serializeUserProfile(user) });
});

app.post('/api/auth/instant', (req: Request, res: Response) => {
  const userId = generateId('usr');
  const now = Date.now();
  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO users (id, username, password_hash, is_guest, display_name, currency, date_format, monthly_savings_goal, created_at, updated_at)
       VALUES (?, NULL, NULL, 1, ?, 'THB', 'thai_be', 5000, ?, ?)`,
    ).run(userId, 'ผู้ใช้งานสมุดเงิน', now, now);

    seedStarterCategoriesForUser(userId);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Instant account creation failed:', err);
    res.status(500).json({ error: 'ไม่สามารถสร้างสมุดบัญชีได้' });
    return;
  }

  createSessionForUser(req, res, userId);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as UserRow;
  res.status(201).json({ user: serializeUserProfile(user) });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const rawDisplay = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';

  if (!USERNAME_REGEX.test(rawUsername)) {
    res.status(400).json({ error: 'ชื่อผู้ใช้ต้องมีความยาว 3–40 ตัวอักษร (ตัวอักษรไทย/อังกฤษ ตัวเลข . _ -)' });
    return;
  }
  if (password.length < 6 || password.length > 100) {
    res.status(400).json({ error: 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร' });
    return;
  }

  const normalizedUsername = rawUsername.toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(normalizedUsername);
  if (existing) {
    res.status(409).json({ error: 'ชื่อผู้ใช้นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น' });
    return;
  }

  const userId = generateId('usr');
  const displayName = (rawDisplay || rawUsername).slice(0, 80);
  const passwordHash = hashPassword(password);
  const now = Date.now();

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO users (id, username, password_hash, is_guest, display_name, currency, date_format, monthly_savings_goal, created_at, updated_at)
       VALUES (?, ?, ?, 0, ?, 'THB', 'thai_be', 5000, ?, ?)`,
    ).run(userId, normalizedUsername, passwordHash, displayName, now, now);

    seedStarterCategoriesForUser(userId);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Register failed:', err);
    res.status(500).json({ error: 'ไม่สามารถสมัครสมาชิกได้' });
    return;
  }

  createSessionForUser(req, res, userId);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as UserRow;
  res.status(201).json({ user: serializeUserProfile(user) });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!rawUsername || !password) {
    res.status(400).json({ error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' });
    return;
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(rawUsername) as UserRow | undefined;
  if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    return;
  }

  createSessionForUser(req, res, user.id);
  res.json({ user: serializeUserProfile(user) });
});

app.post('/api/auth/claim', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const currentUser = req.authUser!;
  if (!currentUser.is_guest) {
    res.status(400).json({ error: 'บัญชีนี้ได้ตั้งชื่อผู้ใช้และรหัสผ่านไว้แล้ว' });
    return;
  }

  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!USERNAME_REGEX.test(rawUsername)) {
    res.status(400).json({ error: 'ชื่อผู้ใช้ต้องมีความยาว 3–40 ตัวอักษร' });
    return;
  }
  if (password.length < 6 || password.length > 100) {
    res.status(400).json({ error: 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร' });
    return;
  }

  const normalizedUsername = rawUsername.toLowerCase();
  const conflict = db
    .prepare('SELECT id FROM users WHERE username = ? AND id != ?')
    .get(normalizedUsername, currentUser.id);
  if (conflict) {
    res.status(409).json({ error: 'ชื่อผู้ใช้นี้มีผู้ใช้งานแล้ว' });
    return;
  }

  const passwordHash = hashPassword(password);
  const now = Date.now();
  db.prepare(
    'UPDATE users SET username = ?, password_hash = ?, is_guest = 0, updated_at = ? WHERE id = ?',
  ).run(normalizedUsername, passwordHash, now, currentUser.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(currentUser.id) as unknown as UserRow;
  res.json({ user: serializeUserProfile(updated) });
});

app.post('/api/auth/logout', (req: AuthenticatedRequest, res: Response) => {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[COOKIE_NAME];
  if (rawToken) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken));
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

// 2. User Settings & Balance
app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.id;
  const current = req.authUser!;

  const displayName =
    req.body?.displayName !== undefined
      ? typeof req.body.displayName === 'string'
        ? req.body.displayName.trim().slice(0, 80)
        : ''
      : current.display_name;
  const dateFormat =
    req.body?.dateFormat !== undefined
      ? req.body.dateFormat === 'thai_ce'
        ? 'thai_ce'
        : 'thai_be'
      : current.date_format;
  const monthlySavingsGoal =
    req.body?.monthlySavingsGoal !== undefined
      ? Number(req.body.monthlySavingsGoal)
      : Number(current.monthly_savings_goal);
  const initialBalance =
    req.body?.initialBalance !== undefined
      ? Number(req.body.initialBalance)
      : Number(current.initial_balance || 0);

  if (!displayName) {
    res.status(400).json({ error: 'กรุณาระบุชื่อผู้ใช้งาน' });
    return;
  }
  if (!Number.isFinite(monthlySavingsGoal) || monthlySavingsGoal < 0 || monthlySavingsGoal > MAX_AMOUNT) {
    res.status(400).json({ error: 'เป้าหมายเงินออมไม่ถูกต้อง' });
    return;
  }
  if (!Number.isFinite(initialBalance) || initialBalance < -MAX_AMOUNT || initialBalance > MAX_AMOUNT) {
    res.status(400).json({ error: 'ยอดเงินตั้งต้นไม่ถูกต้อง' });
    return;
  }

  db.prepare(
    'UPDATE users SET display_name = ?, date_format = ?, monthly_savings_goal = ?, initial_balance = ?, updated_at = ? WHERE id = ?',
  ).run(
    displayName,
    dateFormat,
    Math.round(monthlySavingsGoal * 100) / 100,
    Math.round(initialBalance * 100) / 100,
    Date.now(),
    uid,
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(uid) as unknown as UserRow;
  res.json({ user: serializeUserProfile(updated) });
});

// 3. Initial Workspace Bootstrap
app.get('/api/finance/state', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.id;
  const txLimit = Math.min(2000, Math.max(100, Number(req.query.limit) || 500));

  const categories = db
    .prepare('SELECT * FROM categories WHERE user_id = ? ORDER BY name ASC')
    .all(uid)
    .map((r) => serializeCategory(r as Record<string, unknown>));

  const transactions = db
    .prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY occurred_at_ms DESC LIMIT ?')
    .all(uid, txLimit)
    .map((r) => serializeTransaction(r as Record<string, unknown>));

  const budgets = db
    .prepare('SELECT * FROM budgets WHERE user_id = ? ORDER BY month_key DESC')
    .all(uid)
    .map((r) => serializeBudget(r as Record<string, unknown>));

  res.json({ categories, transactions, budgets });
});

// 4. Categories CRUD
app.post('/api/categories', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.id;
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 50) : '';
  const type = req.body?.type === 'income' || req.body?.type === 'expense' ? req.body.type : null;
  const color = typeof req.body?.color === 'string' ? req.body.color.trim() : '';
  const icon = typeof req.body?.icon === 'string' ? req.body.icon.trim().slice(0, 32) : 'tag';

  if (!name) {
    res.status(400).json({ error: 'กรุณาระบุชื่อหมวดหมู่' });
    return;
  }
  if (!type) {
    res.status(400).json({ error: 'ประเภทหมวดหมู่ไม่ถูกต้อง' });
    return;
  }
  if (!HEX_COLOR_REGEX.test(color)) {
    res.status(400).json({ error: 'รหัสสีไม่ถูกต้อง' });
    return;
  }
  if (!ID_REGEX.test(icon)) {
    res.status(400).json({ error: 'ไอคอนไม่ถูกต้อง' });
    return;
  }

  const id = generateId('cat');
  const now = Date.now();
  db.prepare(
    `INSERT INTO categories (id, user_id, name, type, color, icon, is_default, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
  ).run(id, uid, name, type, color, icon, now, now);

  const created = db.prepare('SELECT * FROM categories WHERE id = ? AND user_id = ?').get(id, uid);
  res.status(201).json({ category: serializeCategory(created as Record<string, unknown>) });
});

app.put('/api/categories/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.id;
  const catId = req.params.id;
  if (!ID_REGEX.test(catId)) {
    res.status(400).json({ error: 'รหัสหมวดหมู่ไม่ถูกต้อง' });
    return;
  }

  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 50) : '';
  const type = req.body?.type === 'income' || req.body?.type === 'expense' ? req.body.type : null;
  const color = typeof req.body?.color === 'string' ? req.body.color.trim() : '';
  const icon = typeof req.body?.icon === 'string' ? req.body.icon.trim().slice(0, 32) : 'tag';

  if (!name || !type || !HEX_COLOR_REGEX.test(color) || !ID_REGEX.test(icon)) {
    res.status(400).json({ error: 'ข้อมูลหมวดหมู่ไม่ถูกต้อง' });
    return;
  }

  const info = db
    .prepare(
      `UPDATE categories SET name = ?, type = ?, color = ?, icon = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
    )
    .run(name, type, color, icon, Date.now(), catId, uid);

  if (info.changes === 0) {
    res.status(404).json({ error: 'ไม่พบหมวดหมู่นี้' });
    return;
  }

  const updated = db.prepare('SELECT * FROM categories WHERE id = ? AND user_id = ?').get(catId, uid);
  res.json({ category: serializeCategory(updated as Record<string, unknown>) });
});

app.delete('/api/categories/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.id;
  const catId = req.params.id;
  if (!ID_REGEX.test(catId)) {
    res.status(400).json({ error: 'รหัสหมวดหมู่ไม่ถูกต้อง' });
    return;
  }

  db.prepare('DELETE FROM categories WHERE id = ? AND user_id = ?').run(catId, uid);
  res.json({ ok: true });
});

// 5. Transactions & Receipts CRUD
app.post('/api/transactions', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.id;
  const type = req.body?.type === 'income' || req.body?.type === 'expense' ? req.body.type : null;
  const amount = Number(req.body?.amount);
  const categoryId = typeof req.body?.categoryId === 'string' ? req.body.categoryId.trim() : '';
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 500) : '';
  const dateKey = typeof req.body?.dateKey === 'string' ? req.body.dateKey.trim() : '';
  const timeKey = typeof req.body?.timeKey === 'string' ? req.body.timeKey.trim() : '';
  const receiptImageData =
    typeof req.body?.receiptImageData === 'string' ? req.body.receiptImageData : null;
  const receiptFileName =
    typeof req.body?.receiptFileName === 'string'
      ? req.body.receiptFileName.trim().slice(0, 120) || 'receipt.jpg'
      : 'receipt.jpg';

  if (!type) {
    res.status(400).json({ error: 'ประเภทรายการไม่ถูกต้อง' });
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    res.status(400).json({ error: 'กรุณาระบุจำนวนเงินที่มากกว่า 0 บาท' });
    return;
  }
  if (!title) {
    res.status(400).json({ error: 'กรุณาระบุชื่อรายการ' });
    return;
  }
  if (!DATE_KEY_REGEX.test(dateKey) || !TIME_KEY_REGEX.test(timeKey)) {
    res.status(400).json({ error: 'รูปแบบวันที่หรือเวลาไม่ถูกต้อง' });
    return;
  }
  if (!ID_REGEX.test(categoryId)) {
    res.status(400).json({ error: 'กรุณาเลือกหมวดหมู่' });
    return;
  }
  if (receiptImageData && (receiptImageData.length > 400_000 || !RECEIPT_DATA_REGEX.test(receiptImageData))) {
    res.status(400).json({ error: 'ไฟล์รูปภาพไม่ถูกต้องหรือมีขนาดใหญ่เกินไป' });
    return;
  }

  const cat = db
    .prepare('SELECT * FROM categories WHERE id = ? AND user_id = ?')
    .get(categoryId, uid) as Record<string, unknown> | undefined;
  if (!cat) {
    res.status(400).json({ error: 'ไม่พบหมวดหมู่ที่เลือก' });
    return;
  }

  const txId = generateId('tx');
  const now = Date.now();
  const occurredAtMs = parseOccurredAtMs(dateKey, timeKey);
  const hasReceipt = Boolean(receiptImageData);
  const receiptId = hasReceipt ? generateId('rc') : '';

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO transactions (
        id, user_id, type, amount, category_id, category_name, category_color, category_icon,
        title, note, date_key, time_key, occurred_at_ms, has_receipt, receipt_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      txId,
      uid,
      type,
      Math.round(amount * 100) / 100,
      String(cat.id),
      String(cat.name),
      String(cat.color),
      String(cat.icon),
      title,
      note,
      dateKey,
      timeKey,
      occurredAtMs,
      hasReceipt ? 1 : 0,
      receiptId,
      now,
      now,
    );

    if (hasReceipt && receiptImageData) {
      db.prepare(
        `INSERT INTO receipts (id, user_id, transaction_id, image_data, file_name, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(receiptId, uid, txId, receiptImageData, receiptFileName, now);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Create transaction error:', err);
    res.status(500).json({ error: 'ไม่สามารถบันทึกรายการได้' });
    return;
  }

  const created = db.prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?').get(txId, uid);
  res.status(201).json({ transaction: serializeTransaction(created as Record<string, unknown>) });
});

app.put('/api/transactions/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.id;
  const txId = req.params.id;
  if (!ID_REGEX.test(txId)) {
    res.status(400).json({ error: 'รหัสรายการไม่ถูกต้อง' });
    return;
  }

  const existing = db
    .prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?')
    .get(txId, uid) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'ไม่พบรายการธุรกรรม' });
    return;
  }

  const type = req.body?.type === 'income' || req.body?.type === 'expense' ? req.body.type : null;
  const amount = Number(req.body?.amount);
  const categoryId = typeof req.body?.categoryId === 'string' ? req.body.categoryId.trim() : '';
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 500) : '';
  const dateKey = typeof req.body?.dateKey === 'string' ? req.body.dateKey.trim() : '';
  const timeKey = typeof req.body?.timeKey === 'string' ? req.body.timeKey.trim() : '';
  const receiptImageData =
    typeof req.body?.receiptImageData === 'string' ? req.body.receiptImageData : null;
  const receiptFileName =
    typeof req.body?.receiptFileName === 'string'
      ? req.body.receiptFileName.trim().slice(0, 120) || 'receipt.jpg'
      : 'receipt.jpg';
  const removeExistingReceipt = Boolean(req.body?.removeExistingReceipt);

  if (!type || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT || !title) {
    res.status(400).json({ error: 'ข้อมูลรายการไม่ครบถ้วนหรือไม่ถูกต้อง' });
    return;
  }
  if (!DATE_KEY_REGEX.test(dateKey) || !TIME_KEY_REGEX.test(timeKey) || !ID_REGEX.test(categoryId)) {
    res.status(400).json({ error: 'รูปแบบวันที่ เวลา หรือหมวดหมู่ไม่ถูกต้อง' });
    return;
  }
  if (receiptImageData && (receiptImageData.length > 400_000 || !RECEIPT_DATA_REGEX.test(receiptImageData))) {
    res.status(400).json({ error: 'ไฟล์รูปภาพไม่ถูกต้องหรือมีขนาดใหญ่เกินไป' });
    return;
  }

  const cat = db
    .prepare('SELECT * FROM categories WHERE id = ? AND user_id = ?')
    .get(categoryId, uid) as Record<string, unknown> | undefined;
  if (!cat) {
    res.status(400).json({ error: 'ไม่พบหมวดหมู่ที่เลือก' });
    return;
  }

  let nextHasReceipt = Boolean(existing.has_receipt);
  let nextReceiptId = String(existing.receipt_id || '');
  const now = Date.now();
  const occurredAtMs = parseOccurredAtMs(dateKey, timeKey);

  db.exec('BEGIN');
  try {
    if (receiptImageData) {
      if (nextReceiptId) {
        db.prepare('DELETE FROM receipts WHERE id = ? AND user_id = ?').run(nextReceiptId, uid);
      }
      const newReceiptId = generateId('rc');
      db.prepare(
        `INSERT INTO receipts (id, user_id, transaction_id, image_data, file_name, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(newReceiptId, uid, txId, receiptImageData, receiptFileName, now);
      nextHasReceipt = true;
      nextReceiptId = newReceiptId;
    } else if (removeExistingReceipt && nextReceiptId) {
      db.prepare('DELETE FROM receipts WHERE id = ? AND user_id = ?').run(nextReceiptId, uid);
      nextHasReceipt = false;
      nextReceiptId = '';
    }

    db.prepare(
      `UPDATE transactions
       SET type = ?, amount = ?, category_id = ?, category_name = ?, category_color = ?, category_icon = ?,
           title = ?, note = ?, date_key = ?, time_key = ?, occurred_at_ms = ?, has_receipt = ?, receipt_id = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
    ).run(
      type,
      Math.round(amount * 100) / 100,
      String(cat.id),
      String(cat.name),
      String(cat.color),
      String(cat.icon),
      title,
      note,
      dateKey,
      timeKey,
      occurredAtMs,
      nextHasReceipt ? 1 : 0,
      nextReceiptId,
      now,
      txId,
      uid,
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Update transaction error:', err);
    res.status(500).json({ error: 'ไม่สามารถแก้ไขรายการได้' });
    return;
  }

  const updated = db.prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?').get(txId, uid);
  res.json({ transaction: serializeTransaction(updated as Record<string, unknown>) });
});

app.delete('/api/transactions/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.id;
  const txId = req.params.id;
  if (!ID_REGEX.test(txId)) {
    res.status(400).json({ error: 'รหัสรายการไม่ถูกต้อง' });
    return;
  }

  const existing = db
    .prepare('SELECT receipt_id FROM transactions WHERE id = ? AND user_id = ?')
    .get(txId, uid) as { receipt_id?: string } | undefined;

  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?').run(txId, uid);
    if (existing?.receipt_id) {
      db.prepare('DELETE FROM receipts WHERE id = ? AND user_id = ?').run(existing.receipt_id, uid);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Delete transaction error:', err);
    res.status(500).json({ error: 'ไม่สามารถลบรายการได้' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/receipts/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.id;
  const receiptId = req.params.id;
  if (!ID_REGEX.test(receiptId)) {
    res.status(400).json({ error: 'รหัสรูปภาพไม่ถูกต้อง' });
    return;
  }

  const rec = db
    .prepare('SELECT * FROM receipts WHERE id = ? AND user_id = ?')
    .get(receiptId, uid) as Record<string, unknown> | undefined;

  if (!rec) {
    res.status(404).json({ error: 'ไม่พบรูปภาพหลักฐาน' });
    return;
  }

  res.json({
    receipt: {
      id: String(rec.id),
      userId: String(rec.user_id),
      transactionId: String(rec.transaction_id),
      imageData: String(rec.image_data),
      fileName: String(rec.file_name),
      createdAt: Number(rec.created_at),
    },
  });
});

// 6. Budgets CRUD
app.put('/api/budgets', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.id;
  const monthKey = typeof req.body?.monthKey === 'string' ? req.body.monthKey.trim() : '';
  const categoryId = typeof req.body?.categoryId === 'string' ? req.body.categoryId.trim() : '';
  const categoryName =
    typeof req.body?.categoryName === 'string'
      ? req.body.categoryName.trim().slice(0, 50) || 'งบประมาณ'
      : 'งบประมาณ';
  const limitAmount = Number(req.body?.limitAmount);

  if (!MONTH_KEY_REGEX.test(monthKey) || !ID_REGEX.test(categoryId)) {
    res.status(400).json({ error: 'ข้อมูลเดือนหรือหมวดหมู่ไม่ถูกต้อง' });
    return;
  }
  if (!Number.isFinite(limitAmount) || limitAmount <= 0 || limitAmount > MAX_AMOUNT) {
    res.status(400).json({ error: 'กรุณาระบุวงเงินงบประมาณที่มากกว่า 0 บาท' });
    return;
  }

  const budgetId = `${monthKey}_${categoryId}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  const now = Date.now();
  const rounded = Math.round(limitAmount * 100) / 100;

  const existing = db
    .prepare('SELECT id FROM budgets WHERE id = ? AND user_id = ?')
    .get(budgetId, uid);

  if (existing) {
    db.prepare(
      'UPDATE budgets SET category_name = ?, limit_amount = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    ).run(categoryName, rounded, now, budgetId, uid);
  } else {
    db.prepare(
      `INSERT INTO budgets (id, user_id, month_key, category_id, category_name, limit_amount, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(budgetId, uid, monthKey, categoryId, categoryName, rounded, now, now);
  }

  const saved = db.prepare('SELECT * FROM budgets WHERE id = ? AND user_id = ?').get(budgetId, uid);
  res.json({ budget: serializeBudget(saved as Record<string, unknown>) });
});

app.delete('/api/budgets/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.id;
  const budgetId = req.params.id;
  if (!ID_REGEX.test(budgetId)) {
    res.status(400).json({ error: 'รหัสงบประมาณไม่ถูกต้อง' });
    return;
  }
  db.prepare('DELETE FROM budgets WHERE id = ? AND user_id = ?').run(budgetId, uid);
  res.json({ ok: true });
});

// =====================================================================
// Vite / Static Frontend Serving
// =====================================================================
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SamutNgern server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
