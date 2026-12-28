import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { LegalAndPrivacyConfig, SupplierProcessorInfo } from '../src/shared/legalSchema.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
export const DB_PATH = path.join(DATA_DIR, 'onboard360.sqlite');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(BACKUPS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS internal_users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL DEFAULT 'analyst',
    password_hash TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    permissions_json TEXT,
    mfa_enabled INTEGER NOT NULL DEFAULT 0,
    mfa_secret_enc TEXT,
    mfa_recovery_hashes_json TEXT,
    failed_login_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    last_login_at TEXT,
    token_version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_version INTEGER NOT NULL DEFAULT 1,
    ip TEXT NOT NULL,
    user_agent TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    idle_expires_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    revoked_at TEXT
  );

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS onboardings (
    id TEXT PRIMARY KEY,
    public_token TEXT NOT NULL UNIQUE,
    token_expires_at TEXT,
    token_revoked INTEGER NOT NULL DEFAULT 0,
    client_name TEXT NOT NULL,
    client_trade_name TEXT DEFAULT '',
    cnpj TEXT DEFAULT '',
    contact_name TEXT DEFAULT '',
    contact_email TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'link_gerado',
    assigned_to_id TEXT,
    assigned_to_name TEXT DEFAULT '',
    form_data_json TEXT NOT NULL,
    internal_checklist_json TEXT NOT NULL,
    correction_request_notes TEXT DEFAULT '',
    current_version INTEGER NOT NULL DEFAULT 1,
    submitted_at TEXT,
    approved_at TEXT,
    completed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS onboarding_versions (
    id TEXT PRIMARY KEY,
    onboarding_id TEXT NOT NULL,
    version_number INTEGER NOT NULL,
    form_data_json TEXT NOT NULL,
    acceptance_json TEXT,
    submitted_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (onboarding_id) REFERENCES onboardings(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS onboarding_acceptances (
    id TEXT PRIMARY KEY,
    onboarding_id TEXT NOT NULL,
    version_number INTEGER NOT NULL,
    signer_name TEXT NOT NULL,
    signer_role TEXT NOT NULL,
    signer_email TEXT NOT NULL,
    terms_accepted INTEGER NOT NULL DEFAULT 1,
    terms_version TEXT NOT NULL,
    terms_snapshot TEXT NOT NULL,
    signature_data_url TEXT NOT NULL,
    signature_method TEXT NOT NULL,
    accepted_at TEXT NOT NULL,
    submitted_at TEXT NOT NULL,
    client_ip TEXT NOT NULL,
    user_agent TEXT NOT NULL,
    payload_sha256 TEXT NOT NULL,
    signature_sha256 TEXT NOT NULL,
    FOREIGN KEY (onboarding_id) REFERENCES onboardings(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS onboarding_attachments (
    id TEXT PRIMARY KEY,
    onboarding_id TEXT NOT NULL,
    step_key TEXT NOT NULL,
    original_name TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    uploaded_by TEXT NOT NULL,
    uploaded_at TEXT NOT NULL,
    FOREIGN KEY (onboarding_id) REFERENCES onboardings(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS onboarding_internal_notes (
    id TEXT PRIMARY KEY,
    onboarding_id TEXT NOT NULL,
    author_id TEXT NOT NULL,
    author_name TEXT NOT NULL,
    note TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (onboarding_id) REFERENCES onboardings(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS onboarding_history (
    id TEXT PRIMARY KEY,
    onboarding_id TEXT NOT NULL,
    actor_type TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    action TEXT NOT NULL,
    from_status TEXT,
    to_status TEXT,
    details TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (onboarding_id) REFERENCES onboardings(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    client_name TEXT DEFAULT '',
    result TEXT NOT NULL,
    ip TEXT NOT NULL,
    user_agent TEXT NOT NULL,
    justification TEXT DEFAULT '',
    metadata_json TEXT NOT NULL,
    prev_hash TEXT NOT NULL,
    entry_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
  BEFORE UPDATE ON audit_logs
  BEGIN
    SELECT RAISE(ABORT, 'Registros de auditoria sao imutaveis e nao podem ser alterados.');
  END;

  CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
  BEFORE DELETE ON audit_logs
  BEGIN
    SELECT RAISE(ABORT, 'Registros de auditoria sao imutaveis e nao podem ser excluidos.');
  END;

  CREATE TABLE IF NOT EXISTS security_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL,
    ip TEXT NOT NULL,
    route TEXT NOT NULL,
    details TEXT NOT NULL,
    blocked INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS data_subject_requests (
    id TEXT PRIMARY KEY,
    protocol TEXT NOT NULL UNIQUE,
    requester_name TEXT NOT NULL,
    requester_email TEXT NOT NULL,
    requester_document TEXT DEFAULT '',
    company_name TEXT DEFAULT '',
    request_type TEXT NOT NULL,
    details TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'aberta',
    resolution_notes TEXT DEFAULT '',
    handled_by_id TEXT,
    handled_by_name TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cookie_consents (
    id TEXT PRIMARY KEY,
    visitor_id TEXT NOT NULL,
    necessary INTEGER NOT NULL DEFAULT 1,
    preferences INTEGER NOT NULL DEFAULT 0,
    analytics INTEGER NOT NULL DEFAULT 0,
    marketing INTEGER NOT NULL DEFAULT 0,
    policy_version TEXT NOT NULL,
    action_type TEXT NOT NULL,
    ip TEXT NOT NULL,
    user_agent TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS platform_terms_acceptances (
    id TEXT PRIMARY KEY,
    actor_type TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    actor_email TEXT NOT NULL,
    terms_version TEXT NOT NULL,
    accepted_at TEXT NOT NULL,
    ip TEXT NOT NULL,
    user_agent TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS backup_runs (
    id TEXT PRIMARY KEY,
    file_name TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    encrypted INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    restore_tested_at TEXT,
    restore_test_result TEXT DEFAULT '',
    restore_test_details TEXT DEFAULT '',
    created_by_id TEXT NOT NULL,
    created_by_name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_onboardings_token ON onboardings(public_token);
  CREATE INDEX IF NOT EXISTS idx_onboardings_status ON onboardings(status);
  CREATE INDEX IF NOT EXISTS idx_history_onboarding ON onboarding_history(onboarding_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_acceptances_onboarding ON onboarding_acceptances(onboarding_id, version_number);
  CREATE INDEX IF NOT EXISTS idx_audit_created_at ON audit_logs(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_audit_event_type ON audit_logs(event_type);
  CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_id);
  CREATE INDEX IF NOT EXISTS idx_security_events_created ON security_events(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id);
`);

// Safe incremental column migrations for existing internal_users databases
const existingUserCols = new Set(
  (db.prepare('PRAGMA table_info(internal_users)').all() as Array<{ name: string }>).map((c) => c.name),
);

const USER_COLUMN_MIGRATIONS: Array<[string, string]> = [
  ['permissions_json', 'TEXT'],
  ['mfa_enabled', 'INTEGER NOT NULL DEFAULT 0'],
  ['mfa_secret_enc', 'TEXT'],
  ['mfa_recovery_hashes_json', 'TEXT'],
  ['failed_login_attempts', 'INTEGER NOT NULL DEFAULT 0'],
  ['locked_until', 'TEXT'],
  ['last_login_at', 'TEXT'],
  ['token_version', 'INTEGER NOT NULL DEFAULT 1'],
];

for (const [col, def] of USER_COLUMN_MIGRATIONS) {
  if (!existingUserCols.has(col)) {
    db.exec(`ALTER TABLE internal_users ADD COLUMN ${col} ${def};`);
  }
}

const DEFAULT_TERMS_BODY = `1. Objeto e Finalidade do Levantamento
As informações declaradas neste Portal de Onboarding serão utilizadas pela plataforma Onboard360 exclusivamente para dimensionamento técnico, planejamento operacional, configuração de acessos e sustentação dos recursos tecnológicos contratados, em conformidade com o escopo comercial vigente.

2. Veracidade e Atualização dos Dados
O signatário declara que os dados cadastrais, contatos de responsáveis, informações de ambiente e anexos fornecidos refletem com precisão a realidade operacional da empresa contratante na presente data, comprometendo-se a comunicar eventuais alterações relevantes à equipe responsável.

3. Tratamento de Dados e LGPD (Lei nº 13.709/2018)
Os dados pessoais de contatos corporativos e registros técnicos coletados neste processo são tratados para execução contratual e atendimento técnico, sob controle de acesso restrito à equipe autorizada, registro de logs de auditoria e política de retenção definida.

4. Formalização Eletrônica e Rastreabilidade
O aceite eletrônico registrado ao final deste formulário vincula a assinatura manuscrita ou acessível capturada, identificação do signatário, versão deste termo, data e horário de envio, endereço de origem e resumo criptográfico (SHA-256) dos dados submetidos para fins de integridade e rastreabilidade operacional.`;

function ensureSetting(key: string, value: string) {
  const existing = db.prepare('SELECT key FROM app_settings WHERE key = ?').get(key);
  if (!existing) {
    db.prepare('INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?)').run(
      key,
      value,
      new Date().toISOString(),
      'system',
    );
  }
}

ensureSetting('terms_title', 'Termo de Ciência, Veracidade e Concordância de Onboarding');
ensureSetting('terms_version', '1.0');
ensureSetting('terms_body', DEFAULT_TERMS_BODY);
ensureSetting('estimated_minutes', '15');
ensureSetting('lgpd_retention_days', '365');

// Configurable Legal / Privacy / Security settings (no fabricated official data)
ensureSetting('privacy_controller_legal_name', '');
ensureSetting('privacy_controller_trade_name', 'Onboard360');
ensureSetting('privacy_controller_cnpj', '');
ensureSetting('privacy_controller_address', '');
ensureSetting('privacy_email', '');
ensureSetting('privacy_dpo_name', '');
ensureSetting('privacy_dpo_contact', '');
ensureSetting('privacy_storage_location', '');
ensureSetting('privacy_retention_criteria', '');
ensureSetting('privacy_suppliers_json', '[]');
ensureSetting('privacy_policy_version', '1.0');
ensureSetting('privacy_policy_published_at', new Date().toISOString().slice(0, 10));
ensureSetting('terms_use_version', '1.0');
ensureSetting('terms_use_published_at', new Date().toISOString().slice(0, 10));
ensureSetting('cookies_policy_version', '1.0');
ensureSetting('cookies_policy_published_at', new Date().toISOString().slice(0, 10));
ensureSetting('support_channel', '');
ensureSetting('require_admin_mfa', 'true');
ensureSetting('session_idle_minutes', '30');

function readSettingsRawMap(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM app_settings').all() as Array<{ key: string; value: string }>;
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;
  return map;
}

export function getSettingsMap() {
  const map = readSettingsRawMap();
  return {
    title: map.terms_title || 'Termo de Ciência e Concordância',
    version: map.terms_version || '1.0',
    body: map.terms_body || DEFAULT_TERMS_BODY,
    estimatedMinutes: Number(map.estimated_minutes || '15') || 15,
    lgpdRetentionDays: Number(map.lgpd_retention_days || '365') || 365,
  };
}

export function getLegalAndPrivacyConfig(): LegalAndPrivacyConfig {
  const map = readSettingsRawMap();
  let suppliers: SupplierProcessorInfo[] = [];
  try {
    const parsed = JSON.parse(map.privacy_suppliers_json || '[]');
    if (Array.isArray(parsed)) {
      suppliers = parsed.filter(
        (s): s is SupplierProcessorInfo =>
          Boolean(s && typeof s.name === 'string' && typeof s.purpose === 'string'),
      );
    }
  } catch {
    suppliers = [];
  }

  return {
    controllerLegalName: map.privacy_controller_legal_name || '',
    controllerTradeName: map.privacy_controller_trade_name || 'Onboard360',
    controllerCnpj: map.privacy_controller_cnpj || '',
    controllerAddress: map.privacy_controller_address || '',
    privacyEmail: map.privacy_email || '',
    dpoName: map.privacy_dpo_name || '',
    dpoContact: map.privacy_dpo_contact || '',
    storageLocation: map.privacy_storage_location || '',
    retentionCriteria: map.privacy_retention_criteria || '',
    suppliers,
    privacyPolicyVersion: map.privacy_policy_version || '1.0',
    privacyPolicyPublishedAt: map.privacy_policy_published_at || new Date().toISOString().slice(0, 10),
    termsOfUseVersion: map.terms_use_version || '1.0',
    termsOfUsePublishedAt: map.terms_use_published_at || new Date().toISOString().slice(0, 10),
    cookiesPolicyVersion: map.cookies_policy_version || '1.0',
    cookiesPolicyPublishedAt: map.cookies_policy_published_at || new Date().toISOString().slice(0, 10),
    supportChannel: map.support_channel || '',
  };
}

export function getSecurityPolicySettings() {
  const map = readSettingsRawMap();
  return {
    requireAdminMfa: map.require_admin_mfa !== 'false',
    sessionIdleMinutes: Math.max(5, Math.min(240, Number(map.session_idle_minutes || '30') || 30)),
  };
}
