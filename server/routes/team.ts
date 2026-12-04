import { Router } from 'express';
import { requireAuth, requireRole, sanitizeUser, type AuthenticatedRequest } from '../auth.ts';
import { nextUserId, readDb, writeDb } from '../store.ts';
import type { User, UserRole } from '../types.ts';

const router = Router();

const VALID_ROLES: UserRole[] = ['admin', 'manager', 'viewer'];
const AVATAR_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

router.get('/', (_req, res) => {
  const db = readDb();
  res.json({ data: db.users.map(sanitizeUser) });
});

router.post('/invite', requireAuth, requireRole('admin'), (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim();
  const role = String(req.body?.role ?? 'viewer') as UserRole;
  const jobTitle = String(req.body?.jobTitle ?? '').trim() || 'Team Member';

  if (name.length < 2) {
    res.status(400).json({ error: 'Name must be at least 2 characters' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please provide a valid email address' });
    return;
  }
  if (!VALID_ROLES.includes(role)) {
    res.status(400).json({ error: 'Invalid role' });
    return;
  }

  const db = readDb();
  if (db.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'A team member with this email already exists' });
    return;
  }

  const invitedUser: User = {
    id: nextUserId(db),
    name,
    email,
    password: 'Member123!',
    role,
    jobTitle,
    status: 'invited',
    avatarColor: AVATAR_COLORS[db.users.length % AVATAR_COLORS.length],
    notifications: {
      emailAlerts: true,
      invoiceReminders: true,
      weeklyDigest: false,
      securityAlerts: true,
    },
    createdAt: new Date().toISOString(),
  };

  db.users.push(invitedUser);
  writeDb(db);
  res.status(201).json({ data: sanitizeUser(invitedUser) });
});

router.patch('/:id', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
  const db = readDb();
  const index = db.users.findIndex((u) => u.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Team member not found' });
    return;
  }

  const target = { ...db.users[index] };

  if (req.body?.role !== undefined) {
    const role = String(req.body.role) as UserRole;
    if (!VALID_ROLES.includes(role)) {
      res.status(400).json({ error: 'Invalid role' });
      return;
    }
    if (target.id === req.user!.id && role !== 'admin') {
      const otherAdmins = db.users.filter((u) => u.id !== target.id && u.role === 'admin');
      if (otherAdmins.length === 0) {
        res.status(400).json({ error: 'Cannot demote the only administrator' });
        return;
      }
    }
    target.role = role;
  }

  if (req.body?.jobTitle !== undefined) {
    target.jobTitle = String(req.body.jobTitle).trim() || target.jobTitle;
  }

  if (req.body?.status !== undefined && (req.body.status === 'active' || req.body.status === 'invited')) {
    target.status = req.body.status;
  }

  db.users[index] = target;
  writeDb(db);
  res.json({ data: sanitizeUser(target) });
});

router.delete('/:id', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
  if (req.params.id === req.user!.id) {
    res.status(400).json({ error: 'You cannot remove your own account' });
    return;
  }

  const db = readDb();
  const index = db.users.findIndex((u) => u.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Team member not found' });
    return;
  }

  const [removed] = db.users.splice(index, 1);
  db.sessions = db.sessions.filter((s) => s.userId !== removed.id);
  writeDb(db);
  res.json({ deleted: true, id: removed.id });
});

export default router;
