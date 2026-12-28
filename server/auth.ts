import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  ROLE_DEFAULT_PERMISSIONS,
  hasPermission,
  normalizeInternalRole,
  sanitizePermissions,
  type InternalRole,
  type PermissionKey,
} from '../src/shared/rbac.ts';
import { getRequestIp, getRequestUserAgent, recordAuditEvent, recordSecurityEvent } from './audit.ts';
import { db, getSecurityPolicySettings } from './db.ts';

const RUNTIME_SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export function isSessionSecretConfigured(): boolean {
  return Boolean(process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16);
}

export interface AuthenticatedInternalUser {
  id: string;
  name: string;
  email: string;
  role: InternalRole;
  permissions: PermissionKey[];
  mfaEnabled: boolean;
  sessionId: string;
}

export interface InternalAuthRequest extends Request {
  internalUser?: AuthenticatedInternalUser;
  mfaPendingUserId?: string;
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 10) {
    return 'A senha deve conter no mínimo 10 caracteres.';
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return 'A senha deve incluir letras maiúsculas, minúsculas e ao menos um número.';
  }
  return null;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

interface SessionPayload {
  typ: 'session';
  sid: string;
  uid: string;
  tv: number;
  exp: number;
}

interface MfaChallengePayload {
  typ: 'mfa_verify' | 'mfa_enroll';
  uid: string;
  tv: number;
  exp: number;
}

function signPayload(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', RUNTIME_SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedToken<T>(token: string): T | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', RUNTIME_SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export function createUserSession(params: {
  userId: string;
  tokenVersion: number;
  req: Request;
}): { token: string; sessionId: string; expiresAt: string } {
  const sessionId = crypto.randomUUID();
  const now = Date.now();
  const policy = getSecurityPolicySettings();
  const expiresAt = new Date(now + 1000 * 60 * 60 * 8).toISOString(); // 8h max lifetime
  const idleExpiresAt = new Date(now + 1000 * 60 * policy.sessionIdleMinutes).toISOString();

  db.prepare(
    `INSERT INTO user_sessions
      (id, user_id, token_version, ip, user_agent, created_at, last_seen_at, idle_expires_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    sessionId,
    params.userId,
    params.tokenVersion,
    getRequestIp(params.req),
    getRequestUserAgent(params.req),
    new Date(now).toISOString(),
    new Date(now).toISOString(),
    idleExpiresAt,
    expiresAt,
  );

  const token = signPayload({
    typ: 'session',
    sid: sessionId,
    uid: params.userId,
    tv: params.tokenVersion,
    exp: now + 1000 * 60 * 60 * 8,
  } satisfies SessionPayload);

  return { token, sessionId, expiresAt };
}

export function createMfaChallengeToken(params: {
  userId: string;
  tokenVersion: number;
  mode: 'mfa_verify' | 'mfa_enroll';
}): string {
  return signPayload({
    typ: params.mode,
    uid: params.userId,
    tv: params.tokenVersion,
    exp: Date.now() + 1000 * 60 * 10, // 10 min
  } satisfies MfaChallengePayload);
}

export function verifyMfaChallengeToken(
  token: string,
  allowedModes: Array<'mfa_verify' | 'mfa_enroll'>,
): MfaChallengePayload | null {
  const payload = verifySignedToken<MfaChallengePayload>(token);
  if (!payload || !allowedModes.includes(payload.typ)) return null;
  if (!payload.exp || payload.exp < Date.now()) return null;
  return payload;
}

export function revokeSessionById(sessionId: string): void {
  db.prepare('UPDATE user_sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL').run(
    new Date().toISOString(),
    sessionId,
  );
}

export function revokeAllSessionsForUser(userId: string): void {
  const now = new Date().toISOString();
  db.prepare('UPDATE user_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, userId);
  db.prepare('UPDATE internal_users SET token_version = token_version + 1 WHERE id = ?').run(userId);
}

export function verifySessionToken(token: string): AuthenticatedInternalUser | null {
  const payload = verifySignedToken<SessionPayload>(token);
  if (!payload || payload.typ !== 'session' || !payload.exp || payload.exp < Date.now()) {
    return null;
  }

  const session = db
    .prepare(
      `SELECT id, user_id, token_version, idle_expires_at, expires_at, revoked_at
       FROM user_sessions WHERE id = ? AND user_id = ?`,
    )
    .get(payload.sid, payload.uid) as
    | {
        id: string;
        user_id: string;
        token_version: number;
        idle_expires_at: string;
        expires_at: string;
        revoked_at: string | null;
      }
    | undefined;

  if (!session || session.revoked_at) return null;
  const nowMs = Date.now();
  if (new Date(session.expires_at).getTime() < nowMs || new Date(session.idle_expires_at).getTime() < nowMs) {
    revokeSessionById(session.id);
    return null;
  }

  // Sliding idle expiration refresh
  const policy = getSecurityPolicySettings();
  const nextIdle = new Date(nowMs + policy.sessionIdleMinutes * 60_000).toISOString();
  db.prepare('UPDATE user_sessions SET last_seen_at = ?, idle_expires_at = ? WHERE id = ?').run(
    new Date(nowMs).toISOString(),
    nextIdle,
    session.id,
  );

  if (payload.uid === 'env-admin') {
    return {
      id: 'env-admin',
      name: 'Administrador de Ambiente',
      email: 'admin@onboard360.example',
      role: 'superadmin',
      permissions: [...ROLE_DEFAULT_PERMISSIONS.superadmin],
      mfaEnabled: false,
      sessionId: session.id,
    };
  }

  const row = db
    .prepare(
      `SELECT id, name, email, role, permissions_json, mfa_enabled, active, token_version
       FROM internal_users WHERE id = ?`,
    )
    .get(payload.uid) as
    | {
        id: string;
        name: string;
        email: string;
        role: string;
        permissions_json: string | null;
        mfa_enabled: number;
        active: number;
        token_version: number;
      }
    | undefined;

  if (!row || row.active !== 1 || row.token_version !== payload.tv || row.token_version !== session.token_version) {
    return null;
  }

  const role = normalizeInternalRole(row.role);
  let permissions: PermissionKey[] = [...ROLE_DEFAULT_PERMISSIONS[role]];
  if (row.permissions_json) {
    try {
      permissions = sanitizePermissions(JSON.parse(row.permissions_json), role);
    } catch {
      permissions = [...ROLE_DEFAULT_PERMISSIONS[role]];
    }
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role,
    permissions,
    mfaEnabled: row.mfa_enabled === 1,
    sessionId: session.id,
  };
}

export function isEnvPasscodeConfigured(): boolean {
  return Boolean(process.env.ONBOARD360_ADMIN_PASSCODE && process.env.ONBOARD360_ADMIN_PASSCODE.trim().length > 0);
}

export function verifyEnvPasscode(candidate: string): boolean {
  const configured = process.env.ONBOARD360_ADMIN_PASSCODE?.trim();
  if (!configured) return false;
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(configured, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function requireInternalAuth(req: InternalAuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    recordSecurityEvent({
      eventType: 'unauthenticated_admin_access',
      severity: 'medium',
      req,
      details: 'Tentativa de acesso a rota administrativa sem token Bearer.',
    });
    res.status(401).json({ error: 'Autenticação interna necessária.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const user = verifySessionToken(token);
  if (!user) {
    recordSecurityEvent({
      eventType: 'invalid_or_expired_session',
      severity: 'medium',
      req,
      details: 'Token de sessão inválido, revogado ou expirado.',
    });
    res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
    return;
  }
  req.internalUser = user;
  next();
}

export function requirePermission(permission: PermissionKey) {
  return (req: InternalAuthRequest, res: Response, next: NextFunction): void => {
    const user = req.internalUser;
    if (!user) {
      res.status(401).json({ error: 'Autenticação interna necessária.' });
      return;
    }
    if (!hasPermission(user.permissions, permission)) {
      recordAuditEvent({
        eventType: 'permission_denied',
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: `Acesso negado à permissão ${permission}`,
        targetType: 'route',
        targetId: req.originalUrl,
        result: 'blocked',
        req,
        metadata: { requiredPermission: permission, method: req.method },
      });
      recordSecurityEvent({
        eventType: 'rbac_permission_denied',
        severity: 'medium',
        req,
        details: `Usuário ${user.email} (${user.role}) tentou executar ação sem permissão "${permission}".`,
      });
      res.status(403).json({
        error: `Acesso negado. Seu perfil não possui a permissão necessária (${permission}).`,
      });
      return;
    }
    next();
  };
}
