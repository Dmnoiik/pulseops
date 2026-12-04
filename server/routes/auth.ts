import { Router } from 'express';
import {
  createSessionToken,
  extractBearerToken,
  requireAuth,
  revokeSessionToken,
  sanitizeUser,
  type AuthenticatedRequest,
} from '../auth.ts';
import { nextUserId, readDb, writeDb } from '../store.ts';
import type { User } from '../types.ts';

const router = Router();

const AVATAR_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

router.post('/login', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }

  const db = readDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user || user.password !== password) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  if (user.status === 'invited') {
    user.status = 'active';
    writeDb(db);
  }

  const token = createSessionToken(user.id);
  res.json({ token, user: sanitizeUser(user) });
});

router.post('/register', (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const jobTitle = String(req.body?.jobTitle ?? '').trim() || 'Team Member';

  if (name.length < 2) {
    res.status(400).json({ error: 'Name must be at least 2 characters' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please provide a valid email address' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters' });
    return;
  }

  const db = readDb();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists' });
    return;
  }

  const newUser: User = {
    id: nextUserId(db),
    name,
    email,
    password,
    role: 'viewer',
    jobTitle,
    status: 'active',
    avatarColor: AVATAR_COLORS[db.users.length % AVATAR_COLORS.length],
    notifications: {
      emailAlerts: true,
      invoiceReminders: true,
      weeklyDigest: false,
      securityAlerts: true,
    },
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);
  writeDb(db);

  const token = createSessionToken(newUser.id);
  res.status(201).json({ token, user: sanitizeUser(newUser) });
});

router.post('/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) {
    revokeSessionToken(token);
  }
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: sanitizeUser(req.user!) });
});

export default router;
