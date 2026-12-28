import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Request, Response } from 'express';
import { Router } from 'express';
import QRCode from 'qrcode';
import {
  DATA_SUBJECT_REQUEST_LABELS,
  type DataSubjectRequestType,
  type SupplierProcessorInfo,
} from '../src/shared/legalSchema.ts';
import { isValidEmail } from '../src/shared/onboardingSchema.ts';
import {
  INTERNAL_ROLES,
  ROLE_DEFAULT_PERMISSIONS,
  hasPermission,
  normalizeInternalRole,
  sanitizePermissions,
  type InternalRole,
  type PermissionKey,
} from '../src/shared/rbac.ts';
import {
  getRequestIp,
  getRequestUserAgent,
  recordAuditEvent,
  recordSecurityEvent,
  verifyAuditChain,
} from './audit.ts';
import {
  createMfaChallengeToken,
  createUserSession,
  hashPassword,
  isSessionSecretConfigured,
  requireInternalAuth,
  requirePermission,
  revokeAllSessionsForUser,
  validatePasswordStrength,
  verifyMfaChallengeToken,
  verifyPassword,
  verifySessionToken,
  type InternalAuthRequest,
} from './auth.ts';
import {
  buildOtpAuthUri,
  decryptAtRestBuffer,
  encryptAtRestBuffer,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  isEncryptionKeyConfigured,
  unwrapMfaSecret,
  verifyTotpCode,
  wrapMfaSecret,
} from './crypto.ts';
import {
  BACKUPS_DIR,
  db,
  getLegalAndPrivacyConfig,
  getSecurityPolicySettings,
  getSettingsMap,
} from './db.ts';
import { createRateLimiter } from './securityMiddleware.ts';

export const securityGovRouter = Router();

const publicLegalLimiter = createRateLimiter({ name: 'public_legal', windowMs: 60_000, max: 30 });
const mfaLimiter = createRateLimiter({ name: 'mfa_verify', windowMs: 5 * 60_000, max: 20 });

// Helper for MFA setup sign-off token (avoids trusting client-supplied raw secret)
const MFA_SETUP_SIGN_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

function signMfaSetupPayload(payload: { uid: string; secret: string; exp: number }): string {
  const enc = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', MFA_SETUP_SIGN_KEY).update(enc).digest('base64url');
  return `${enc}.${sig}`;
}

function verifyMfaSetupPayload(token: string): { uid: string; secret: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [enc, sig] = parts;
  const expected = crypto.createHmac('sha256', MFA_SETUP_SIGN_KEY).update(enc).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(enc, 'base64url').toString('utf8')) as {
      uid: string;
      secret: string;
      exp: number;
    };
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function resolveUserForMfaEnrollment(req: Request): { id: string; email: string; name: string; role: InternalRole; tokenVersion: number; fromChallenge: boolean } | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const user = verifySessionToken(authHeader.slice(7).trim());
    if (user && user.id !== 'env-admin') {
      const row = db.prepare('SELECT token_version FROM internal_users WHERE id = ?').get(user.id) as
        | { token_version: number }
        | undefined;
      return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tokenVersion: row?.token_version ?? 1,
        fromChallenge: false,
      };
    }
  }

  const challengeToken = typeof req.body?.mfaChallengeToken === 'string' ? req.body.mfaChallengeToken : '';
  if (challengeToken) {
    const challenge = verifyMfaChallengeToken(challengeToken, ['mfa_enroll']);
    if (!challenge) return null;
    const row = db
      .prepare('SELECT id, email, name, role, active, token_version FROM internal_users WHERE id = ?')
      .get(challenge.uid) as
      | { id: string; email: string; name: string; role: string; active: number; token_version: number }
      | undefined;
    if (!row || row.active !== 1 || row.token_version !== challenge.tv) return null;
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      role: normalizeInternalRole(row.role),
      tokenVersion: row.token_version,
      fromChallenge: true,
    };
  }
  return null;
}

// ==========================================
// 1. PUBLIC LEGAL, PRIVACY & COOKIE ROUTES
// ==========================================

securityGovRouter.get('/legal/config', (_req, res) => {
  res.json({
    legalConfig: getLegalAndPrivacyConfig(),
    termsConfig: getSettingsMap(),
  });
});

securityGovRouter.post('/privacy/requests', publicLegalLimiter, (req, res) => {
  const requesterName = typeof req.body?.requesterName === 'string' ? req.body.requesterName.trim() : '';
  const requesterEmail = typeof req.body?.requesterEmail === 'string' ? req.body.requesterEmail.trim().toLowerCase() : '';
  const requesterDocument = typeof req.body?.requesterDocument === 'string' ? req.body.requesterDocument.trim() : '';
  const companyName = typeof req.body?.companyName === 'string' ? req.body.companyName.trim() : '';
  const requestType = typeof req.body?.requestType === 'string' ? req.body.requestType.trim() : '';
  const details = typeof req.body?.details === 'string' ? req.body.details.trim() : '';

  if (requesterName.length < 2) {
    res.status(400).json({ error: 'Informe seu nome completo.' });
    return;
  }
  if (!isValidEmail(requesterEmail)) {
    res.status(400).json({ error: 'Informe um e-mail válido para retorno.' });
    return;
  }
  if (!(requestType in DATA_SUBJECT_REQUEST_LABELS)) {
    res.status(400).json({ error: 'Selecione um tipo válido de solicitação de titular.' });
    return;
  }
  if (details.length < 10) {
    res.status(400).json({ error: 'Descreva sua solicitação com pelo menos 10 caracteres.' });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const datePart = now.slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  const protocol = `LGPD-${datePart}-${randPart}`;

  db.prepare(
    `INSERT INTO data_subject_requests
      (id, protocol, requester_name, requester_email, requester_document, company_name, request_type, details, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'aberta', ?, ?)`,
  ).run(
    id,
    protocol,
    requesterName,
    requesterEmail,
    requesterDocument.slice(0, 40),
    companyName.slice(0, 160),
    requestType,
    details.slice(0, 2000),
    now,
    now,
  );

  recordAuditEvent({
    eventType: 'privacy_request_created',
    actorId: 'titular',
    actorName: requesterName,
    actorRole: 'titular',
    action: `Solicitação de titular registrada (${protocol})`,
    targetType: 'data_subject_request',
    targetId: id,
    clientName: companyName,
    result: 'success',
    req,
    metadata: {
      protocol,
      requestType: DATA_SUBJECT_REQUEST_LABELS[requestType as DataSubjectRequestType],
    },
  });

  res.status(201).json({
    id,
    protocol,
    status: 'aberta',
    createdAt: now,
  });
});

securityGovRouter.post('/privacy/cookies-consent', publicLegalLimiter, (req, res) => {
  const visitorId = typeof req.body?.visitorId === 'string' && req.body.visitorId.trim()
    ? req.body.visitorId.trim().slice(0, 80)
    : crypto.randomUUID();
  const preferences = Boolean(req.body?.preferences);
  const analytics = Boolean(req.body?.analytics);
  const marketing = Boolean(req.body?.marketing);
  const rawAction = req.body?.actionType;
  const actionType =
    rawAction === 'accept_all' || rawAction === 'reject_non_essential' || rawAction === 'custom'
      ? rawAction
      : 'custom';

  const legal = getLegalAndPrivacyConfig();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO cookie_consents
      (id, visitor_id, necessary, preferences, analytics, marketing, policy_version, action_type, ip, user_agent, created_at)
     VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    visitorId,
    preferences ? 1 : 0,
    analytics ? 1 : 0,
    marketing ? 1 : 0,
    legal.cookiesPolicyVersion,
    actionType,
    getRequestIp(req),
    getRequestUserAgent(req),
    now,
  );

  res.status(201).json({
    id,
    visitorId,
    necessary: true,
    preferences,
    analytics,
    marketing,
    version: legal.cookiesPolicyVersion,
    decidedAt: now,
    actionType,
  });
});

securityGovRouter.post('/legal/terms-acceptance', publicLegalLimiter, (req, res) => {
  const actorType =
    req.body?.actorType === 'client' || req.body?.actorType === 'internal' ? req.body.actorType : 'visitor';
  const actorName = typeof req.body?.actorName === 'string' ? req.body.actorName.trim() : '';
  const actorEmail = typeof req.body?.actorEmail === 'string' ? req.body.actorEmail.trim().toLowerCase() : '';

  if (actorName.length < 2) {
    res.status(400).json({ error: 'Informe seu nome completo para registrar o aceite dos Termos de Uso.' });
    return;
  }
  if (!isValidEmail(actorEmail)) {
    res.status(400).json({ error: 'Informe um e-mail válido para registrar o aceite.' });
    return;
  }

  const legal = getLegalAndPrivacyConfig();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const actorId = crypto.createHash('sha256').update(actorEmail).digest('hex').slice(0, 16);

  db.prepare(
    `INSERT INTO platform_terms_acceptances
      (id, actor_type, actor_id, actor_name, actor_email, terms_version, accepted_at, ip, user_agent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    actorType,
    actorId,
    actorName,
    actorEmail,
    legal.termsOfUseVersion,
    now,
    getRequestIp(req),
    getRequestUserAgent(req),
  );

  recordAuditEvent({
    eventType: 'terms_of_use_accepted',
    actorId,
    actorName,
    actorRole: actorType,
    action: `Termos de Uso da Plataforma aceitos (v${legal.termsOfUseVersion})`,
    targetType: 'terms_of_use',
    targetId: id,
    result: 'success',
    req,
    metadata: { termsVersion: legal.termsOfUseVersion },
  });

  res.status(201).json({
    id,
    termsVersion: legal.termsOfUseVersion,
    acceptedAt: now,
    actorName,
    actorEmail,
  });
});

// ==========================================
// 2. MFA SETUP, CONFIRM & VERIFY ROUTES
// ==========================================

securityGovRouter.post('/auth/mfa/setup', mfaLimiter, async (req, res) => {
  const user = resolveUserForMfaEnrollment(req);
  if (!user) {
    res.status(401).json({ error: 'Sessão ou desafio MFA inválido para configurar autenticação em duas etapas.' });
    return;
  }

  const secret = generateTotpSecret();
  const otpauthUri = buildOtpAuthUri({ email: user.email, secret, issuer: 'Onboard360' });
  const qrCodeDataUrl = await QRCode.toDataURL(otpauthUri, { width: 220, margin: 1 });
  const mfaSetupToken = signMfaSetupPayload({
    uid: user.id,
    secret,
    exp: Date.now() + 1000 * 60 * 10,
  });

  res.json({
    secret,
    otpauthUri,
    qrCodeDataUrl,
    mfaSetupToken,
  });
});

securityGovRouter.post('/auth/mfa/confirm', mfaLimiter, (req, res) => {
  const user = resolveUserForMfaEnrollment(req);
  if (!user) {
    res.status(401).json({ error: 'Sessão ou desafio MFA inválido.' });
    return;
  }

  const setupToken = typeof req.body?.mfaSetupToken === 'string' ? req.body.mfaSetupToken : '';
  const code = typeof req.body?.code === 'string' ? req.body.code : '';
  const setupPayload = verifyMfaSetupPayload(setupToken);
  if (!setupPayload || setupPayload.uid !== user.id) {
    res.status(400).json({ error: 'Token de configuração MFA expirado ou inválido. Gere um novo QR Code.' });
    return;
  }

  if (!verifyTotpCode(setupPayload.secret, code)) {
    recordAuditEvent({
      eventType: 'mfa_setup_failed',
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: 'Falha na confirmação do código TOTP ao ativar MFA',
      targetType: 'user',
      targetId: user.id,
      result: 'failure',
      req,
    });
    res.status(400).json({ error: 'Código de 6 dígitos inválido. Verifique o horário do dispositivo e tente novamente.' });
    return;
  }

  const recoveryCodes = generateRecoveryCodes(6);
  const recoveryHashes = recoveryCodes.map(hashRecoveryCode);
  const wrappedSecret = wrapMfaSecret(setupPayload.secret);

  db.prepare(
    `UPDATE internal_users
     SET mfa_enabled = 1, mfa_secret_enc = ?, mfa_recovery_hashes_json = ?, failed_login_attempts = 0, locked_until = NULL
     WHERE id = ?`,
  ).run(wrappedSecret, JSON.stringify(recoveryHashes), user.id);

  recordAuditEvent({
    eventType: 'mfa_enabled',
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: 'MFA (TOTP) ativado na conta',
    targetType: 'user',
    targetId: user.id,
    result: 'success',
    req,
  });

  if (user.fromChallenge) {
    const dbUser = db
      .prepare('SELECT id, name, email, role, permissions_json, token_version FROM internal_users WHERE id = ?')
      .get(user.id) as {
      id: string;
      name: string;
      email: string;
      role: string;
      permissions_json: string | null;
      token_version: number;
    };
    const role = normalizeInternalRole(dbUser.role);
    const permissions = dbUser.permissions_json
      ? sanitizePermissions(JSON.parse(dbUser.permissions_json), role)
      : [...ROLE_DEFAULT_PERMISSIONS[role]];

    db.prepare('UPDATE internal_users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), user.id);
    const { token } = createUserSession({ userId: user.id, tokenVersion: dbUser.token_version, req });
    recordAuditEvent({
      eventType: 'login_success',
      actorId: user.id,
      actorName: user.name,
      actorRole: role,
      action: 'Login concluído após ativação obrigatória de MFA',
      targetType: 'session',
      targetId: user.id,
      result: 'success',
      req,
    });
    res.json({
      ok: true,
      recoveryCodes,
      token,
      user: {
        id: dbUser.id,
        name: dbUser.name,
        email: dbUser.email,
        role,
        permissions,
        mfaEnabled: true,
      },
    });
    return;
  }

  res.json({ ok: true, recoveryCodes, mfaEnabled: true });
});

securityGovRouter.post('/auth/mfa/verify', mfaLimiter, (req, res) => {
  const challengeToken = typeof req.body?.mfaChallengeToken === 'string' ? req.body.mfaChallengeToken : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

  const challenge = verifyMfaChallengeToken(challengeToken, ['mfa_verify']);
  if (!challenge) {
    res.status(401).json({ error: 'Desafio MFA expirado ou inválido. Faça login novamente.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT id, name, email, role, permissions_json, mfa_enabled, mfa_secret_enc, mfa_recovery_hashes_json, active, token_version
       FROM internal_users WHERE id = ?`,
    )
    .get(challenge.uid) as
    | {
        id: string;
        name: string;
        email: string;
        role: string;
        permissions_json: string | null;
        mfa_enabled: number;
        mfa_secret_enc: string | null;
        mfa_recovery_hashes_json: string | null;
        active: number;
        token_version: number;
      }
    | undefined;

  if (!row || row.active !== 1 || row.token_version !== challenge.tv || !row.mfa_enabled || !row.mfa_secret_enc) {
    res.status(401).json({ error: 'Conta indisponível ou MFA não configurado.' });
    return;
  }

  const secret = unwrapMfaSecret(row.mfa_secret_enc);
  let verified = verifyTotpCode(secret, code);
  let usedRecovery = false;

  if (!verified && row.mfa_recovery_hashes_json) {
    const hashes = JSON.parse(row.mfa_recovery_hashes_json) as string[];
    const candidateHash = hashRecoveryCode(code);
    const idx = hashes.indexOf(candidateHash);
    if (idx !== -1) {
      verified = true;
      usedRecovery = true;
      hashes.splice(idx, 1);
      db.prepare('UPDATE internal_users SET mfa_recovery_hashes_json = ? WHERE id = ?').run(
        JSON.stringify(hashes),
        row.id,
      );
    }
  }

  if (!verified) {
    recordAuditEvent({
      eventType: 'mfa_verify_failed',
      actorId: row.id,
      actorName: row.name,
      actorRole: normalizeInternalRole(row.role),
      action: 'Código MFA inválido',
      targetType: 'session',
      targetId: row.id,
      result: 'failure',
      req,
    });
    recordSecurityEvent({
      eventType: 'mfa_failed',
      severity: 'medium',
      req,
      details: `Falha de verificação MFA para usuário ${row.email}.`,
    });
    res.status(401).json({ error: 'Código MFA ou código de recuperação inválido.' });
    return;
  }

  const role = normalizeInternalRole(row.role);
  const permissions = row.permissions_json
    ? sanitizePermissions(JSON.parse(row.permissions_json), role)
    : [...ROLE_DEFAULT_PERMISSIONS[role]];

  db.prepare('UPDATE internal_users SET last_login_at = ?, failed_login_attempts = 0, locked_until = NULL WHERE id = ?').run(
    new Date().toISOString(),
    row.id,
  );

  const { token } = createUserSession({ userId: row.id, tokenVersion: row.token_version, req });
  recordAuditEvent({
    eventType: 'login_success',
    actorId: row.id,
    actorName: row.name,
    actorRole: role,
    action: usedRecovery ? 'Login autenticado com código de recuperação MFA' : 'Login autenticado com MFA (TOTP)',
    targetType: 'session',
    targetId: row.id,
    result: 'success',
    req,
  });

  res.json({
    token,
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      role,
      permissions,
      mfaEnabled: true,
    },
  });
});

securityGovRouter.post('/auth/mfa/disable', requireInternalAuth, (req: InternalAuthRequest, res) => {
  const user = req.internalUser!;
  if (user.id === 'env-admin') {
    res.status(400).json({ error: 'Conta de ambiente não utiliza MFA persistido em banco.' });
    return;
  }
  const policy = getSecurityPolicySettings();
  if (policy.requireAdminMfa && (user.role === 'superadmin' || user.role === 'admin')) {
    res.status(403).json({
      error: 'A política de segurança exige MFA ativo para perfis Administrador e Superadministrador.',
    });
    return;
  }

  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const row = db.prepare('SELECT password_hash FROM internal_users WHERE id = ?').get(user.id) as
    | { password_hash: string }
    | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Senha atual incorreta.' });
    return;
  }

  db.prepare('UPDATE internal_users SET mfa_enabled = 0, mfa_secret_enc = NULL, mfa_recovery_hashes_json = NULL WHERE id = ?').run(
    user.id,
  );
  recordAuditEvent({
    eventType: 'mfa_disabled',
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: 'MFA desativado pelo próprio usuário',
    targetType: 'user',
    targetId: user.id,
    result: 'success',
    req,
  });
  res.json({ ok: true, mfaEnabled: false });
});

// ==========================================
// 3. RBAC USERS & PERMISSIONS ROUTES
// ==========================================

securityGovRouter.get('/admin/users', requireInternalAuth, requirePermission('users.view'), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT id, name, email, role, permissions_json, active, mfa_enabled, failed_login_attempts,
              locked_until, last_login_at, created_at
       FROM internal_users ORDER BY created_at ASC`,
    )
    .all() as Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    permissions_json: string | null;
    active: number;
    mfa_enabled: number;
    failed_login_attempts: number;
    locked_until: string | null;
    last_login_at: string | null;
    created_at: string;
  }>;

  const users = rows.map((r) => {
    const role = normalizeInternalRole(r.role);
    const permissions = r.permissions_json
      ? sanitizePermissions(JSON.parse(r.permissions_json), role)
      : [...ROLE_DEFAULT_PERMISSIONS[role]];
    return {
      id: r.id,
      name: r.name,
      email: r.email,
      role,
      permissions,
      active: r.active === 1,
      mfaEnabled: r.mfa_enabled === 1,
      failedLoginAttempts: r.failed_login_attempts,
      lockedUntil: r.locked_until,
      lastLoginAt: r.last_login_at,
      createdAt: r.created_at,
    };
  });

  res.json({ users });
});

securityGovRouter.post('/admin/users', requireInternalAuth, requirePermission('users.manage'), (req: InternalAuthRequest, res) => {
  const actor = req.internalUser!;
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const rawRole = typeof req.body?.role === 'string' ? req.body.role : 'analyst';

  if (!INTERNAL_ROLES.includes(rawRole as InternalRole)) {
    res.status(400).json({ error: 'Perfil de acesso inválido.' });
    return;
  }
  const role = rawRole as InternalRole;

  if ((role === 'admin' || role === 'superadmin') && !hasPermission(actor.permissions, 'users.manage_admins')) {
    recordSecurityEvent({
      eventType: 'privilege_escalation_attempt',
      severity: 'high',
      req,
      details: `Usuário ${actor.email} tentou criar conta com perfil ${role} sem permissão users.manage_admins.`,
    });
    res.status(403).json({
      error: 'Apenas usuários com permissão "Gerenciar administradores" podem criar contas Administrador ou Superadministrador.',
    });
    return;
  }

  if (name.length < 2 || !isValidEmail(email)) {
    res.status(400).json({ error: 'Informe nome completo e e-mail corporativo válido.' });
    return;
  }

  const pwdErr = validatePasswordStrength(password);
  if (pwdErr) {
    res.status(400).json({ error: pwdErr });
    return;
  }

  const existing = db.prepare('SELECT id FROM internal_users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'Já existe um usuário interno cadastrado com este e-mail.' });
    return;
  }

  const customPermissions =
    Array.isArray(req.body?.permissions) && hasPermission(actor.permissions, 'permissions.manage')
      ? sanitizePermissions(req.body.permissions, role)
      : [...ROLE_DEFAULT_PERMISSIONS[role]];

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO internal_users
      (id, name, email, role, permissions_json, password_hash, active, mfa_enabled, token_version, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, 0, 1, ?)`,
  ).run(id, name, email, role, JSON.stringify(customPermissions), hashPassword(password), now);

  recordAuditEvent({
    eventType: 'user_created',
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: `Usuário ${name} cadastrado com perfil ${role}`,
    targetType: 'user',
    targetId: id,
    result: 'success',
    req,
    metadata: { createdEmail: email, role, permissionsCount: customPermissions.length },
  });

  res.status(201).json({
    id,
    name,
    email,
    role,
    permissions: customPermissions,
    active: true,
    mfaEnabled: false,
    createdAt: now,
  });
});

securityGovRouter.patch('/admin/users/:id', requireInternalAuth, requirePermission('users.manage'), (req: InternalAuthRequest, res) => {
  const actor = req.internalUser!;
  const target = db
    .prepare('SELECT id, name, email, role, permissions_json, active, mfa_enabled FROM internal_users WHERE id = ?')
    .get(req.params.id) as
    | {
        id: string;
        name: string;
        email: string;
        role: string;
        permissions_json: string | null;
        active: number;
        mfa_enabled: number;
      }
    | undefined;

  if (!target) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  const currentRole = normalizeInternalRole(target.role);
  const nextRole =
    typeof req.body?.role === 'string' && INTERNAL_ROLES.includes(req.body.role as InternalRole)
      ? (req.body.role as InternalRole)
      : currentRole;

  if (
    (currentRole === 'superadmin' || currentRole === 'admin' || nextRole === 'superadmin' || nextRole === 'admin') &&
    !hasPermission(actor.permissions, 'users.manage_admins')
  ) {
    res.status(403).json({ error: 'Permissão users.manage_admins necessária para alterar perfis administrativos.' });
    return;
  }

  const nextActive = typeof req.body?.active === 'boolean' ? req.body.active : target.active === 1;

  // Guard against revoking or demoting the last active superadmin
  if (currentRole === 'superadmin' && (nextRole !== 'superadmin' || !nextActive)) {
    const otherSuper = db
      .prepare("SELECT COUNT(*) AS count FROM internal_users WHERE role = 'superadmin' AND active = 1 AND id != ?")
      .get(target.id) as { count: number };
    if (otherSuper.count === 0) {
      res.status(400).json({ error: 'Não é possível remover ou desativar o único Superadministrador ativo.' });
      return;
    }
  }

  let nextPermissions: PermissionKey[] = target.permissions_json
    ? sanitizePermissions(JSON.parse(target.permissions_json), nextRole)
    : [...ROLE_DEFAULT_PERMISSIONS[nextRole]];

  if (Array.isArray(req.body?.permissions)) {
    if (!hasPermission(actor.permissions, 'permissions.manage')) {
      res.status(403).json({ error: 'Permissão permissions.manage necessária para personalizar permissões.' });
      return;
    }
    nextPermissions = sanitizePermissions(req.body.permissions, nextRole);
  } else if (nextRole !== currentRole) {
    nextPermissions = [...ROLE_DEFAULT_PERMISSIONS[nextRole]];
  }

  const unlockAccount = req.body?.unlockAccount === true;
  const resetMfa = req.body?.resetMfa === true && hasPermission(actor.permissions, 'users.manage_admins');

  db.prepare(
    `UPDATE internal_users
     SET role = ?, permissions_json = ?, active = ?,
         failed_login_attempts = CASE WHEN ? = 1 THEN 0 ELSE failed_login_attempts END,
         locked_until = CASE WHEN ? = 1 THEN NULL ELSE locked_until END,
         mfa_enabled = CASE WHEN ? = 1 THEN 0 ELSE mfa_enabled END,
         mfa_secret_enc = CASE WHEN ? = 1 THEN NULL ELSE mfa_secret_enc END,
         mfa_recovery_hashes_json = CASE WHEN ? = 1 THEN NULL ELSE mfa_recovery_hashes_json END
     WHERE id = ?`,
  ).run(
    nextRole,
    JSON.stringify(nextPermissions),
    nextActive ? 1 : 0,
    unlockAccount ? 1 : 0,
    unlockAccount ? 1 : 0,
    resetMfa ? 1 : 0,
    resetMfa ? 1 : 0,
    resetMfa ? 1 : 0,
    target.id,
  );

  // Immediately revoke existing sessions if role, permissions, or active status changed
  if (!nextActive || nextRole !== currentRole || Array.isArray(req.body?.permissions) || resetMfa) {
    revokeAllSessionsForUser(target.id);
  }

  const justification = typeof req.body?.justification === 'string' ? req.body.justification.trim() : '';
  recordAuditEvent({
    eventType: !nextActive ? 'user_access_revoked' : 'user_permissions_updated',
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: !nextActive
      ? `Acesso revogado para ${target.name}`
      : `Perfil/permissões atualizados para ${target.name} (${nextRole})`,
    targetType: 'user',
    targetId: target.id,
    result: 'success',
    req,
    justification,
    metadata: {
      previousRole: currentRole,
      nextRole,
      active: nextActive,
      permissionsCount: nextPermissions.length,
      resetMfa,
      unlockAccount,
    },
  });

  res.json({
    id: target.id,
    name: target.name,
    email: target.email,
    role: nextRole,
    permissions: nextPermissions,
    active: nextActive,
    mfaEnabled: resetMfa ? false : target.mfa_enabled === 1,
  });
});

// ==========================================
// 4. AUDIT LOGS MODULE
// ==========================================

securityGovRouter.get('/admin/audit-logs', requireInternalAuth, requirePermission('audit.view'), (req, res) => {
  const actorId = typeof req.query.actorId === 'string' ? req.query.actorId.trim() : '';
  const eventType = typeof req.query.eventType === 'string' ? req.query.eventType.trim() : '';
  const result = typeof req.query.result === 'string' ? req.query.result.trim() : '';
  const client = typeof req.query.client === 'string' ? req.query.client.trim().toLowerCase() : '';
  const from = typeof req.query.from === 'string' ? req.query.from.trim() : '';
  const to = typeof req.query.to === 'string' ? req.query.to.trim() : '';
  const limit = Math.max(10, Math.min(300, Number(req.query.limit || 120) || 120));

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (actorId && actorId !== 'all') {
    conditions.push('actor_id = ?');
    params.push(actorId);
  }
  if (eventType && eventType !== 'all') {
    conditions.push('event_type = ?');
    params.push(eventType);
  }
  if (result && result !== 'all') {
    conditions.push('result = ?');
    params.push(result);
  }
  if (from) {
    conditions.push('substr(created_at, 1, 10) >= ?');
    params.push(from);
  }
  if (to) {
    conditions.push('substr(created_at, 1, 10) <= ?');
    params.push(to);
  }
  if (client) {
    conditions.push('(LOWER(client_name) LIKE ? OR LOWER(action) LIKE ?)');
    params.push(`%${client}%`, `%${client}%`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT id, event_type AS eventType, actor_id AS actorId, actor_name AS actorName, actor_role AS actorRole,
              action, target_type AS targetType, target_id AS targetId, client_name AS clientName,
              result, ip, user_agent AS userAgent, justification, metadata_json AS metadataJson,
              entry_hash AS entryHash, created_at AS createdAt
       FROM audit_logs ${whereClause}
       ORDER BY rowid DESC LIMIT ?`,
    )
    .all(...params, limit) as Array<Record<string, unknown>>;

  const eventTypes = db
    .prepare('SELECT DISTINCT event_type AS eventType FROM audit_logs ORDER BY event_type ASC')
    .all() as Array<{ eventType: string }>;

  const actors = db
    .prepare('SELECT DISTINCT actor_id AS actorId, actor_name AS actorName FROM audit_logs ORDER BY actor_name ASC')
    .all() as Array<{ actorId: string; actorName: string }>;

  res.json({
    items: rows.map((r) => ({
      ...r,
      metadata: (() => {
        try {
          return JSON.parse(String(r.metadataJson || '{}'));
        } catch {
          return {};
        }
      })(),
    })),
    eventTypes: eventTypes.map((e) => e.eventType),
    actors,
    chainIntegrity: verifyAuditChain(),
  });
});

// ==========================================
// 5. GOVERNANCE & INDICATORS DASHBOARD
// ==========================================

securityGovRouter.get('/admin/governance', requireInternalAuth, requirePermission('governance.view'), (req, res) => {
  const onboardings = db
    .prepare('SELECT id, status, created_at, completed_at FROM onboardings')
    .all() as Array<{ id: string; status: string; created_at: string; completed_at: string | null }>;

  const totalOnboardings = onboardings.length;
  const pendingStatuses = new Set([
    'link_gerado',
    'aguardando_preenchimento',
    'em_preenchimento',
    'enviado_pelo_cliente',
    'em_analise_interna',
    'aguardando_complementacao',
  ]);
  const pendingOnboardings = onboardings.filter((o) => pendingStatuses.has(o.status)).length;
  const completedOnboardings = onboardings.filter((o) => o.status === 'concluido').length;
  const pendingCorrectionsCount = onboardings.filter((o) => o.status === 'aguardando_complementacao').length;

  const completedDurationsHours = onboardings
    .filter((o) => o.status === 'concluido' && o.completed_at)
    .map((o) => (new Date(o.completed_at!).getTime() - new Date(o.created_at).getTime()) / 3_600_000)
    .filter((h) => Number.isFinite(h) && h >= 0);

  const avgCompletionHours =
    completedDurationsHours.length > 0
      ? Number((completedDurationsHours.reduce((a, b) => a + b, 0) / completedDurationsHours.length).toFixed(1))
      : null;

  const docsAwaitingRow = db
    .prepare(
      `SELECT COUNT(*) AS count FROM onboarding_attachments a
       JOIN onboardings o ON o.id = a.onboarding_id
       WHERE o.status IN ('enviado_pelo_cliente', 'em_analise_interna', 'aguardando_complementacao')`,
    )
    .get() as { count: number };

  const activeUsersRow = db.prepare('SELECT COUNT(*) AS count FROM internal_users WHERE active = 1').get() as {
    count: number;
  };

  const blockedSecurityRow = db
    .prepare('SELECT COUNT(*) AS count FROM security_events WHERE blocked = 1')
    .get() as { count: number };

  const auditCountRow = db.prepare('SELECT COUNT(*) AS count FROM audit_logs').get() as { count: number };

  const privacyCounts = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status IN ('aberta', 'em_analise') THEN 1 ELSE 0 END) AS openCount
       FROM data_subject_requests`,
    )
    .get() as { total: number; openCount: number | null };

  const latestBackup = db
    .prepare(
      `SELECT id, file_name AS fileName, size_bytes AS sizeBytes, sha256, encrypted, status,
              restore_tested_at AS restoreTestedAt, restore_test_result AS restoreTestResult,
              restore_test_details AS restoreTestDetails, created_by_name AS createdByName, created_at AS createdAt
       FROM backup_runs ORDER BY created_at DESC LIMIT 1`,
    )
    .get() as Record<string, unknown> | undefined;

  const legalConfig = getLegalAndPrivacyConfig();
  const securityPolicy = getSecurityPolicySettings();
  const chainIntegrity = verifyAuditChain();
  const encKeyReady = isEncryptionKeyConfigured();
  const sessionSecretReady = isSessionSecretConfigured();
  const httpsDetected = req.secure || req.headers['x-forwarded-proto'] === 'https';

  const adminsWithoutMfaRow = db
    .prepare("SELECT COUNT(*) AS count FROM internal_users WHERE active = 1 AND role IN ('superadmin', 'admin') AND mfa_enabled = 0")
    .get() as { count: number };

  const securityChecks = [
    {
      id: 'encryption_key',
      label: 'Criptografia AES-256-GCM em repouso (ONBOARD360_ENCRYPTION_KEY)',
      status: encKeyReady ? 'ok' : 'pending_config',
      detail: encKeyReady
        ? 'Chave de criptografia configurada no ambiente.'
        : 'Variável ONBOARD360_ENCRYPTION_KEY não configurada no ambiente; novos arquivos/dados ainda não cifrados com chave externa.',
    },
    {
      id: 'session_secret',
      label: 'Chave persistente de assinatura de sessões (SESSION_SECRET)',
      status: sessionSecretReady ? 'ok' : 'pending_config',
      detail: sessionSecretReady
        ? 'SESSION_SECRET configurada no ambiente.'
        : 'Usando segredo gerado em memória (sessões são encerradas ao reiniciar o processo).',
    },
    {
      id: 'admin_mfa',
      label: 'MFA (TOTP) para perfis administrativos',
      status: adminsWithoutMfaRow.count === 0 ? 'ok' : 'warning',
      detail:
        adminsWithoutMfaRow.count === 0
          ? 'Todos os administradores ativos possuem MFA configurado.'
          : `${adminsWithoutMfaRow.count} conta(s) administrativa(s) ainda sem MFA ativado.`,
    },
    {
      id: 'audit_chain',
      label: 'Integridade da trilha de auditoria (cadeia SHA-256)',
      status: chainIntegrity.valid ? 'ok' : 'critical',
      detail: chainIntegrity.valid
        ? `${chainIntegrity.totalEntries} evento(s) íntegro(s) verificados.`
        : `Divergência detectada no registro ${chainIntegrity.brokenAtId}.`,
    },
    {
      id: 'https_transport',
      label: 'Transporte criptografado HTTPS',
      status: httpsDetected ? 'ok' : 'warning',
      detail: httpsDetected
        ? 'Requisição recebida sob contexto TLS/HTTPS.'
        : 'Acesso local/proxy sem cabeçalho HTTPS direto; certifique-se de terminação TLS em produção.',
    },
    {
      id: 'backup_tested',
      label: 'Backup verificado com teste de restauração',
      status: latestBackup && latestBackup.restoreTestResult === 'aprovado' ? 'ok' : 'pending_config',
      detail:
        latestBackup && latestBackup.restoreTestResult === 'aprovado'
          ? `Último teste aprovado em ${new Date(String(latestBackup.restoreTestedAt)).toLocaleString('pt-BR')}.`
          : 'Nenhum teste de restauração de backup executado ainda.',
    },
    {
      id: 'lgpd_controller',
      label: 'Dados do Controlador e Encarregado (LGPD)',
      status:
        legalConfig.controllerLegalName && legalConfig.controllerCnpj && legalConfig.privacyEmail
          ? 'ok'
          : 'pending_config',
      detail:
        legalConfig.controllerLegalName && legalConfig.controllerCnpj && legalConfig.privacyEmail
          ? 'Identificação do controlador e canal de privacidade preenchidos.'
          : 'Há campos obrigatórios da Política de Privacidade pendentes de configuração pelo Controlador.',
    },
  ];

  const openFindingsCount = securityChecks.filter((c) => c.status !== 'ok').length;

  res.json({
    operational: {
      totalOnboardings,
      pendingOnboardings,
      completedOnboardings,
      avgCompletionHours,
      pendingCorrectionsCount,
      documentsAwaitingAnalysis: docsAwaitingRow.count,
      activeUsersCount: activeUsersRow.count,
    },
    securityAndPrivacy: {
      blockedAccessAttempts: blockedSecurityRow.count,
      auditEventsCount: auditCountRow.count,
      openPrivacyRequests: privacyCounts.openCount ?? 0,
      totalPrivacyRequests: privacyCounts.total,
      latestBackup: latestBackup || null,
      openFindingsCount,
      securityChecks,
      policy: securityPolicy,
    },
  });
});

// ==========================================
// 6. ADMIN LEGAL CONFIG & LGPD REQUESTS
// ==========================================

securityGovRouter.get('/admin/legal/config', requireInternalAuth, (req: InternalAuthRequest, res) => {
  if (!hasPermission(req.internalUser!.permissions, 'policies.configure') && !hasPermission(req.internalUser!.permissions, 'governance.view')) {
    res.status(403).json({ error: 'Sem permissão para consultar configurações legais e de segurança.' });
    return;
  }
  res.json({
    legalConfig: getLegalAndPrivacyConfig(),
    securityPolicy: getSecurityPolicySettings(),
  });
});

securityGovRouter.patch('/admin/legal/config', requireInternalAuth, requirePermission('policies.configure'), (req: InternalAuthRequest, res) => {
  const actor = req.internalUser!;
  const legal = (req.body?.legalConfig || {}) as Record<string, unknown>;
  const sec = (req.body?.securityPolicy || {}) as Record<string, unknown>;

  const now = new Date().toISOString();
  const upsert = db.prepare(
    `INSERT INTO app_settings (key, value, updated_at, updated_by)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
  );

  const str = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  upsert.run('privacy_controller_legal_name', str(legal.controllerLegalName, 200), now, actor.name);
  upsert.run('privacy_controller_trade_name', str(legal.controllerTradeName, 160) || 'Onboard360', now, actor.name);
  upsert.run('privacy_controller_cnpj', str(legal.controllerCnpj, 30), now, actor.name);
  upsert.run('privacy_controller_address', str(legal.controllerAddress, 300), now, actor.name);
  upsert.run('privacy_email', str(legal.privacyEmail, 160), now, actor.name);
  upsert.run('privacy_dpo_name', str(legal.dpoName, 160), now, actor.name);
  upsert.run('privacy_dpo_contact', str(legal.dpoContact, 160), now, actor.name);
  upsert.run('privacy_storage_location', str(legal.storageLocation, 300), now, actor.name);
  upsert.run('privacy_retention_criteria', str(legal.retentionCriteria, 1000), now, actor.name);
  upsert.run('privacy_policy_version', str(legal.privacyPolicyVersion, 20) || '1.0', now, actor.name);
  upsert.run('privacy_policy_published_at', str(legal.privacyPolicyPublishedAt, 20) || now.slice(0, 10), now, actor.name);
  upsert.run('terms_use_version', str(legal.termsOfUseVersion, 20) || '1.0', now, actor.name);
  upsert.run('terms_use_published_at', str(legal.termsOfUsePublishedAt, 20) || now.slice(0, 10), now, actor.name);
  upsert.run('cookies_policy_version', str(legal.cookiesPolicyVersion, 20) || '1.0', now, actor.name);
  upsert.run('cookies_policy_published_at', str(legal.cookiesPolicyPublishedAt, 20) || now.slice(0, 10), now, actor.name);
  upsert.run('support_channel', str(legal.supportChannel, 200), now, actor.name);

  if (Array.isArray(legal.suppliers)) {
    const cleanSuppliers: SupplierProcessorInfo[] = legal.suppliers
      .slice(0, 30)
      .map((s) => ({
        name: str((s as SupplierProcessorInfo)?.name, 140),
        purpose: str((s as SupplierProcessorInfo)?.purpose, 240),
        location: str((s as SupplierProcessorInfo)?.location, 140),
        internationalTransfer: Boolean((s as SupplierProcessorInfo)?.internationalTransfer),
      }))
      .filter((s) => s.name.length > 0);
    upsert.run('privacy_suppliers_json', JSON.stringify(cleanSuppliers), now, actor.name);
  }

  if (typeof sec.requireAdminMfa === 'boolean') {
    upsert.run('require_admin_mfa', sec.requireAdminMfa ? 'true' : 'false', now, actor.name);
  }
  if (typeof sec.sessionIdleMinutes === 'number' && Number.isFinite(sec.sessionIdleMinutes)) {
    const clamped = Math.max(5, Math.min(240, Math.round(sec.sessionIdleMinutes)));
    upsert.run('session_idle_minutes', String(clamped), now, actor.name);
  }

  recordAuditEvent({
    eventType: 'policy_updated',
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'Políticas institucionais, parâmetros LGPD e segurança atualizados',
    targetType: 'settings',
    targetId: 'legal_security_config',
    result: 'success',
    req,
  });

  res.json({
    legalConfig: getLegalAndPrivacyConfig(),
    securityPolicy: getSecurityPolicySettings(),
  });
});

securityGovRouter.get('/admin/privacy/requests', requireInternalAuth, (req: InternalAuthRequest, res) => {
  if (!hasPermission(req.internalUser!.permissions, 'privacy.requests_manage') && !hasPermission(req.internalUser!.permissions, 'governance.view')) {
    res.status(403).json({ error: 'Sem permissão para consultar solicitações de titulares.' });
    return;
  }

  const items = db
    .prepare(
      `SELECT id, protocol, requester_name AS requesterName, requester_email AS requesterEmail,
              requester_document AS requesterDocument, company_name AS companyName,
              request_type AS requestType, details, status, resolution_notes AS resolutionNotes,
              handled_by_name AS handledByName, created_at AS createdAt, updated_at AS updatedAt
       FROM data_subject_requests ORDER BY created_at DESC`,
    )
    .all();

  res.json({ items });
});

securityGovRouter.patch(
  '/admin/privacy/requests/:id',
  requireInternalAuth,
  requirePermission('privacy.requests_manage'),
  (req: InternalAuthRequest, res) => {
    const actor = req.internalUser!;
    const existing = db
      .prepare('SELECT id, protocol, status FROM data_subject_requests WHERE id = ?')
      .get(req.params.id) as { id: string; protocol: string; status: string } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Solicitação não encontrada.' });
      return;
    }

    const nextStatus = typeof req.body?.status === 'string' ? req.body.status : existing.status;
    if (!['aberta', 'em_analise', 'concluida', 'indeferida'].includes(nextStatus)) {
      res.status(400).json({ error: 'Status inválido para solicitação de titular.' });
      return;
    }
    const resolutionNotes = typeof req.body?.resolutionNotes === 'string' ? req.body.resolutionNotes.trim().slice(0, 2000) : '';
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE data_subject_requests
       SET status = ?, resolution_notes = ?, handled_by_id = ?, handled_by_name = ?, updated_at = ?
       WHERE id = ?`,
    ).run(nextStatus, resolutionNotes, actor.id, actor.name, now, existing.id);

    recordAuditEvent({
      eventType: 'privacy_request_updated',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: `Solicitação LGPD ${existing.protocol} atualizada para "${nextStatus}"`,
      targetType: 'data_subject_request',
      targetId: existing.id,
      result: 'success',
      req,
      justification: resolutionNotes,
    });

    res.json({ ok: true, status: nextStatus, resolutionNotes, updatedAt: now });
  },
);

// ==========================================
// 7. PROTECTED BACKUPS & RESTORE VERIFICATION
// ==========================================

securityGovRouter.get('/admin/security/backups', requireInternalAuth, (req: InternalAuthRequest, res) => {
  if (!hasPermission(req.internalUser!.permissions, 'security.backups') && !hasPermission(req.internalUser!.permissions, 'governance.view')) {
    res.status(403).json({ error: 'Sem permissão para consultar rotinas de backup.' });
    return;
  }

  const items = db
    .prepare(
      `SELECT id, file_name AS fileName, size_bytes AS sizeBytes, sha256, encrypted, status,
              restore_tested_at AS restoreTestedAt, restore_test_result AS restoreTestResult,
              restore_test_details AS restoreTestDetails, created_by_name AS createdByName, created_at AS createdAt
       FROM backup_runs ORDER BY created_at DESC LIMIT 30`,
    )
    .all();

  res.json({ items, encryptionKeyConfigured: isEncryptionKeyConfigured() });
});

securityGovRouter.post('/admin/security/backups', requireInternalAuth, requirePermission('security.backups'), (req: InternalAuthRequest, res) => {
  const actor = req.internalUser!;
  const id = crypto.randomUUID();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const rawTempFile = path.resolve(BACKUPS_DIR, `tmp_snapshot_${id}.sqlite`);
  const finalName = `onboard360_backup_${stamp}.bak`;
  const finalPath = path.resolve(BACKUPS_DIR, finalName);

  if (!rawTempFile.startsWith(BACKUPS_DIR + path.sep) || !finalPath.startsWith(BACKUPS_DIR + path.sep)) {
    res.status(400).json({ error: 'Caminho de backup inválido.' });
    return;
  }

  try {
    // SQLite VACUUM INTO creates an atomic consistent database copy
    const escapedPath = rawTempFile.replace(/'/g, "''");
    db.exec(`VACUUM INTO '${escapedPath}';`);

    const rawBytes = fs.readFileSync(rawTempFile);
    const encResult = encryptAtRestBuffer(rawBytes);
    fs.writeFileSync(finalPath, encResult.buffer);

    const sha256 = crypto.createHash('sha256').update(encResult.buffer).digest('hex');
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO backup_runs
        (id, file_name, size_bytes, sha256, encrypted, status, created_by_id, created_by_name, created_at)
       VALUES (?, ?, ?, ?, ?, 'concluido', ?, ?, ?)`,
    ).run(id, finalName, encResult.buffer.length, sha256, encResult.encrypted ? 1 : 0, actor.id, actor.name, now);

    recordAuditEvent({
      eventType: 'backup_created',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: `Backup gerado (${finalName})`,
      targetType: 'backup',
      targetId: id,
      result: 'success',
      req,
      metadata: { sizeBytes: encResult.buffer.length, encrypted: encResult.encrypted, sha256Prefix: sha256.slice(0, 16) },
    });

    res.status(201).json({
      id,
      fileName: finalName,
      sizeBytes: encResult.buffer.length,
      sha256,
      encrypted: encResult.encrypted ? 1 : 0,
      status: 'concluido',
      createdByName: actor.name,
      createdAt: now,
    });
  } finally {
    if (fs.existsSync(rawTempFile)) {
      fs.unlinkSync(rawTempFile);
    }
  }
});

securityGovRouter.post(
  '/admin/security/backups/:id/verify',
  requireInternalAuth,
  requirePermission('security.backups'),
  (req: InternalAuthRequest, res) => {
    const actor = req.internalUser!;
    const backup = db
      .prepare('SELECT id, file_name, sha256, encrypted FROM backup_runs WHERE id = ?')
      .get(req.params.id) as { id: string; file_name: string; sha256: string; encrypted: number } | undefined;

    if (!backup) {
      res.status(404).json({ error: 'Registro de backup não encontrado.' });
      return;
    }

    const filePath = path.resolve(BACKUPS_DIR, backup.file_name);
    if (!filePath.startsWith(BACKUPS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Arquivo de backup não encontrado em disco.' });
      return;
    }

    const tmpRestorePath = path.resolve(BACKUPS_DIR, `tmp_verify_${crypto.randomUUID()}.sqlite`);
    const testedAt = new Date().toISOString();

    try {
      const fileBytes = fs.readFileSync(filePath);
      const actualSha = crypto.createHash('sha256').update(fileBytes).digest('hex');
      if (actualSha !== backup.sha256) {
        const msg = 'Divergência de hash SHA-256 no arquivo de backup.';
        db.prepare(
          'UPDATE backup_runs SET restore_tested_at = ?, restore_test_result = ?, restore_test_details = ? WHERE id = ?',
        ).run(testedAt, 'reprovado', msg, backup.id);
        recordAuditEvent({
          eventType: 'backup_restore_test_failed',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: `Teste de restauração reprovado (${backup.file_name})`,
          targetType: 'backup',
          targetId: backup.id,
          result: 'failure',
          req,
          justification: msg,
        });
        res.status(422).json({ ok: false, result: 'reprovado', details: msg, testedAt });
        return;
      }

      const plainBytes = decryptAtRestBuffer(fileBytes);
      fs.writeFileSync(tmpRestorePath, plainBytes);

      const testDb = new DatabaseSync(tmpRestorePath, { readOnly: true });
      try {
        const integrity = testDb.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
        const usersCount = testDb.prepare('SELECT COUNT(*) AS count FROM internal_users').get() as { count: number };
        const onboardingsCount = testDb.prepare('SELECT COUNT(*) AS count FROM onboardings').get() as { count: number };
        const ok = integrity?.integrity_check === 'ok';
        const details = ok
          ? `Integridade SQLite verificada ("ok"). Registros lidos na restauração simulada: ${onboardingsCount.count} onboarding(s), ${usersCount.count} usuário(s).`
          : `Falha no integrity_check: ${integrity?.integrity_check || 'desconhecido'}`;

        db.prepare(
          'UPDATE backup_runs SET restore_tested_at = ?, restore_test_result = ?, restore_test_details = ? WHERE id = ?',
        ).run(testedAt, ok ? 'aprovado' : 'reprovado', details, backup.id);

        recordAuditEvent({
          eventType: ok ? 'backup_restore_tested' : 'backup_restore_test_failed',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: `Teste de restauração ${ok ? 'aprovado' : 'reprovado'} (${backup.file_name})`,
          targetType: 'backup',
          targetId: backup.id,
          result: ok ? 'success' : 'failure',
          req,
          justification: details,
        });

        res.json({ ok, result: ok ? 'aprovado' : 'reprovado', details, testedAt });
      } finally {
        testDb.close();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao validar backup.';
      db.prepare(
        'UPDATE backup_runs SET restore_tested_at = ?, restore_test_result = ?, restore_test_details = ? WHERE id = ?',
      ).run(testedAt, 'reprovado', msg, backup.id);
      res.status(500).json({ ok: false, result: 'reprovado', details: msg, testedAt });
    } finally {
      if (fs.existsSync(tmpRestorePath)) {
        fs.unlinkSync(tmpRestorePath);
      }
    }
  },
);
