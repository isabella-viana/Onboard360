import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';
import { Router } from 'express';
import {
  DEFAULT_INTERNAL_CHECKLIST,
  ONBOARDING_STATUS_ORDER,
  createEmptyFormData,
  isValidCnpj,
  isValidEmail,
  normalizeFormData,
  validateStage,
  type InternalChecklistItem,
  type OnboardingFormData,
  type OnboardingStatus,
} from '../src/shared/onboardingSchema.ts';
import {
  ROLE_DEFAULT_PERMISSIONS,
  hasPermission,
  normalizeInternalRole,
  sanitizePermissions,
  type PermissionKey,
} from '../src/shared/rbac.ts';
import { getRequestIp, recordAuditEvent, recordSecurityEvent } from './audit.ts';
import {
  createMfaChallengeToken,
  createUserSession,
  hashPassword,
  isEnvPasscodeConfigured,
  requireInternalAuth,
  requirePermission,
  revokeSessionById,
  validatePasswordStrength,
  verifyEnvPasscode,
  verifyPassword,
  type InternalAuthRequest,
} from './auth.ts';
import {
  decryptAtRestBuffer,
  decryptAtRestText,
  encryptAtRestBuffer,
  encryptAtRestText,
} from './crypto.ts';
import { UPLOADS_DIR, db, getSecurityPolicySettings, getSettingsMap } from './db.ts';
import { securityGovRouter } from './routesSecurityGovernance.ts';
import { createRateLimiter, enforceSameOriginOnMutations } from './securityMiddleware.ts';

export const apiRouter = Router();

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.docx', '.xlsx', '.csv', '.txt']);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const authLimiter = createRateLimiter({ name: 'auth', windowMs: 5 * 60_000, max: 25 });
const cepLimiter = createRateLimiter({ name: 'cep', windowMs: 60_000, max: 30 });
const portalLimiter = createRateLimiter({ name: 'portal', windowMs: 60_000, max: 120 });

apiRouter.use(enforceSameOriginOnMutations);

interface OnboardingRow {
  id: string;
  public_token: string;
  token_expires_at: string | null;
  token_revoked: number;
  client_name: string;
  client_trade_name: string;
  cnpj: string;
  contact_name: string;
  contact_email: string;
  status: OnboardingStatus;
  assigned_to_id: string | null;
  assigned_to_name: string;
  form_data_json: string;
  internal_checklist_json: string;
  correction_request_notes: string;
  current_version: number;
  submitted_at: string | null;
  approved_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

function safeParseFormData(storedJson: string): OnboardingFormData {
  const decrypted = decryptAtRestText(storedJson);
  return normalizeFormData(JSON.parse(decrypted));
}

function recordHistory(params: {
  onboardingId: string;
  actorType: 'client' | 'internal' | 'system';
  actorName: string;
  action: string;
  fromStatus?: OnboardingStatus | null;
  toStatus?: OnboardingStatus | null;
  details: string;
}) {
  db.prepare(
    `INSERT INTO onboarding_history
      (id, onboarding_id, actor_type, actor_name, action, from_status, to_status, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    crypto.randomUUID(),
    params.onboardingId,
    params.actorType,
    params.actorName,
    params.action,
    params.fromStatus ?? null,
    params.toStatus ?? null,
    params.details,
    new Date().toISOString(),
  );
}

function isTokenAccessible(row: OnboardingRow): { ok: true } | { ok: false; code: number; message: string } {
  if (row.token_revoked === 1) {
    return { ok: false, code: 403, message: 'Este link de onboarding foi revogado pela equipe responsável.' };
  }
  if (row.status === 'cancelado') {
    return { ok: false, code: 403, message: 'Este processo de onboarding foi cancelado.' };
  }
  if (row.token_expires_at && new Date(row.token_expires_at).getTime() < Date.now()) {
    return { ok: false, code: 410, message: 'Este link expirou. Solicite um novo link à equipe responsável.' };
  }
  return { ok: true };
}

function isClientEditableStatus(status: OnboardingStatus): boolean {
  return (
    status === 'link_gerado' ||
    status === 'aguardando_preenchimento' ||
    status === 'em_preenchimento' ||
    status === 'aguardando_complementacao'
  );
}

function buildPublicPayload(row: OnboardingRow) {
  const attachments = db
    .prepare(
      `SELECT id, onboarding_id AS onboardingId, step_key AS stepKey, original_name AS originalName,
              mime_type AS mimeType, size_bytes AS sizeBytes, uploaded_by AS uploadedBy, uploaded_at AS uploadedAt
       FROM onboarding_attachments WHERE onboarding_id = ? ORDER BY uploaded_at DESC`,
    )
    .all(row.id);

  const latestAcceptance = db
    .prepare(
      `SELECT id, onboarding_id AS onboardingId, version_number AS versionNumber, signer_name AS signerName,
              signer_role AS signerRole, signer_email AS signerEmail, terms_accepted AS termsAccepted,
              terms_version AS termsVersion, terms_snapshot AS termsSnapshot, signature_data_url AS signatureDataUrl,
              signature_method AS signatureMethod, accepted_at AS acceptedAt, submitted_at AS submittedAt,
              client_ip AS clientIp, user_agent AS userAgent, payload_sha256 AS payloadSha256,
              signature_sha256 AS signatureSha256
       FROM onboarding_acceptances WHERE onboarding_id = ? ORDER BY version_number DESC, accepted_at DESC LIMIT 1`,
    )
    .get(row.id) as Record<string, unknown> | undefined;

  return {
    id: row.id,
    clientName: row.client_name,
    clientTradeName: row.client_trade_name,
    cnpj: row.cnpj,
    status: row.status,
    currentVersion: row.current_version,
    editable: isClientEditableStatus(row.status),
    correctionRequestNotes: row.status === 'aguardando_complementacao' ? row.correction_request_notes : '',
    submittedAt: row.submitted_at,
    updatedAt: row.updated_at,
    tokenExpiresAt: row.token_expires_at,
    formData: safeParseFormData(row.form_data_json),
    attachments,
    latestAcceptance: latestAcceptance
      ? { ...latestAcceptance, termsAccepted: Boolean(latestAcceptance.termsAccepted) }
      : null,
    termsConfig: getSettingsMap(),
  };
}

// ==========================================
// 0. PUBLIC UTILITY: CEP LOOKUP (ViaCEP)
// ==========================================

apiRouter.get('/cep/:cep', cepLimiter, async (req, res) => {
  const digits = req.params.cep.replace(/\D/g, '');
  if (!/^\d{8}$/.test(digits)) {
    res.status(400).json({ error: 'CEP inválido. Informe 8 dígitos.' });
    return;
  }

  try {
    const upstream = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
      signal: AbortSignal.timeout(6000),
      headers: { Accept: 'application/json' },
    });
    if (!upstream.ok) {
      res.status(502).json({ error: 'Serviço de CEP indisponível no momento.' });
      return;
    }
    const data = (await upstream.json()) as {
      erro?: boolean;
      logradouro?: string;
      bairro?: string;
      localidade?: string;
      uf?: string;
      complemento?: string;
    };
    if (data.erro) {
      res.status(404).json({ error: 'CEP não encontrado.' });
      return;
    }
    res.json({
      cep: `${digits.slice(0, 5)}-${digits.slice(5)}`,
      logradouro: data.logradouro || '',
      bairro: data.bairro || '',
      cidade: data.localidade || '',
      uf: data.uf || '',
      complemento: data.complemento || '',
    });
  } catch {
    res.status(504).json({ error: 'Não foi possível consultar o CEP automaticamente. Preencha o endereço manualmente.' });
  }
});

// ==========================================
// 1. AUTHENTICATION (INTERNAL TEAM)
// ==========================================

apiRouter.get('/auth/status', (_req, res) => {
  const userCountRow = db.prepare('SELECT COUNT(*) AS count FROM internal_users').get() as { count: number };
  const envConfigured = isEnvPasscodeConfigured();
  const policy = getSecurityPolicySettings();
  res.json({
    needsBootstrap: userCountRow.count === 0 && !envConfigured,
    envPasscodeConfigured: envConfigured,
    hasUsers: userCountRow.count > 0,
    requireAdminMfa: policy.requireAdminMfa,
  });
});

apiRouter.post('/auth/bootstrap', authLimiter, (req, res) => {
  const userCountRow = db.prepare('SELECT COUNT(*) AS count FROM internal_users').get() as { count: number };
  if (userCountRow.count > 0 || isEnvPasscodeConfigured()) {
    res.status(403).json({ error: 'A configuração inicial de administrador já foi concluída.' });
    return;
  }

  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2) {
    res.status(400).json({ error: 'Informe o nome completo do Superadministrador.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Informe um e-mail corporativo válido.' });
    return;
  }
  const pwdErr = validatePasswordStrength(password);
  if (pwdErr) {
    res.status(400).json({ error: pwdErr });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const permissions = [...ROLE_DEFAULT_PERMISSIONS.superadmin];

  db.prepare(
    `INSERT INTO internal_users
      (id, name, email, role, permissions_json, password_hash, active, mfa_enabled, token_version, last_login_at, created_at)
     VALUES (?, ?, ?, 'superadmin', ?, ?, 1, 0, 1, ?, ?)`,
  ).run(id, name, email, JSON.stringify(permissions), hashPassword(password), now, now);

  recordAuditEvent({
    eventType: 'bootstrap_superadmin',
    actorId: id,
    actorName: name,
    actorRole: 'superadmin',
    action: 'Conta inicial de Superadministrador criada no bootstrap',
    targetType: 'user',
    targetId: id,
    result: 'success',
    req,
  });

  const policy = getSecurityPolicySettings();
  if (policy.requireAdminMfa) {
    const mfaChallengeToken = createMfaChallengeToken({ userId: id, tokenVersion: 1, mode: 'mfa_enroll' });
    res.status(201).json({
      mfaEnrollmentRequired: true,
      mfaChallengeToken,
      user: { id, name, email, role: 'superadmin', permissions, mfaEnabled: false },
    });
    return;
  }

  const { token } = createUserSession({ userId: id, tokenVersion: 1, req });
  res.status(201).json({
    token,
    user: { id, name, email, role: 'superadmin', permissions, mfaEnabled: false },
  });
});

apiRouter.post('/auth/login', authLimiter, (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';

  if (passcode && isEnvPasscodeConfigured()) {
    if (!verifyEnvPasscode(passcode)) {
      recordAuditEvent({
        eventType: 'login_failed',
        actorId: 'env-admin',
        actorName: email || 'Desconhecido',
        actorRole: 'superadmin',
        action: 'Tentativa de login com código de acesso inválido',
        targetType: 'session',
        targetId: 'env-admin',
        result: 'failure',
        req,
      });
      recordSecurityEvent({
        eventType: 'invalid_passcode_login',
        severity: 'medium',
        req,
        details: 'Código de acesso de ambiente incorreto.',
      });
      res.status(401).json({ error: 'Código de acesso inválido.' });
      return;
    }

    const { token } = createUserSession({ userId: 'env-admin', tokenVersion: 1, req });
    const adminUser = {
      id: 'env-admin',
      name: typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim() : 'Administrador de Ambiente',
      email: email || 'admin@onboard360.example',
      role: 'superadmin' as const,
      permissions: [...ROLE_DEFAULT_PERMISSIONS.superadmin],
      mfaEnabled: false,
    };
    recordAuditEvent({
      eventType: 'login_success',
      actorId: 'env-admin',
      actorName: adminUser.name,
      actorRole: 'superadmin',
      action: 'Login via credencial de ambiente',
      targetType: 'session',
      targetId: 'env-admin',
      result: 'success',
      req,
    });
    res.json({ token, user: adminUser });
    return;
  }

  if (!email || !password) {
    res.status(400).json({ error: 'Informe e-mail e senha para entrar.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT id, name, email, role, permissions_json, password_hash, active,
              mfa_enabled, failed_login_attempts, locked_until, token_version
       FROM internal_users WHERE email = ?`,
    )
    .get(email) as
    | {
        id: string;
        name: string;
        email: string;
        role: string;
        permissions_json: string | null;
        password_hash: string;
        active: number;
        mfa_enabled: number;
        failed_login_attempts: number;
        locked_until: string | null;
        token_version: number;
      }
    | undefined;

  if (!row) {
    recordAuditEvent({
      eventType: 'login_failed',
      actorId: 'unknown',
      actorName: email,
      actorRole: 'unknown',
      action: 'Tentativa de login com e-mail não cadastrado',
      targetType: 'session',
      targetId: email,
      result: 'failure',
      req,
    });
    recordSecurityEvent({
      eventType: 'login_unknown_email',
      severity: 'low',
      req,
      details: 'Tentativa de autenticação com e-mail inexistente.',
    });
    res.status(401).json({ error: 'Credenciais inválidas.' });
    return;
  }

  if (row.active !== 1) {
    recordAuditEvent({
      eventType: 'login_blocked_revoked',
      actorId: row.id,
      actorName: row.name,
      actorRole: normalizeInternalRole(row.role),
      action: 'Tentativa de login em conta com acesso revogado',
      targetType: 'session',
      targetId: row.id,
      result: 'blocked',
      req,
    });
    recordSecurityEvent({
      eventType: 'revoked_account_login',
      severity: 'medium',
      req,
      details: `Conta desativada/revogada (${row.email}) tentou autenticar.`,
    });
    res.status(403).json({ error: 'Acesso revogado ou conta desativada. Contate o Superadministrador.' });
    return;
  }

  if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
    const minutesLeft = Math.max(1, Math.ceil((new Date(row.locked_until).getTime() - Date.now()) / 60_000));
    recordAuditEvent({
      eventType: 'login_blocked_lockout',
      actorId: row.id,
      actorName: row.name,
      actorRole: normalizeInternalRole(row.role),
      action: 'Login bloqueado por proteção contra força bruta',
      targetType: 'session',
      targetId: row.id,
      result: 'blocked',
      req,
    });
    recordSecurityEvent({
      eventType: 'brute_force_blocked',
      severity: 'high',
      req,
      details: `Conta ${row.email} bloqueada temporariamente por tentativas inválidas.`,
    });
    res.status(423).json({
      error: `Conta temporariamente bloqueada após tentativas consecutivas inválidas. Aguarde ${minutesLeft} minuto(s).`,
    });
    return;
  }

  if (!verifyPassword(password, row.password_hash)) {
    const attempts = (row.failed_login_attempts || 0) + 1;
    const shouldLock = attempts >= 5;
    const lockedUntil = shouldLock ? new Date(Date.now() + 15 * 60_000).toISOString() : null;

    db.prepare('UPDATE internal_users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?').run(
      attempts,
      lockedUntil,
      row.id,
    );

    recordAuditEvent({
      eventType: shouldLock ? 'brute_force_lockout' : 'login_failed',
      actorId: row.id,
      actorName: row.name,
      actorRole: normalizeInternalRole(row.role),
      action: shouldLock
        ? 'Conta bloqueada por 15 minutos após 5 falhas consecutivas'
        : `Senha incorreta (tentativa ${attempts}/5)`,
      targetType: 'session',
      targetId: row.id,
      result: shouldLock ? 'blocked' : 'failure',
      req,
    });
    recordSecurityEvent({
      eventType: shouldLock ? 'brute_force_lockout' : 'failed_password',
      severity: shouldLock ? 'high' : 'low',
      req,
      details: `Falha de senha para ${row.email} (${attempts}/5).`,
    });

    res.status(shouldLock ? 423 : 401).json({
      error: shouldLock
        ? 'Conta bloqueada por 15 minutos devido a 5 tentativas incorretas.'
        : 'Credenciais inválidas.',
    });
    return;
  }

  // Password succeeded -> reset failure counter
  db.prepare('UPDATE internal_users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?').run(row.id);

  const role = normalizeInternalRole(row.role);
  const permissions = row.permissions_json
    ? sanitizePermissions(JSON.parse(row.permissions_json), role)
    : [...ROLE_DEFAULT_PERMISSIONS[role]];

  const policy = getSecurityPolicySettings();

  if (row.mfa_enabled === 1) {
    const mfaChallengeToken = createMfaChallengeToken({
      userId: row.id,
      tokenVersion: row.token_version,
      mode: 'mfa_verify',
    });
    res.json({
      mfaRequired: true,
      mfaChallengeToken,
    });
    return;
  }

  if (policy.requireAdminMfa && (role === 'superadmin' || role === 'admin')) {
    const mfaChallengeToken = createMfaChallengeToken({
      userId: row.id,
      tokenVersion: row.token_version,
      mode: 'mfa_enroll',
    });
    res.json({
      mfaEnrollmentRequired: true,
      mfaChallengeToken,
      user: {
        id: row.id,
        name: row.name,
        email: row.email,
        role,
        permissions,
        mfaEnabled: false,
      },
    });
    return;
  }

  db.prepare('UPDATE internal_users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), row.id);
  const { token } = createUserSession({ userId: row.id, tokenVersion: row.token_version, req });

  recordAuditEvent({
    eventType: 'login_success',
    actorId: row.id,
    actorName: row.name,
    actorRole: role,
    action: 'Login realizado com sucesso',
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
      mfaEnabled: false,
    },
  });
});

apiRouter.post('/auth/logout', requireInternalAuth, (req: InternalAuthRequest, res) => {
  const user = req.internalUser!;
  revokeSessionById(user.sessionId);
  recordAuditEvent({
    eventType: 'logout',
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: 'Logout realizado pelo usuário',
    targetType: 'session',
    targetId: user.sessionId,
    result: 'success',
    req,
  });
  res.json({ ok: true });
});

apiRouter.get('/auth/me', requireInternalAuth, (req: InternalAuthRequest, res) => {
  res.json({ user: req.internalUser });
});

// Mount MFA, Legal/Privacy, Cookie Consent, RBAC Users, Audit, Governance, Backups
apiRouter.use(securityGovRouter);

// ==========================================
// 2. PUBLIC CLIENT PORTAL ROUTES
// ==========================================

apiRouter.get('/portal/:token', portalLimiter, (req, res) => {
  const token = req.params.token;
  const row = db.prepare('SELECT * FROM onboardings WHERE public_token = ?').get(token) as OnboardingRow | undefined;
  if (!row) {
    recordSecurityEvent({
      eventType: 'invalid_portal_token',
      severity: 'low',
      req,
      details: 'Tentativa de acesso ao portal com token inexistente.',
    });
    res.status(404).json({ error: 'Link de onboarding não encontrado.' });
    return;
  }

  const access = isTokenAccessible(row);
  if (!access.ok) {
    recordSecurityEvent({
      eventType: 'blocked_portal_token',
      severity: 'medium',
      req,
      details: `Acesso bloqueado ao portal do cliente ${row.client_name}: ${access.message}`,
    });
    res.status(access.code).json({ error: access.message });
    return;
  }

  if (row.status === 'link_gerado') {
    const now = new Date().toISOString();
    db.prepare('UPDATE onboardings SET status = ?, updated_at = ? WHERE id = ?').run(
      'aguardando_preenchimento',
      now,
      row.id,
    );
    recordHistory({
      onboardingId: row.id,
      actorType: 'client',
      actorName: row.client_name,
      action: 'Portal acessado pelo cliente',
      fromStatus: 'link_gerado',
      toStatus: 'aguardando_preenchimento',
      details: `Primeiro acesso registrado a partir de ${getRequestIp(req)}.`,
    });
    recordAuditEvent({
      eventType: 'portal_first_access',
      actorId: row.id,
      actorName: row.client_name,
      actorRole: 'client',
      action: 'Primeiro acesso ao portal do cliente',
      targetType: 'onboarding',
      targetId: row.id,
      clientName: row.client_name,
      result: 'success',
      req,
    });
    row.status = 'aguardando_preenchimento';
    row.updated_at = now;
  }

  res.json(buildPublicPayload(row));
});

apiRouter.patch('/portal/:token/draft', portalLimiter, (req, res) => {
  const token = req.params.token;
  const row = db.prepare('SELECT * FROM onboardings WHERE public_token = ?').get(token) as OnboardingRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Link de onboarding não encontrado.' });
    return;
  }

  const access = isTokenAccessible(row);
  if (!access.ok) {
    res.status(access.code).json({ error: access.message });
    return;
  }

  if (!isClientEditableStatus(row.status)) {
    res.status(409).json({
      error: 'Este formulário já foi enviado e está em revisão pela equipe responsável.',
    });
    return;
  }

  const rawIncoming = req.body?.formData as Partial<OnboardingFormData> | undefined;
  if (!rawIncoming || !rawIncoming.etapa1 || !rawIncoming.etapa2 || !rawIncoming.etapa3 || !rawIncoming.etapa4) {
    res.status(400).json({ error: 'Estrutura de dados do formulário inválida.' });
    return;
  }
  const incoming = normalizeFormData(rawIncoming);

  const now = new Date().toISOString();
  const prevStatus = row.status;
  const nextStatus: OnboardingStatus =
    prevStatus === 'aguardando_complementacao' ? 'aguardando_complementacao' : 'em_preenchimento';

  const razao = incoming.etapa1.razaoSocial?.trim() || row.client_name;
  const fantasia = incoming.etapa1.nomeFantasia?.trim() || row.client_trade_name;
  const cnpj = incoming.etapa1.cnpj?.trim() || row.cnpj;
  const contactName = incoming.etapa2.principalNome?.trim() || row.contact_name;
  const contactEmail = incoming.etapa2.principalEmail?.trim() || row.contact_email;
  const storedFormJson = encryptAtRestText(JSON.stringify(incoming)).value;

  db.prepare(
    `UPDATE onboardings
     SET client_name = ?, client_trade_name = ?, cnpj = ?, contact_name = ?, contact_email = ?,
         status = ?, form_data_json = ?, updated_at = ?
     WHERE id = ?`,
  ).run(razao, fantasia, cnpj, contactName, contactEmail, nextStatus, storedFormJson, now, row.id);

  if (prevStatus !== nextStatus) {
    recordHistory({
      onboardingId: row.id,
      actorType: 'client',
      actorName: contactName || razao,
      action: 'Rascunho iniciado e salvo',
      fromStatus: prevStatus,
      toStatus: nextStatus,
      details: 'Cliente salvou o preenchimento parcial do onboarding.',
    });
  }

  recordAuditEvent({
    eventType: 'draft_saved',
    actorId: row.id,
    actorName: contactName || razao,
    actorRole: 'client',
    action: 'Rascunho salvo no portal do cliente',
    targetType: 'onboarding',
    targetId: row.id,
    clientName: razao,
    result: 'success',
    req,
  });

  const updated = db.prepare('SELECT * FROM onboardings WHERE id = ?').get(row.id) as unknown as OnboardingRow;
  res.json(buildPublicPayload(updated));
});

apiRouter.post('/portal/:token/attachments', portalLimiter, (req, res) => {
  const token = req.params.token;
  const row = db.prepare('SELECT * FROM onboardings WHERE public_token = ?').get(token) as OnboardingRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Onboarding não encontrado.' });
    return;
  }
  const access = isTokenAccessible(row);
  if (!access.ok) {
    res.status(access.code).json({ error: access.message });
    return;
  }
  if (!isClientEditableStatus(row.status)) {
    res.status(409).json({ error: 'Não é possível enviar anexos após a submissão final.' });
    return;
  }

  const fileName = typeof req.body?.fileName === 'string' ? path.basename(req.body.fileName.trim()) : '';
  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'application/octet-stream';
  const stepKey = typeof req.body?.stepKey === 'string' ? req.body.stepKey.trim() : 'etapa4';
  const contentBase64 = typeof req.body?.contentBase64 === 'string' ? req.body.contentBase64 : '';

  if (!fileName || !contentBase64) {
    res.status(400).json({ error: 'Arquivo inválido.' });
    return;
  }

  const ext = path.extname(fileName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    res.status(400).json({
      error: 'Formato de arquivo não permitido. Utilize PDF, PNG, JPG, WEBP, DOCX, XLSX, CSV ou TXT.',
    });
    return;
  }

  const rawBase64 = contentBase64.includes(',') ? contentBase64.split(',')[1] : contentBase64;
  const buffer = Buffer.from(rawBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    res.status(400).json({ error: 'O arquivo deve ter no máximo 10 MB.' });
    return;
  }

  const attachmentId = crypto.randomUUID();
  const storedName = `${attachmentId}${ext}`;
  const onboardingDir = path.resolve(UPLOADS_DIR, row.id);
  fs.mkdirSync(onboardingDir, { recursive: true });
  const targetPath = path.resolve(onboardingDir, storedName);

  if (!targetPath.startsWith(onboardingDir + path.sep)) {
    res.status(400).json({ error: 'Caminho de arquivo inválido.' });
    return;
  }

  const encBuffer = encryptAtRestBuffer(buffer);
  fs.writeFileSync(targetPath, encBuffer.buffer);
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO onboarding_attachments
      (id, onboarding_id, step_key, original_name, stored_name, mime_type, size_bytes, uploaded_by, uploaded_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(attachmentId, row.id, stepKey, fileName, storedName, mimeType, buffer.length, row.client_name, now);

  recordHistory({
    onboardingId: row.id,
    actorType: 'client',
    actorName: row.contact_name || row.client_name,
    action: 'Documento anexado',
    details: `Arquivo "${fileName}" (${(buffer.length / 1024).toFixed(1)} KB) enviado.`,
  });

  recordAuditEvent({
    eventType: 'attachment_uploaded',
    actorId: row.id,
    actorName: row.contact_name || row.client_name,
    actorRole: 'client',
    action: `Documento anexado: ${fileName}`,
    targetType: 'attachment',
    targetId: attachmentId,
    clientName: row.client_name,
    result: 'success',
    req,
    metadata: { fileName, sizeBytes: buffer.length, encryptedAtRest: encBuffer.encrypted },
  });

  res.status(201).json({
    id: attachmentId,
    onboardingId: row.id,
    stepKey,
    originalName: fileName,
    mimeType,
    sizeBytes: buffer.length,
    uploadedBy: row.client_name,
    uploadedAt: now,
  });
});

apiRouter.get('/portal/:token/attachments/:attachmentId', portalLimiter, (req, res) => {
  const row = db
    .prepare('SELECT id, client_name, token_revoked, status, token_expires_at FROM onboardings WHERE public_token = ?')
    .get(req.params.token) as unknown as OnboardingRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Onboarding não encontrado.' });
    return;
  }
  const access = isTokenAccessible(row);
  if (!access.ok) {
    res.status(access.code).json({ error: access.message });
    return;
  }

  const att = db
    .prepare('SELECT * FROM onboarding_attachments WHERE id = ? AND onboarding_id = ?')
    .get(req.params.attachmentId, row.id) as
    | { original_name: string; stored_name: string; mime_type: string }
    | undefined;

  if (!att) {
    res.status(404).json({ error: 'Anexo não encontrado.' });
    return;
  }

  const onboardingDir = path.resolve(UPLOADS_DIR, row.id);
  const filePath = path.resolve(onboardingDir, att.stored_name);
  if (!filePath.startsWith(onboardingDir + path.sep) || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Arquivo não localizado no armazenamento.' });
    return;
  }

  const plainBuffer = decryptAtRestBuffer(fs.readFileSync(filePath));
  recordAuditEvent({
    eventType: 'attachment_downloaded',
    actorId: row.id,
    actorName: row.client_name,
    actorRole: 'client',
    action: `Download de anexo pelo portal: ${att.original_name}`,
    targetType: 'attachment',
    targetId: req.params.attachmentId,
    clientName: row.client_name,
    result: 'success',
    req,
  });

  res.setHeader('Content-Type', att.mime_type || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(att.original_name)}"`);
  res.send(plainBuffer);
});

apiRouter.delete('/portal/:token/attachments/:attachmentId', portalLimiter, (req, res) => {
  const row = db.prepare('SELECT * FROM onboardings WHERE public_token = ?').get(req.params.token) as
    | OnboardingRow
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Onboarding não encontrado.' });
    return;
  }
  const access = isTokenAccessible(row);
  if (!access.ok) {
    res.status(access.code).json({ error: access.message });
    return;
  }
  if (!isClientEditableStatus(row.status)) {
    res.status(409).json({ error: 'Não é possível remover anexos após o envio.' });
    return;
  }

  const att = db
    .prepare('SELECT id, original_name, stored_name FROM onboarding_attachments WHERE id = ? AND onboarding_id = ?')
    .get(req.params.attachmentId, row.id) as { id: string; original_name: string; stored_name: string } | undefined;

  if (!att) {
    res.status(404).json({ error: 'Anexo não encontrado.' });
    return;
  }

  const onboardingDir = path.resolve(UPLOADS_DIR, row.id);
  const filePath = path.resolve(onboardingDir, att.stored_name);
  if (filePath.startsWith(onboardingDir + path.sep) && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  db.prepare('DELETE FROM onboarding_attachments WHERE id = ?').run(att.id);
  recordHistory({
    onboardingId: row.id,
    actorType: 'client',
    actorName: row.contact_name || row.client_name,
    action: 'Anexo removido',
    details: `Arquivo "${att.original_name}" removido antes do envio.`,
  });

  recordAuditEvent({
    eventType: 'attachment_deleted',
    actorId: row.id,
    actorName: row.contact_name || row.client_name,
    actorRole: 'client',
    action: `Anexo removido: ${att.original_name}`,
    targetType: 'attachment',
    targetId: att.id,
    clientName: row.client_name,
    result: 'success',
    req,
  });

  res.json({ ok: true });
});

apiRouter.post('/portal/:token/submit', portalLimiter, (req, res) => {
  const token = req.params.token;
  const row = db.prepare('SELECT * FROM onboardings WHERE public_token = ?').get(token) as OnboardingRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Link de onboarding não encontrado.' });
    return;
  }

  const access = isTokenAccessible(row);
  if (!access.ok) {
    res.status(access.code).json({ error: access.message });
    return;
  }

  if (!isClientEditableStatus(row.status)) {
    res.status(409).json({ error: 'Este onboarding já foi enviado anteriormente.' });
    return;
  }

  const rawFormData = req.body?.formData as Partial<OnboardingFormData> | undefined;
  const acceptanceInput = req.body?.acceptance as
    | {
        signerName?: string;
        signerRole?: string;
        signerEmail?: string;
        termsAccepted?: boolean;
        signatureDataUrl?: string;
        signatureMethod?: string;
      }
    | undefined;

  if (!rawFormData) {
    res.status(400).json({ error: 'Dados do formulário ausentes.' });
    return;
  }
  const formData = normalizeFormData(rawFormData);

  for (const step of [1, 2, 3, 4]) {
    const stepErrors = validateStage(step, formData);
    if (Object.keys(stepErrors).length > 0) {
      const firstError = Object.values(stepErrors)[0];
      res.status(400).json({ error: `Validação da Etapa ${step}: ${firstError}`, fieldErrors: stepErrors });
      return;
    }
  }

  const signerName = acceptanceInput?.signerName?.trim() || '';
  const signerRole = acceptanceInput?.signerRole?.trim() || '';
  const signerEmail = acceptanceInput?.signerEmail?.trim() || '';
  const termsAccepted = acceptanceInput?.termsAccepted === true;
  const signatureDataUrl = acceptanceInput?.signatureDataUrl?.trim() || '';
  const signatureMethod =
    acceptanceInput?.signatureMethod === 'accessible_keyboard'
      ? 'accessible_keyboard'
      : acceptanceInput?.signatureMethod === 'electronic_confirmation'
        ? 'electronic_confirmation'
        : 'handwritten_canvas';

  if (signerName.length < 3) {
    res.status(400).json({ error: 'Informe o nome completo do signatário no termo de aceite.' });
    return;
  }
  if (signerRole.length < 2) {
    res.status(400).json({ error: 'Informe o cargo ou função do signatário.' });
    return;
  }
  if (!isValidEmail(signerEmail)) {
    res.status(400).json({ error: 'Confirme um e-mail corporativo válido para o signatário.' });
    return;
  }
  if (!termsAccepted) {
    res.status(400).json({ error: 'É obrigatório marcar a leitura e concordância com o Termo de Ciência.' });
    return;
  }
  if (!signatureDataUrl.startsWith('data:image/png;base64,') || signatureDataUrl.length < 180) {
    res.status(400).json({ error: 'Realize sua assinatura no quadro indicado antes de finalizar o envio.' });
    return;
  }

  const settings = getSettingsMap();
  const now = new Date().toISOString();
  const clientIp = getRequestIp(req);
  const userAgent = (req.headers['user-agent'] || 'unknown').slice(0, 300);

  const canonicalPayload = JSON.stringify({
    onboardingId: row.id,
    versionNumber: row.current_version,
    formData,
    termsVersion: settings.version,
    termsSnapshot: settings.body,
    signerName,
    signerRole,
    signerEmail,
    acceptedAt: now,
  });

  const payloadSha256 = crypto.createHash('sha256').update(canonicalPayload).digest('hex');
  const signatureSha256 = crypto.createHash('sha256').update(signatureDataUrl).digest('hex');
  const acceptanceId = crypto.randomUUID();

  db.prepare(
    `INSERT INTO onboarding_acceptances
      (id, onboarding_id, version_number, signer_name, signer_role, signer_email, terms_accepted,
       terms_version, terms_snapshot, signature_data_url, signature_method, accepted_at, submitted_at,
       client_ip, user_agent, payload_sha256, signature_sha256)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    acceptanceId,
    row.id,
    row.current_version,
    signerName,
    signerRole,
    signerEmail,
    settings.version,
    settings.body,
    signatureDataUrl,
    signatureMethod,
    now,
    now,
    clientIp,
    userAgent,
    payloadSha256,
    signatureSha256,
  );

  const acceptanceSnapshot = {
    id: acceptanceId,
    onboardingId: row.id,
    versionNumber: row.current_version,
    signerName,
    signerRole,
    signerEmail,
    termsAccepted: true,
    termsVersion: settings.version,
    termsSnapshot: settings.body,
    signatureDataUrl,
    signatureMethod,
    acceptedAt: now,
    submittedAt: now,
    clientIp,
    userAgent,
    payloadSha256,
    signatureSha256,
  };

  const encryptedFormSnapshot = encryptAtRestText(JSON.stringify(formData)).value;

  db.prepare(
    `INSERT INTO onboarding_versions
      (id, onboarding_id, version_number, form_data_json, acceptance_json, submitted_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    crypto.randomUUID(),
    row.id,
    row.current_version,
    encryptedFormSnapshot,
    JSON.stringify(acceptanceSnapshot),
    now,
    now,
  );

  const prevStatus = row.status;
  db.prepare(
    `UPDATE onboardings
     SET client_name = ?, client_trade_name = ?, cnpj = ?, contact_name = ?, contact_email = ?,
         status = 'enviado_pelo_cliente', form_data_json = ?, submitted_at = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    formData.etapa1.razaoSocial.trim(),
    formData.etapa1.nomeFantasia.trim(),
    formData.etapa1.cnpj.trim(),
    formData.etapa2.principalNome.trim(),
    formData.etapa2.principalEmail.trim(),
    encryptedFormSnapshot,
    now,
    now,
    row.id,
  );

  recordHistory({
    onboardingId: row.id,
    actorType: 'client',
    actorName: signerName,
    action: `Onboarding enviado e formalizado (v${row.current_version})`,
    fromStatus: prevStatus,
    toStatus: 'enviado_pelo_cliente',
    details: `Termo v${settings.version} aceito por ${signerName} (${signerRole}). Hash SHA-256: ${payloadSha256.slice(0, 16)}...`,
  });

  recordAuditEvent({
    eventType: 'onboarding_submitted',
    actorId: row.id,
    actorName: signerName,
    actorRole: 'client',
    action: `Onboarding formalizado com assinatura eletrônica (v${row.current_version})`,
    targetType: 'onboarding',
    targetId: row.id,
    clientName: formData.etapa1.razaoSocial.trim(),
    result: 'success',
    req,
    metadata: {
      termsVersion: settings.version,
      signatureMethod,
      payloadSha256Prefix: payloadSha256.slice(0, 16),
    },
  });

  const updated = db.prepare('SELECT * FROM onboardings WHERE id = ?').get(row.id) as unknown as OnboardingRow;
  res.json(buildPublicPayload(updated));
});

// ==========================================
// 3. INTERNAL ADMIN PANEL ROUTES (RBAC PROTECTED)
// ==========================================

apiRouter.get('/admin/onboardings', requireInternalAuth, (req: InternalAuthRequest, res) => {
  const user = req.internalUser!;
  const canViewAll = hasPermission(user.permissions, 'onboardings.view_all');
  const canViewAssigned = hasPermission(user.permissions, 'onboardings.view_assigned');

  if (!canViewAll && !canViewAssigned) {
    recordSecurityEvent({
      eventType: 'rbac_permission_denied',
      severity: 'medium',
      req,
      details: `Usuário ${user.email} sem permissão de consulta de onboardings.`,
    });
    res.status(403).json({ error: 'Sem permissão para consultar registros de onboarding.' });
    return;
  }

  const rows = (
    canViewAll
      ? db.prepare('SELECT * FROM onboardings ORDER BY updated_at DESC').all()
      : db.prepare('SELECT * FROM onboardings WHERE assigned_to_id = ? ORDER BY updated_at DESC').all(user.id)
  ) as unknown as OnboardingRow[];

  const statusCounts: Record<OnboardingStatus, number> = {
    link_gerado: 0,
    aguardando_preenchimento: 0,
    em_preenchimento: 0,
    enviado_pelo_cliente: 0,
    em_analise_interna: 0,
    aguardando_complementacao: 0,
    aprovado: 0,
    concluido: 0,
    cancelado: 0,
  };

  for (const r of rows) {
    if (statusCounts[r.status] !== undefined) {
      statusCounts[r.status] += 1;
    }
  }

  const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'all';
  const assignedFilter = typeof req.query.assignedTo === 'string' ? req.query.assignedTo : 'all';
  const dateFrom = typeof req.query.from === 'string' ? req.query.from : '';
  const dateTo = typeof req.query.to === 'string' ? req.query.to : '';

  const filtered = rows.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (assignedFilter !== 'all' && (r.assigned_to_id || 'unassigned') !== assignedFilter) return false;
    if (dateFrom && r.created_at.slice(0, 10) < dateFrom) return false;
    if (dateTo && r.created_at.slice(0, 10) > dateTo) return false;
    if (search) {
      const hay = `${r.client_name} ${r.client_trade_name} ${r.cnpj} ${r.contact_name} ${r.contact_email}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const canManageLinks = hasPermission(user.permissions, 'onboardings.links_manage') || hasPermission(user.permissions, 'onboardings.create');

  const items = filtered.map((r) => ({
    id: r.id,
    publicToken: canManageLinks ? r.public_token : '',
    tokenExpiresAt: r.token_expires_at,
    tokenRevoked: Boolean(r.token_revoked),
    clientName: r.client_name,
    clientTradeName: r.client_trade_name,
    cnpj: r.cnpj,
    contactName: r.contact_name,
    contactEmail: r.contact_email,
    status: r.status,
    assignedToId: r.assigned_to_id,
    assignedToName: r.assigned_to_name,
    currentVersion: r.current_version,
    submittedAt: r.submitted_at,
    approvedAt: r.approved_at,
    completedAt: r.completed_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const internalUsers = db
    .prepare('SELECT id, name, email, role FROM internal_users WHERE active = 1 ORDER BY name ASC')
    .all();

  res.json({
    items,
    metrics: {
      total: rows.length,
      byStatus: statusCounts,
      statusOrder: ONBOARDING_STATUS_ORDER,
    },
    internalUsers,
  });
});

apiRouter.post('/admin/onboardings', requireInternalAuth, requirePermission('onboardings.create'), (req: InternalAuthRequest, res) => {
  const clientName = typeof req.body?.clientName === 'string' ? req.body.clientName.trim() : '';
  const clientTradeName = typeof req.body?.clientTradeName === 'string' ? req.body.clientTradeName.trim() : '';
  const cnpj = typeof req.body?.cnpj === 'string' ? req.body.cnpj.trim() : '';
  const contactName = typeof req.body?.contactName === 'string' ? req.body.contactName.trim() : '';
  const contactEmail = typeof req.body?.contactEmail === 'string' ? req.body.contactEmail.trim() : '';
  const expiresInDays = Number(req.body?.expiresInDays ?? 30);
  const assignedToId = typeof req.body?.assignedToId === 'string' && req.body.assignedToId ? req.body.assignedToId : null;

  if (clientName.length < 2) {
    res.status(400).json({ error: 'Informe a razão social ou nome do cliente.' });
    return;
  }
  if (cnpj && !isValidCnpj(cnpj)) {
    res.status(400).json({ error: 'CNPJ informado é inválido.' });
    return;
  }
  if (contactEmail && !isValidEmail(contactEmail)) {
    res.status(400).json({ error: 'E-mail de contato informado é inválido.' });
    return;
  }

  let assignedToName = req.internalUser!.name;
  let finalAssignedId = req.internalUser!.id;
  if (assignedToId) {
    const u = db.prepare('SELECT id, name FROM internal_users WHERE id = ? AND active = 1').get(assignedToId) as
      | { id: string; name: string }
      | undefined;
    if (u) {
      finalAssignedId = u.id;
      assignedToName = u.name;
    }
  }

  const id = crypto.randomUUID();
  const publicToken = crypto.randomBytes(24).toString('base64url');
  const now = new Date();
  const expiresAt =
    Number.isFinite(expiresInDays) && expiresInDays > 0
      ? new Date(now.getTime() + expiresInDays * 86400_000).toISOString()
      : null;

  const initialForm = createEmptyFormData({
    clientName,
    tradeName: clientTradeName,
    cnpj,
    contactName,
    contactEmail,
  });
  const storedFormJson = encryptAtRestText(JSON.stringify(initialForm)).value;

  db.prepare(
    `INSERT INTO onboardings
      (id, public_token, token_expires_at, token_revoked, client_name, client_trade_name, cnpj,
       contact_name, contact_email, status, assigned_to_id, assigned_to_name, form_data_json,
       internal_checklist_json, correction_request_notes, current_version, created_at, updated_at)
     VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, 'link_gerado', ?, ?, ?, ?, '', 1, ?, ?)`,
  ).run(
    id,
    publicToken,
    expiresAt,
    clientName,
    clientTradeName,
    cnpj,
    contactName,
    contactEmail,
    finalAssignedId,
    assignedToName,
    storedFormJson,
    JSON.stringify(DEFAULT_INTERNAL_CHECKLIST),
    now.toISOString(),
    now.toISOString(),
  );

  recordHistory({
    onboardingId: id,
    actorType: 'internal',
    actorName: req.internalUser!.name,
    action: 'Link individual de onboarding gerado',
    toStatus: 'link_gerado',
    details: expiresAt
      ? `Link seguro emitido para ${clientName} com validade até ${expiresAt.slice(0, 10)}.`
      : `Link seguro emitido para ${clientName} sem expiração programada.`,
  });

  recordAuditEvent({
    eventType: 'onboarding_created',
    actorId: req.internalUser!.id,
    actorName: req.internalUser!.name,
    actorRole: req.internalUser!.role,
    action: `Onboarding criado para ${clientName}`,
    targetType: 'onboarding',
    targetId: id,
    clientName,
    result: 'success',
    req,
    metadata: { assignedToId: finalAssignedId, expiresAt },
  });

  res.status(201).json({
    id,
    publicToken,
    tokenExpiresAt: expiresAt,
    clientName,
    status: 'link_gerado',
  });
});

function canAccessOnboardingRecord(user: NonNullable<InternalAuthRequest['internalUser']>, row: OnboardingRow): boolean {
  if (hasPermission(user.permissions, 'onboardings.view_all')) return true;
  if (hasPermission(user.permissions, 'onboardings.view_assigned') && row.assigned_to_id === user.id) return true;
  return false;
}

apiRouter.get('/admin/onboardings/:id', requireInternalAuth, (req: InternalAuthRequest, res) => {
  const user = req.internalUser!;
  const row = db.prepare('SELECT * FROM onboardings WHERE id = ?').get(req.params.id) as OnboardingRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Registro de onboarding não encontrado.' });
    return;
  }

  if (!canAccessOnboardingRecord(user, row)) {
    recordSecurityEvent({
      eventType: 'unauthorized_record_access',
      severity: 'high',
      req,
      details: `Usuário ${user.email} tentou acessar registro ${row.id} fora de sua alçada.`,
    });
    res.status(403).json({ error: 'Acesso negado a este registro de onboarding.' });
    return;
  }

  const canViewDocs = hasPermission(user.permissions, 'documents.view') || hasPermission(user.permissions, 'documents.download');
  const attachments = canViewDocs
    ? db
        .prepare(
          `SELECT id, onboarding_id AS onboardingId, step_key AS stepKey, original_name AS originalName,
                  mime_type AS mimeType, size_bytes AS sizeBytes, uploaded_by AS uploadedBy, uploaded_at AS uploadedAt
           FROM onboarding_attachments WHERE onboarding_id = ? ORDER BY uploaded_at DESC`,
        )
        .all(row.id)
    : [];

  const acceptances = (
    db
      .prepare(
        `SELECT id, onboarding_id AS onboardingId, version_number AS versionNumber, signer_name AS signerName,
                signer_role AS signerRole, signer_email AS signerEmail, terms_accepted AS termsAccepted,
                terms_version AS termsVersion, terms_snapshot AS termsSnapshot, signature_data_url AS signatureDataUrl,
                signature_method AS signatureMethod, accepted_at AS acceptedAt, submitted_at AS submittedAt,
                client_ip AS clientIp, user_agent AS userAgent, payload_sha256 AS payloadSha256,
                signature_sha256 AS signatureSha256
         FROM onboarding_acceptances WHERE onboarding_id = ? ORDER BY version_number DESC, accepted_at DESC`,
      )
      .all(row.id) as Array<Record<string, unknown>>
  ).map((a) => ({ ...a, termsAccepted: Boolean(a.termsAccepted) }));

  const versions = (
    db
      .prepare('SELECT * FROM onboarding_versions WHERE onboarding_id = ? ORDER BY version_number DESC')
      .all(row.id) as unknown as Array<{
      id: string;
      onboarding_id: string;
      version_number: number;
      form_data_json: string;
      acceptance_json: string | null;
      submitted_at: string;
      created_at: string;
    }>
  ).map((v) => ({
    id: v.id,
    onboardingId: v.onboarding_id,
    versionNumber: v.version_number,
    formData: safeParseFormData(v.form_data_json),
    acceptance: v.acceptance_json ? JSON.parse(v.acceptance_json) : null,
    submittedAt: v.submitted_at,
    createdAt: v.created_at,
  }));

  const internalNotes = db
    .prepare(
      `SELECT id, onboarding_id AS onboardingId, author_id AS authorId, author_name AS authorName,
              note, created_at AS createdAt
       FROM onboarding_internal_notes WHERE onboarding_id = ? ORDER BY created_at DESC`,
    )
    .all(row.id);

  const history = db
    .prepare(
      `SELECT id, onboarding_id AS onboardingId, actor_type AS actorType, actor_name AS actorName,
              action, from_status AS fromStatus, to_status AS toStatus, details, created_at AS createdAt
       FROM onboarding_history WHERE onboarding_id = ? ORDER BY created_at DESC`,
    )
    .all(row.id);

  recordAuditEvent({
    eventType: 'onboarding_viewed',
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: `Prontuário de onboarding consultado (${row.client_name})`,
    targetType: 'onboarding',
    targetId: row.id,
    clientName: row.client_name,
    result: 'success',
    req,
  });

  const canManageLinks = hasPermission(user.permissions, 'onboardings.links_manage') || hasPermission(user.permissions, 'onboardings.create');

  res.json({
    id: row.id,
    publicToken: canManageLinks ? row.public_token : '',
    tokenExpiresAt: row.token_expires_at,
    tokenRevoked: Boolean(row.token_revoked),
    clientName: row.client_name,
    clientTradeName: row.client_trade_name,
    cnpj: row.cnpj,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    status: row.status,
    assignedToId: row.assigned_to_id,
    assignedToName: row.assigned_to_name,
    currentVersion: row.current_version,
    correctionRequestNotes: row.correction_request_notes,
    submittedAt: row.submitted_at,
    approvedAt: row.approved_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    formData: safeParseFormData(row.form_data_json),
    internalChecklist: JSON.parse(row.internal_checklist_json) as InternalChecklistItem[],
    attachments,
    acceptances,
    versions,
    internalNotes,
    history,
  });
});

apiRouter.patch('/admin/onboardings/:id/status', requireInternalAuth, (req: InternalAuthRequest, res) => {
  const user = req.internalUser!;
  const row = db.prepare('SELECT * FROM onboardings WHERE id = ?').get(req.params.id) as OnboardingRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Onboarding não encontrado.' });
    return;
  }

  const nextStatus = req.body?.status as OnboardingStatus | undefined;
  const correctionNotes = typeof req.body?.correctionRequestNotes === 'string' ? req.body.correctionRequestNotes.trim() : '';

  if (!nextStatus || !ONBOARDING_STATUS_ORDER.includes(nextStatus)) {
    res.status(400).json({ error: 'Status inválido.' });
    return;
  }

  const requiredPerm: PermissionKey =
    nextStatus === 'aprovado'
      ? 'onboardings.approve'
      : nextStatus === 'concluido' || nextStatus === 'cancelado'
        ? 'onboardings.complete'
        : nextStatus === 'aguardando_complementacao'
          ? 'onboardings.request_correction'
          : 'onboardings.edit';

  if (!hasPermission(user.permissions, requiredPerm)) {
    recordAuditEvent({
      eventType: 'permission_denied',
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: `Tentativa de alteração de status para ${nextStatus} sem permissão ${requiredPerm}`,
      targetType: 'onboarding',
      targetId: row.id,
      clientName: row.client_name,
      result: 'blocked',
      req,
    });
    res.status(403).json({ error: `Permissão "${requiredPerm}" necessária para alterar o status para ${nextStatus}.` });
    return;
  }

  if (nextStatus === 'aguardando_complementacao' && correctionNotes.length < 5) {
    res.status(400).json({
      error: 'Descreva claramente quais correções ou complementações o cliente precisa realizar.',
    });
    return;
  }

  const now = new Date().toISOString();
  let nextVersion = row.current_version;
  let approvedAt = row.approved_at;
  let completedAt = row.completed_at;

  if (nextStatus === 'aguardando_complementacao' && row.status !== 'aguardando_complementacao') {
    nextVersion = row.current_version + 1;
  }
  if (nextStatus === 'aprovado') approvedAt = now;
  if (nextStatus === 'concluido') completedAt = now;

  db.prepare(
    `UPDATE onboardings
     SET status = ?, correction_request_notes = ?, current_version = ?, approved_at = ?, completed_at = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    nextStatus,
    nextStatus === 'aguardando_complementacao' ? correctionNotes : row.correction_request_notes,
    nextVersion,
    approvedAt,
    completedAt,
    now,
    row.id,
  );

  const actionLabels: Record<OnboardingStatus, string> = {
    link_gerado: 'Link gerado',
    aguardando_preenchimento: 'Marcado como aguardando preenchimento',
    em_preenchimento: 'Retornado para preenchimento',
    enviado_pelo_cliente: 'Marcado como enviado',
    em_analise_interna: 'Análise interna iniciada',
    aguardando_complementacao: 'Complementação solicitada ao cliente',
    aprovado: 'Onboarding aprovado',
    concluido: 'Onboarding concluído',
    cancelado: 'Onboarding cancelado',
  };

  recordHistory({
    onboardingId: row.id,
    actorType: 'internal',
    actorName: user.name,
    action: actionLabels[nextStatus],
    fromStatus: row.status,
    toStatus: nextStatus,
    details:
      nextStatus === 'aguardando_complementacao'
        ? `Pendências apontadas: ${correctionNotes}`
        : `Alteração de status realizada por ${user.name}.`,
  });

  const auditEventMap: Partial<Record<OnboardingStatus, string>> = {
    aprovado: 'onboarding_approved',
    cancelado: 'onboarding_rejected_or_cancelled',
    aguardando_complementacao: 'correction_requested',
    concluido: 'onboarding_completed',
  };

  recordAuditEvent({
    eventType: auditEventMap[nextStatus] || 'onboarding_status_changed',
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: actionLabels[nextStatus],
    targetType: 'onboarding',
    targetId: row.id,
    clientName: row.client_name,
    result: 'success',
    req,
    justification: correctionNotes,
    metadata: { fromStatus: row.status, toStatus: nextStatus, nextVersion },
  });

  res.json({ ok: true, status: nextStatus, currentVersion: nextVersion });
});

apiRouter.patch(
  '/admin/onboardings/:id/assign',
  requireInternalAuth,
  requirePermission('onboardings.assign'),
  (req: InternalAuthRequest, res) => {
    const row = db.prepare('SELECT * FROM onboardings WHERE id = ?').get(req.params.id) as OnboardingRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Onboarding não encontrado.' });
      return;
    }

    const userId = typeof req.body?.assignedToId === 'string' ? req.body.assignedToId : '';
    const user = db.prepare('SELECT id, name FROM internal_users WHERE id = ? AND active = 1').get(userId) as
      | { id: string; name: string }
      | undefined;

    if (!user) {
      res.status(404).json({ error: 'Responsável interno não encontrado.' });
      return;
    }

    db.prepare('UPDATE onboardings SET assigned_to_id = ?, assigned_to_name = ?, updated_at = ? WHERE id = ?').run(
      user.id,
      user.name,
      new Date().toISOString(),
      row.id,
    );

    recordHistory({
      onboardingId: row.id,
      actorType: 'internal',
      actorName: req.internalUser!.name,
      action: 'Responsável interno alterado',
      details: `Responsável alterado de "${row.assigned_to_name || 'Não atribuído'}" para "${user.name}".`,
    });

    recordAuditEvent({
      eventType: 'onboarding_assigned',
      actorId: req.internalUser!.id,
      actorName: req.internalUser!.name,
      actorRole: req.internalUser!.role,
      action: `Responsável alterado para ${user.name}`,
      targetType: 'onboarding',
      targetId: row.id,
      clientName: row.client_name,
      result: 'success',
      req,
      metadata: { assignedToId: user.id, assignedToName: user.name },
    });

    res.json({ ok: true, assignedToId: user.id, assignedToName: user.name });
  },
);

apiRouter.patch(
  '/admin/onboardings/:id/checklist',
  requireInternalAuth,
  requirePermission('checklist.update'),
  (req: InternalAuthRequest, res) => {
    const actor = req.internalUser!;
    const row = db.prepare('SELECT * FROM onboardings WHERE id = ?').get(req.params.id) as OnboardingRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Onboarding não encontrado.' });
      return;
    }
    if (!canAccessOnboardingRecord(actor, row)) {
      res.status(403).json({ error: 'Sem permissão para atualizar este registro não atribuído a você.' });
      return;
    }

    const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId : '';
    const completed = Boolean(req.body?.completed);
    const checklist = JSON.parse(row.internal_checklist_json) as InternalChecklistItem[];
    const item = checklist.find((c) => c.id === itemId);
    if (!item) {
      res.status(400).json({ error: 'Item do checklist interno não encontrado.' });
      return;
    }

    item.completed = completed;
    item.updatedAt = new Date().toISOString();
    item.updatedBy = actor.name;

    db.prepare('UPDATE onboardings SET internal_checklist_json = ?, updated_at = ? WHERE id = ?').run(
      JSON.stringify(checklist),
      new Date().toISOString(),
      row.id,
    );

    recordAuditEvent({
      eventType: 'checklist_updated',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: `Checklist "${item.label}" marcado como ${completed ? 'concluído' : 'pendente'}`,
      targetType: 'onboarding',
      targetId: row.id,
      clientName: row.client_name,
      result: 'success',
      req,
    });

    res.json({ ok: true, internalChecklist: checklist });
  },
);

apiRouter.post(
  '/admin/onboardings/:id/notes',
  requireInternalAuth,
  requirePermission('notes.create'),
  (req: InternalAuthRequest, res) => {
    const actor = req.internalUser!;
    const row = db.prepare('SELECT * FROM onboardings WHERE id = ?').get(req.params.id) as OnboardingRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Onboarding não encontrado.' });
      return;
    }
    if (!canAccessOnboardingRecord(actor, row)) {
      res.status(403).json({ error: 'Sem permissão para incluir notas em registro não atribuído a você.' });
      return;
    }

    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
    if (note.length < 2) {
      res.status(400).json({ error: 'Digite uma observação antes de salvar.' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO onboarding_internal_notes (id, onboarding_id, author_id, author_name, note, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(id, row.id, actor.id, actor.name, note, now);

    recordHistory({
      onboardingId: row.id,
      actorType: 'internal',
      actorName: actor.name,
      action: 'Observação interna registrada',
      details: 'Nova anotação interna adicionada pela equipe responsável.',
    });

    recordAuditEvent({
      eventType: 'internal_note_created',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Observação operacional registrada',
      targetType: 'onboarding',
      targetId: row.id,
      clientName: row.client_name,
      result: 'success',
      req,
    });

    res.status(201).json({
      id,
      onboardingId: row.id,
      authorId: actor.id,
      authorName: actor.name,
      note,
      createdAt: now,
    });
  },
);

apiRouter.post(
  '/admin/onboardings/:id/link',
  requireInternalAuth,
  requirePermission('onboardings.links_manage'),
  (req: InternalAuthRequest, res) => {
    const actor = req.internalUser!;
    const row = db.prepare('SELECT * FROM onboardings WHERE id = ?').get(req.params.id) as OnboardingRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Onboarding não encontrado.' });
      return;
    }

    const action = req.body?.action as 'revoke' | 'restore' | 'extend' | 'regenerate';
    const now = new Date();

    if (action === 'revoke') {
      db.prepare('UPDATE onboardings SET token_revoked = 1, updated_at = ? WHERE id = ?').run(now.toISOString(), row.id);
      recordHistory({
        onboardingId: row.id,
        actorType: 'internal',
        actorName: actor.name,
        action: 'Link de acesso revogado',
        details: 'Acesso público ao formulário bloqueado pela equipe interna.',
      });
      recordAuditEvent({
        eventType: 'portal_link_revoked',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'Link individual do cliente revogado',
        targetType: 'onboarding',
        targetId: row.id,
        clientName: row.client_name,
        result: 'success',
        req,
      });
      res.json({ ok: true, tokenRevoked: true, publicToken: row.public_token, tokenExpiresAt: row.token_expires_at });
      return;
    }

    if (action === 'restore') {
      db.prepare('UPDATE onboardings SET token_revoked = 0, updated_at = ? WHERE id = ?').run(now.toISOString(), row.id);
      recordHistory({
        onboardingId: row.id,
        actorType: 'internal',
        actorName: actor.name,
        action: 'Link de acesso reativado',
        details: 'Acesso público restaurado pela equipe interna.',
      });
      recordAuditEvent({
        eventType: 'portal_link_restored',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'Link individual do cliente reativado',
        targetType: 'onboarding',
        targetId: row.id,
        clientName: row.client_name,
        result: 'success',
        req,
      });
      res.json({ ok: true, tokenRevoked: false, publicToken: row.public_token, tokenExpiresAt: row.token_expires_at });
      return;
    }

    if (action === 'extend') {
      const days = Number(req.body?.days ?? 30);
      const expiresAt = new Date(now.getTime() + Math.max(1, days) * 86400_000).toISOString();
      db.prepare('UPDATE onboardings SET token_expires_at = ?, token_revoked = 0, updated_at = ? WHERE id = ?').run(
        expiresAt,
        now.toISOString(),
        row.id,
      );
      recordHistory({
        onboardingId: row.id,
        actorType: 'internal',
        actorName: actor.name,
        action: 'Validade do link prorrogada',
        details: `Nova expiração definida para ${expiresAt.slice(0, 10)}.`,
      });
      recordAuditEvent({
        eventType: 'portal_link_extended',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: `Validade do link prorrogada até ${expiresAt.slice(0, 10)}`,
        targetType: 'onboarding',
        targetId: row.id,
        clientName: row.client_name,
        result: 'success',
        req,
      });
      res.json({ ok: true, tokenRevoked: false, publicToken: row.public_token, tokenExpiresAt: expiresAt });
      return;
    }

    if (action === 'regenerate') {
      const newToken = crypto.randomBytes(24).toString('base64url');
      const days = Number(req.body?.days ?? 30);
      const expiresAt = new Date(now.getTime() + Math.max(1, days) * 86400_000).toISOString();
      db.prepare(
        'UPDATE onboardings SET public_token = ?, token_expires_at = ?, token_revoked = 0, updated_at = ? WHERE id = ?',
      ).run(newToken, expiresAt, now.toISOString(), row.id);
      recordHistory({
        onboardingId: row.id,
        actorType: 'internal',
        actorName: actor.name,
        action: 'Novo token de acesso emitido',
        details: 'Token anterior invalidado e substituído por um novo identificador exclusivo.',
      });
      recordAuditEvent({
        eventType: 'portal_link_regenerated',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'Token de acesso do cliente regenerado',
        targetType: 'onboarding',
        targetId: row.id,
        clientName: row.client_name,
        result: 'success',
        req,
      });
      res.json({ ok: true, tokenRevoked: false, publicToken: newToken, tokenExpiresAt: expiresAt });
      return;
    }

    res.status(400).json({ error: 'Ação de gerenciamento de link inválida.' });
  },
);

apiRouter.get(
  '/admin/onboardings/:id/attachments/:attachmentId',
  requireInternalAuth,
  requirePermission('documents.download'),
  (req: InternalAuthRequest, res) => {
    const actor = req.internalUser!;
    const row = db.prepare('SELECT * FROM onboardings WHERE id = ?').get(req.params.id) as OnboardingRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Onboarding não encontrado.' });
      return;
    }
    if (!canAccessOnboardingRecord(actor, row)) {
      res.status(403).json({ error: 'Acesso negado aos documentos deste registro.' });
      return;
    }

    const att = db
      .prepare('SELECT * FROM onboarding_attachments WHERE id = ? AND onboarding_id = ?')
      .get(req.params.attachmentId, req.params.id) as
      | { original_name: string; stored_name: string; mime_type: string }
      | undefined;

    if (!att) {
      res.status(404).json({ error: 'Anexo não encontrado.' });
      return;
    }

    const onboardingDir = path.resolve(UPLOADS_DIR, req.params.id);
    const filePath = path.resolve(onboardingDir, att.stored_name);
    if (!filePath.startsWith(onboardingDir + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Arquivo não localizado no armazenamento.' });
      return;
    }

    const plainBuffer = decryptAtRestBuffer(fs.readFileSync(filePath));
    recordAuditEvent({
      eventType: 'document_downloaded',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: `Download interno de anexo: ${att.original_name}`,
      targetType: 'attachment',
      targetId: req.params.attachmentId,
      clientName: row.client_name,
      result: 'success',
      req,
    });

    res.setHeader('Content-Type', att.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(att.original_name)}"`);
    res.send(plainBuffer);
  },
);

apiRouter.get('/admin/settings', requireInternalAuth, (req: InternalAuthRequest, res) => {
  if (!hasPermission(req.internalUser!.permissions, 'flows.configure') && !hasPermission(req.internalUser!.permissions, 'governance.view')) {
    res.status(403).json({ error: 'Sem permissão para consultar configurações operacionais.' });
    return;
  }
  res.json(getSettingsMap());
});

apiRouter.patch(
  '/admin/settings',
  requireInternalAuth,
  requirePermission('flows.configure'),
  (req: InternalAuthRequest, res) => {
    const actor = req.internalUser!;
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const version = typeof req.body?.version === 'string' ? req.body.version.trim() : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const estimatedMinutes = Number(req.body?.estimatedMinutes ?? 15);
    const lgpdRetentionDays = Number(req.body?.lgpdRetentionDays ?? 365);

    if (title.length < 3 || version.length < 1 || body.length < 20) {
      res.status(400).json({ error: 'Título, versão e texto do termo são obrigatórios.' });
      return;
    }

    const now = new Date().toISOString();
    const upsert = db.prepare(
      `INSERT INTO app_settings (key, value, updated_at, updated_by)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    );

    upsert.run('terms_title', title, now, actor.name);
    upsert.run('terms_version', version, now, actor.name);
    upsert.run('terms_body', body, now, actor.name);
    upsert.run('estimated_minutes', String(Math.max(1, Math.min(180, estimatedMinutes))), now, actor.name);
    upsert.run('lgpd_retention_days', String(Math.max(30, Math.min(3650, lgpdRetentionDays))), now, actor.name);

    recordAuditEvent({
      eventType: 'flow_settings_updated',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: `Configurações do Termo de Aceite atualizadas (v${version})`,
      targetType: 'settings',
      targetId: 'terms_config',
      result: 'success',
      req,
      metadata: { version, estimatedMinutes, lgpdRetentionDays },
    });

    res.json(getSettingsMap());
  },
);
