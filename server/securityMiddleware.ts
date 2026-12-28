import type { NextFunction, Request, Response } from 'express';
import { getRequestIp, recordSecurityEvent } from './audit.ts';

export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');

  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
  }

  next();
}

export function enforceSameOriginOnMutations(req: Request, res: Response, next: NextFunction): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
    next();
    return;
  }

  const originHeader = req.headers.origin;
  const refererHeader = req.headers.referer;
  const expectedHost = (
    (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host'].split(',')[0].trim()) ||
    req.headers.host ||
    ''
  ).toLowerCase();

  let appUrlHost = '';
  if (process.env.APP_URL) {
    try {
      appUrlHost = new URL(process.env.APP_URL).host.toLowerCase();
    } catch {
      appUrlHost = '';
    }
  }

  const checkSourceHost = (rawUrl: string): boolean => {
    try {
      const parsed = new URL(rawUrl);
      const sourceHost = parsed.host.toLowerCase();
      return sourceHost === expectedHost || (Boolean(appUrlHost) && sourceHost === appUrlHost);
    } catch {
      return false;
    }
  };

  if (originHeader) {
    if (!checkSourceHost(originHeader)) {
      recordSecurityEvent({
        eventType: 'csrf_origin_mismatch',
        severity: 'high',
        req,
        details: `Origem bloqueada em mutação: ${originHeader} (esperado: ${expectedHost}).`,
      });
      res.status(403).json({ error: 'Requisição bloqueada pela política de origem (CSRF).' });
      return;
    }
  } else if (refererHeader && !checkSourceHost(refererHeader)) {
    recordSecurityEvent({
      eventType: 'csrf_referer_mismatch',
      severity: 'high',
      req,
      details: `Referer bloqueado em mutação.`,
    });
    res.status(403).json({ error: 'Requisição bloqueada pela política de referência (CSRF).' });
    return;
  }

  next();
}

interface RateBucket {
  timestamps: number[];
}

export function createRateLimiter(options: { name: string; windowMs: number; max: number }) {
  const store = new Map<string, RateBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = getRequestIp(req);
    const key = `${options.name}:${ip}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;

    let bucket = store.get(key);
    if (!bucket) {
      bucket = { timestamps: [] };
      store.set(key, bucket);
    }
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

    if (bucket.timestamps.length >= options.max) {
      const oldest = bucket.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      recordSecurityEvent({
        eventType: `rate_limit_${options.name}`,
        severity: 'medium',
        req,
        details: `Limite de requisições excedido (${options.max}/${Math.round(options.windowMs / 1000)}s) para bucket ${options.name}.`,
      });
      res.status(429).json({
        error: `Muitas requisições seguidas. Aguarde ${retryAfterSec} segundos e tente novamente.`,
      });
      return;
    }

    bucket.timestamps.push(now);
    next();
  };
}
