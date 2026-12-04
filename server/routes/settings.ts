import { Router } from 'express';
import { optionalAuth, requireAuth, requireRole, sanitizeUser, type AuthenticatedRequest } from '../auth.ts';
import { readDb, resetDb, writeDb } from '../store.ts';
import type { CurrencyCode, LanguageCode } from '../types.ts';

const router = Router();

const VALID_CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'PLN'];
const VALID_LANGUAGES: LanguageCode[] = ['en', 'pl'];

router.get('/', optionalAuth, (req: AuthenticatedRequest, res) => {
  const db = readDb();
  res.json({
    profile: req.user ? sanitizeUser(req.user) : null,
    notifications: req.user ? req.user.notifications : null,
    workspace: db.settings,
  });
});

router.patch('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const jobTitle = String(req.body?.jobTitle ?? '').trim();

  if (name.length < 2) {
    res.status(400).json({ error: 'Name must be at least 2 characters' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please provide a valid email address' });
    return;
  }

  const db = readDb();
  const duplicate = db.users.find(
    (u) => u.id !== req.user!.id && u.email.toLowerCase() === email,
  );
  if (duplicate) {
    res.status(409).json({ error: 'Email is already used by another team member' });
    return;
  }

  const user = db.users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  user.name = name;
  user.email = email;
  user.jobTitle = jobTitle || user.jobTitle;

  writeDb(db);
  res.json({ user: sanitizeUser(user) });
});

router.patch('/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDb();
  const user = db.users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  user.notifications = {
    emailAlerts: Boolean(req.body?.emailAlerts || user.notifications.emailAlerts),
    invoiceReminders: Boolean(req.body?.invoiceReminders || user.notifications.invoiceReminders),
    weeklyDigest: Boolean(req.body?.weeklyDigest || user.notifications.weeklyDigest),
    securityAlerts: Boolean(req.body?.securityAlerts || user.notifications.securityAlerts),
  };

  writeDb(db);
  res.json({ notifications: user.notifications, user: sanitizeUser(user) });
});

router.patch('/workspace', requireAuth, (req, res) => {
  const db = readDb();
  const next = { ...db.settings };

  if (req.body?.companyName !== undefined) {
    const companyName = String(req.body.companyName).trim();
    if (!companyName) {
      res.status(400).json({ error: 'Company name cannot be empty' });
      return;
    }
    next.companyName = companyName;
  }

  if (req.body?.currency !== undefined) {
    const currency = String(req.body.currency) as CurrencyCode;
    if (!VALID_CURRENCIES.includes(currency)) {
      res.status(400).json({ error: 'Unsupported currency' });
      return;
    }
    next.currency = currency;
  }

  if (req.body?.defaultTaxRate !== undefined) {
    const rate = Number(req.body.defaultTaxRate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
      res.status(400).json({ error: 'Default tax rate must be between 0 and 100%' });
      return;
    }
    next.defaultTaxRate = rate;
  }

  if (req.body?.compactMode !== undefined) {
    next.compactMode = Boolean(req.body.compactMode);
  }

  if (req.body?.language !== undefined) {
    const language = String(req.body.language) as LanguageCode;
    if (!VALID_LANGUAGES.includes(language)) {
      res.status(400).json({ error: 'Unsupported language' });
      return;
    }
    next.language = language;
  }

  db.settings = next;
  writeDb(db);
  res.json({ workspace: next });
});

router.post('/reset', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
  const currentDb = readDb();
  const preservedSessions = req.token
    ? currentDb.sessions.filter((s) => s.token === req.token)
    : [];
  const nextDb = resetDb(preservedSessions);
  const currentUser = nextDb.users.find((u) => u.id === req.user!.id);

  res.json({
    reset: true,
    workspace: nextDb.settings,
    user: currentUser ? sanitizeUser(currentUser) : undefined,
  });
});

export default router;
