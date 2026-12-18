import type { MiddlewareHandler } from 'hono';
import type { CmsWorkerEnv, CmsWorkerVariables } from '../env';
import { recordSecurityAuditEvent } from '../security/auditLogger';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const DEFAULT_API_MAX_BODY_BYTES = 512 * 1024; // 512 KB
export const ADMIN_API_MAX_BODY_BYTES = 6 * 1024 * 1024; // 6 MB for media uploads & rich articles

/**
 * Generates a unique correlation ID (`X-Request-Id`) for every request
 * to support SOC 2 CC7.2 incident correlation and Cloudflare Workers Traces.
 */
export const requestCorrelationMiddleware: MiddlewareHandler<{
  Bindings: CmsWorkerEnv;
  Variables: CmsWorkerVariables;
}> = async (c, next) => {
  const incoming = c.req.header('x-request-id')?.trim();
  const requestId =
    incoming && /^[A-Za-z0-9._-]{8,64}$/.test(incoming)
      ? incoming
      : crypto.randomUUID();
  c.set('requestId', requestId);
  await next();
  c.header('X-Request-Id', requestId);
};

/**
 * Applies defense-in-depth HTTP security headers to all Worker responses.
 */
export const securityHeadersMiddleware: MiddlewareHandler<{
  Bindings: CmsWorkerEnv;
  Variables: CmsWorkerVariables;
}> = async (c, next) => {
  await next();

  const isHttps =
    c.req.url.startsWith('https://') ||
    (c.env?.APP_ORIGIN ?? '').startsWith('https://');

  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'
  );
  c.header('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  c.header('Cross-Origin-Resource-Policy', 'same-origin');

  if (isHttps) {
    c.header(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains; preload'
    );
  }

  if (
    c.req.path.startsWith('/api/') ||
    c.req.path.startsWith('/auth/') ||
    c.req.path.startsWith('/mcp')
  ) {
    c.header(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
    );
  }
};

function normalizeOrigin(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    return new URL(raw).origin.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * CSRF protection via Origin / Referer / Sec-Fetch-Site verification on all
 * state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`), while allowing
 * Bearer / API-key authenticated `/mcp` and `/api/mcp` agent calls.
 */
export const csrfOriginGuardMiddleware: MiddlewareHandler<{
  Bindings: CmsWorkerEnv;
  Variables: CmsWorkerVariables;
}> = async (c, next) => {
  if (!MUTATING_METHODS.has(c.req.method.toUpperCase())) {
    await next();
    return;
  }

  const isMcpEndpoint =
    c.req.path === '/mcp' ||
    c.req.path.startsWith('/mcp/') ||
    c.req.path === '/api/mcp' ||
    c.req.path.startsWith('/api/mcp/');
  const hasBearerOrMcpKey = Boolean(
    c.req.header('authorization')?.trim() ||
      c.req.header('x-gptxvip-mcp-key')?.trim()
  );
  if (isMcpEndpoint && hasBearerOrMcpKey) {
    await next();
    return;
  }

  const allowedOrigins = new Set<string>();
  const reqOrigin = normalizeOrigin(c.req.url);
  if (reqOrigin) allowedOrigins.add(reqOrigin);
  const envOrigin = normalizeOrigin(c.env?.APP_ORIGIN);
  if (envOrigin) allowedOrigins.add(envOrigin);

  const secFetchSite = c.req.header('sec-fetch-site')?.trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    await recordSecurityAuditEvent(c, {
      eventType: 'security.csrf_blocked',
      severity: 'high',
      statusCode: 403,
      details: { reason: 'sec_fetch_site_cross_site' },
    });
    return c.json(
      { ok: false, error: 'Cross-site mutating request blocked (CSRF guard).' },
      403
    );
  }

  const originHeader = c.req.header('origin');
  if (originHeader) {
    const parsedOrigin = normalizeOrigin(originHeader);
    if (!parsedOrigin || !allowedOrigins.has(parsedOrigin)) {
      await recordSecurityAuditEvent(c, {
        eventType: 'security.csrf_blocked',
        severity: 'high',
        statusCode: 403,
        details: {
          reason: 'origin_mismatch',
          origin: originHeader.slice(0, 120),
        },
      });
      return c.json(
        { ok: false, error: 'Origin mismatch on mutating request (CSRF guard).' },
        403
      );
    }
  } else {
    const refererHeader = c.req.header('referer');
    if (refererHeader) {
      const parsedReferer = normalizeOrigin(refererHeader);
      if (!parsedReferer || !allowedOrigins.has(parsedReferer)) {
        await recordSecurityAuditEvent(c, {
          eventType: 'security.csrf_blocked',
          severity: 'high',
          statusCode: 403,
          details: { reason: 'referer_mismatch' },
        });
        return c.json(
          { ok: false, error: 'Referer mismatch on mutating request (CSRF guard).' },
          403
        );
      }
    }
  }

  await next();
};

/**
 * Rejects oversized API payloads early via `Content-Length` checks.
 */
export const bodySizeLimitMiddleware: MiddlewareHandler<{
  Bindings: CmsWorkerEnv;
  Variables: CmsWorkerVariables;
}> = async (c, next) => {
  if (!MUTATING_METHODS.has(c.req.method.toUpperCase())) {
    await next();
    return;
  }

  const isLargePayloadRoute =
    c.req.path.startsWith('/api/admin/') ||
    c.req.path === '/mcp' ||
    c.req.path.startsWith('/mcp/') ||
    c.req.path === '/api/mcp' ||
    c.req.path.startsWith('/api/mcp/');
  const maxBytes = isLargePayloadRoute
    ? ADMIN_API_MAX_BODY_BYTES
    : DEFAULT_API_MAX_BODY_BYTES;

  const contentLengthRaw = c.req.header('content-length');
  if (contentLengthRaw) {
    const contentLength = Number(contentLengthRaw);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      await recordSecurityAuditEvent(c, {
        eventType: 'security.payload_too_large',
        severity: 'warn',
        statusCode: 413,
        details: { contentLength, maxBytes },
      });
      return c.json(
        {
          ok: false,
          error: `Request payload exceeds maximum allowed size (${Math.round(maxBytes / 1024)} KB).`,
        },
        413
      );
    }
  }

  await next();
};
