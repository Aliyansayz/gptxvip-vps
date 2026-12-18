import { Hono } from 'hono';
import type { CmsWorkerEnv, CmsWorkerVariables } from '../env';
import { recordSecurityAuditEvent } from '../security/auditLogger';

/**
 * Sanitizes a `/media/*` object key and rejects path-traversal attempts.
 */
export function sanitizeMediaObjectKey(rawPath: string): string | null {
  const withoutPrefix = String(rawPath || '').replace(/^\/media\/+/, '');
  if (!withoutPrefix) return null;

  let decoded = withoutPrefix;
  try {
    decoded = decodeURIComponent(withoutPrefix);
  } catch {
    return null;
  }

  if (
    decoded.includes('..') ||
    decoded.includes('\\') ||
    decoded.includes('\0') ||
    /[\x00-\x1f\x7f]/.test(decoded) ||
    decoded.startsWith('/')
  ) {
    return null;
  }

  const cleaned = decoded.replace(/\/{2,}/g, '/').replace(/^\/+|\/+$/g, '');
  if (!cleaned || !/^[a-zA-Z0-9._/-]+$/.test(cleaned)) {
    return null;
  }

  return cleaned;
}

/**
 * Serves R2 objects on the same origin (`/media/*`) with immutable caching
 * and path-traversal hardening.
 */
export function createMediaRoutes() {
  const media = new Hono<{
    Bindings: CmsWorkerEnv;
    Variables: CmsWorkerVariables;
  }>();

  media.get('/*', async (c) => {
    const key = sanitizeMediaObjectKey(c.req.path);
    if (!key) {
      await recordSecurityAuditEvent(c, {
        eventType: 'security.media_path_rejected',
        severity: 'warn',
        statusCode: 400,
        details: { rawPath: c.req.path.slice(0, 120) },
      });
      return c.json({ ok: false, error: 'Invalid media key' }, 400);
    }

    if (c.env.BUCKET) {
      const obj = await c.env.BUCKET.get(key);
      if (obj) {
        const headers = new Headers();
        obj.writeHttpMetadata(headers);
        headers.set('etag', obj.httpEtag);
        headers.set('cache-control', 'public, max-age=31536000, immutable');
        headers.set('x-content-type-options', 'nosniff');
        return new Response(obj.body, { headers });
      }
    }

    if (c.env.ASSETS) {
      const url = new URL(c.req.url);
      url.pathname = `/${key}`;
      return c.env.ASSETS.fetch(new Request(url.toString(), c.req.raw));
    }

    return c.json({ ok: false, error: 'Media object not found' }, 404);
  });

  return media;
}
