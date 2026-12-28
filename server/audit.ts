import crypto from 'node:crypto';
import type { Request } from 'express';
import { db } from './db.ts';

const SENSITIVE_KEY_PATTERN =
  /password|passcode|secret|token|authorization|signaturedataurl|contentbase64|mfacode|recoverycode/i;

function sanitizeMetadata(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      clean[k] = '[REDACTED]';
    } else if (typeof v === 'string') {
      clean[k] = v.length > 300 ? `${v.slice(0, 300)}...` : v;
    } else if (typeof v === 'number' || typeof v === 'boolean' || v === null) {
      clean[k] = v;
    } else if (Array.isArray(v)) {
      clean[k] = v.slice(0, 20).map((item) => (typeof item === 'string' ? item.slice(0, 120) : item));
    }
  }
  return clean;
}

export function getRequestIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function getRequestUserAgent(req: Request): string {
  const ua = req.headers['user-agent'];
  return typeof ua === 'string' ? ua.slice(0, 250) : 'unknown';
}

export function recordAuditEvent(params: {
  eventType: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  clientName?: string;
  result: 'success' | 'failure' | 'blocked';
  req?: Request;
  ip?: string;
  userAgent?: string;
  justification?: string;
  metadata?: Record<string, unknown>;
}): string {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const ip = params.ip || (params.req ? getRequestIp(params.req) : 'system');
  const userAgent = params.userAgent || (params.req ? getRequestUserAgent(params.req) : 'system');
  const safeMeta = JSON.stringify(sanitizeMetadata(params.metadata));
  const justification = (params.justification || '').slice(0, 500);
  const clientName = (params.clientName || '').slice(0, 200);

  const lastRow = db
    .prepare('SELECT entry_hash FROM audit_logs ORDER BY rowid DESC LIMIT 1')
    .get() as { entry_hash: string } | undefined;
  const prevHash = lastRow?.entry_hash || 'GENESIS';

  const canonical = JSON.stringify({
    id,
    eventType: params.eventType,
    actorId: params.actorId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId,
    clientName,
    result: params.result,
    ip,
    justification,
    metadataJson: safeMeta,
    prevHash,
    createdAt,
  });

  const entryHash = crypto.createHash('sha256').update(canonical).digest('hex');

  db.prepare(
    `INSERT INTO audit_logs
      (id, event_type, actor_id, actor_name, actor_role, action, target_type, target_id, client_name,
       result, ip, user_agent, justification, metadata_json, prev_hash, entry_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    params.eventType,
    params.actorId,
    params.actorName,
    params.actorRole,
    params.action,
    params.targetType,
    params.targetId,
    clientName,
    params.result,
    ip,
    userAgent,
    justification,
    safeMeta,
    prevHash,
    entryHash,
    createdAt,
  );

  return id;
}

export function verifyAuditChain(): {
  valid: boolean;
  totalEntries: number;
  brokenAtId: string | null;
} {
  const rows = db
    .prepare(
      `SELECT id, event_type, actor_id, actor_name, actor_role, action, target_type, target_id,
              client_name, result, ip, justification, metadata_json, prev_hash, entry_hash, created_at
       FROM audit_logs ORDER BY rowid ASC`,
    )
    .all() as Array<{
    id: string;
    event_type: string;
    actor_id: string;
    actor_name: string;
    actor_role: string;
    action: string;
    target_type: string;
    target_id: string;
    client_name: string;
    result: string;
    ip: string;
    justification: string;
    metadata_json: string;
    prev_hash: string;
    entry_hash: string;
    created_at: string;
  }>;

  let expectedPrev = 'GENESIS';
  for (const row of rows) {
    if (row.prev_hash !== expectedPrev) {
      return { valid: false, totalEntries: rows.length, brokenAtId: row.id };
    }
    const canonical = JSON.stringify({
      id: row.id,
      eventType: row.event_type,
      actorId: row.actor_id,
      actorName: row.actor_name,
      actorRole: row.actor_role,
      action: row.action,
      targetType: row.target_type,
      targetId: row.target_id,
      clientName: row.client_name,
      result: row.result,
      ip: row.ip,
      justification: row.justification,
      metadataJson: row.metadata_json,
      prevHash: row.prev_hash,
      createdAt: row.created_at,
    });
    const recomputed = crypto.createHash('sha256').update(canonical).digest('hex');
    if (recomputed !== row.entry_hash) {
      return { valid: false, totalEntries: rows.length, brokenAtId: row.id };
    }
    expectedPrev = row.entry_hash;
  }

  return { valid: true, totalEntries: rows.length, brokenAtId: null };
}

export function recordSecurityEvent(params: {
  eventType: string;
  severity: 'low' | 'medium' | 'high';
  req?: Request;
  ip?: string;
  route?: string;
  details: string;
  blocked?: boolean;
}) {
  const id = crypto.randomUUID();
  const ip = params.ip || (params.req ? getRequestIp(params.req) : 'system');
  const route = params.route || (params.req ? params.req.originalUrl : 'system');
  db.prepare(
    `INSERT INTO security_events (id, event_type, severity, ip, route, details, blocked, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    params.eventType,
    params.severity,
    ip,
    route.slice(0, 200),
    params.details.slice(0, 400),
    params.blocked === false ? 0 : 1,
    new Date().toISOString(),
  );
}
