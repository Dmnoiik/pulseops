import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSeedData } from './seedData.ts';
import type { DatabaseSchema } from './types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
export const DB_PATH = path.join(DATA_DIR, 'db.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function writeDb(data: DatabaseSchema): void {
  ensureDataDir();
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tempPath, DB_PATH);
}

export function resetDb(preserveSessions?: DatabaseSchema['sessions']): DatabaseSchema {
  const seed = createSeedData();
  if (preserveSessions && preserveSessions.length > 0) {
    const validUserIds = new Set(seed.users.map((u) => u.id));
    seed.sessions = preserveSessions.filter((s) => validUserIds.has(s.userId));
  }
  writeDb(seed);
  return seed;
}

export function readDb(): DatabaseSchema {
  ensureDataDir();
  if (!fs.existsSync(DB_PATH)) {
    return resetDb();
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.orders)) {
      return resetDb();
    }
    return parsed;
  } catch {
    return resetDb();
  }
}

export function nextOrderId(db: DatabaseSchema): string {
  const maxNum = db.orders.reduce((max, order) => {
    const match = /^ORD-(\d+)$/.exec(order.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 1000);
  return `ORD-${maxNum + 1}`;
}

export function nextInvoiceId(db: DatabaseSchema): string {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;
  const maxNum = db.invoices.reduce((max, inv) => {
    const match = /^INV-\d{4}-(\d+)$/.exec(inv.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

export function nextTaskId(db: DatabaseSchema): string {
  const maxNum = db.tasks.reduce((max, task) => {
    const match = /^TSK-(\d+)$/.exec(task.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 100);
  return `TSK-${maxNum + 1}`;
}

export function nextUserId(db: DatabaseSchema): string {
  const maxNum = db.users.reduce((max, user) => {
    const match = /^usr-(\d+)$/.exec(user.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `usr-${maxNum + 1}`;
}
