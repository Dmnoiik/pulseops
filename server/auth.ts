import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { readDb, writeDb } from './store.ts';
import type { PublicUser, User, UserRole } from './types.ts';

export interface AuthenticatedRequest extends Request {
  user?: User;
  token?: string;
}

export function sanitizeUser(user: User): PublicUser {
  const { password: _password, ...rest } = user;
  return rest;
}

export function createSessionToken(userId: string): string {
  const db = readDb();
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions.push({
    token,
    userId,
    createdAt: new Date().toISOString(),
  });
  writeDb(db);
  return token;
}

export function revokeSessionToken(token: string): void {
  const db = readDb();
  db.sessions = db.sessions.filter((s) => s.token !== token);
  writeDb(db);
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }

  const db = readDb();
  const session = db.sessions.find((s) => s.token === token);
  if (session) {
    const user = db.users.find((u) => u.id === session.userId);
    if (user) {
      req.user = user;
      req.token = token;
    }
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const db = readDb();
  const session = db.sessions.find((s) => s.token === token);
  if (!session) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }

  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: 'User account not found' });
    return;
  }

  req.user = user;
  req.token = token;
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action' });
      return;
    }
    next();
  };
}
