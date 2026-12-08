import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getDb } from './db.ts';

export interface AuthenticatedSession {
  sessionId: number;
  subjectType: 'customer' | 'admin';
  subjectId: number;
  csrfToken: string;
}

export interface AuthedRequest extends Request {
  auth?: AuthenticatedSession;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash.startsWith('scrypt:')) {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 3) {
    return false;
  }
  const [, salt, originalHex] = parts;
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  const originalBuffer = Buffer.from(originalHex, 'hex');
  if (derivedBuffer.length !== originalBuffer.length) {
    return false;
  }
  return crypto.timingSafeEqual(derivedBuffer, originalBuffer);
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function createSession(subjectType: 'customer' | 'admin', subjectId: number) {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();

  db.prepare(
    `INSERT INTO sessions (token_hash, subject_type, subject_id, csrf_token, expires_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(tokenHash, subjectType, subjectId, csrfToken, expiresAt);

  return { token: rawToken, csrfToken, expiresAt };
}

export function revokeSession(rawToken: string): void {
  const db = getDb();
  db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(hashToken(rawToken));
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function resolveSession(req: Request): AuthenticatedSession | null {
  const rawToken = extractBearerToken(req);
  if (!rawToken) {
    return null;
  }
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, subject_type, subject_id, csrf_token, expires_at
       FROM sessions
       WHERE token_hash = ?`
    )
    .get(hashToken(rawToken)) as
    | {
        id: number;
        subject_type: 'customer' | 'admin';
        subject_id: number;
        csrf_token: string;
        expires_at: string;
      }
    | undefined;

  if (!row) {
    return null;
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare(`DELETE FROM sessions WHERE id = ?`).run(row.id);
    return null;
  }

  return {
    sessionId: row.id,
    subjectType: row.subject_type,
    subjectId: row.subject_id,
    csrfToken: row.csrf_token,
  };
}

export function requireCustomerAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const session = resolveSession(req);
  if (!session || session.subjectType !== 'customer') {
    return res.status(401).json({ error: 'يرجى تسجيل الدخول للمتابعة' });
  }
  const db = getDb();
  const user = db
    .prepare(`SELECT id, is_banned FROM users WHERE id = ?`)
    .get(session.subjectId) as { id: number; is_banned: number } | undefined;

  if (!user) {
    return res.status(401).json({ error: 'جلسة غير صالحة' });
  }
  if (user.is_banned === 1) {
    return res.status(403).json({ error: 'تم تعليق هذا الحساب، يرجى التواصل مع الإدارة' });
  }
  req.auth = session;
  return next();
}

export function requireAdminAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const session = resolveSession(req);
  if (!session || session.subjectType !== 'admin') {
    return res.status(401).json({ error: 'غير مصرح بالوصول إلى لوحة الإدارة' });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const headerCsrf = String(req.headers['x-csrf-token'] ?? '');
    if (!headerCsrf || headerCsrf.length !== session.csrfToken.length) {
      return res.status(403).json({ error: 'تحقق الحماية (CSRF) غير صالح' });
    }
    const validCsrf = crypto.timingSafeEqual(
      Buffer.from(headerCsrf, 'utf8'),
      Buffer.from(session.csrfToken, 'utf8')
    );
    if (!validCsrf) {
      return res.status(403).json({ error: 'تحقق الحماية (CSRF) غير صالح' });
    }
  }
  req.auth = session;
  return next();
}

export function safeUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
