import { drizzle } from 'drizzle-orm/d1';
import type { Context } from 'hono';
import type { CmsWorkerEnv, CmsWorkerVariables } from '../env';
import { securityAuditLogs } from '../db/schema';
import { sha256Base64Url } from '../auth/cryptoUtils';

export type SecurityEventSeverity = 'info' | 'warn' | 'high' | 'critical';

/**
 * Extracts the best-effort client IP from Cloudflare / proxy headers.
 */
export function extractClientIp(
  headers: Pick<Headers, 'get'> | { get(name: string): string | null | undefined }
): string {
  const cfIp = headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded) return forwarded;
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

/**
 * Pseudonymizes client IP addresses using SHA-256 with a server-side salt
 * (GDPR Art. 25 / Art. 32 data minimization & pseudonymization).
 * Raw IP addresses are never persisted in D1 tables.
 */
export async function hashClientIp(
  ip: string,
  salt?: string | null
): Promise<string> {
  const effectiveSalt = (salt ?? '').trim() || 'gptxvip-ip-hash-v1';
  const digest = await sha256Base64Url(`${effectiveSalt}::${ip}`);
  return digest.slice(0, 24);
}

export interface SecurityAuditInput {
  eventType: string;
  severity?: SecurityEventSeverity;
  actorUserId?: string | null;
  actorRole?: string | null;
  statusCode?: number | null;
  details?: Record<string, unknown>;
}

/**
 * Writes a structured SOC 2 CC7.2 security audit event to D1 `security_audit_logs`
 * (best-effort, never crashes the request if D1 is unbound or not migrated yet)
 * and emits a structured JSON log line for Cloudflare Workers Observability.
 */
export async function recordSecurityAuditEvent(
  c: Context<{ Bindings: CmsWorkerEnv; Variables: CmsWorkerVariables }>,
  input: SecurityAuditInput
): Promise<void> {
  const nowIso = new Date().toISOString();
  const user = c.get('user');
  const requestId = c.get('requestId') ?? crypto.randomUUID();
  const rawIp = extractClientIp(c.req.raw.headers);
  const ipHash = await hashClientIp(rawIp, c.env?.SESSION_SECRET);
  const severity = input.severity ?? 'info';
  const actorUserId =
    input.actorUserId !== undefined ? input.actorUserId : (user?.id ?? null);
  const actorRole =
    input.actorRole !== undefined ? input.actorRole : (user?.role ?? 'guest');
  const path = c.req.path;
  const method = c.req.method;

  if (severity === 'high' || severity === 'critical' || severity === 'warn') {
    console.warn(
      JSON.stringify({
        type: 'security_audit',
        eventType: input.eventType,
        severity,
        requestId,
        actorRole,
        actorIpHash: ipHash,
        method,
        path,
        statusCode: input.statusCode ?? null,
        timestamp: nowIso,
      })
    );
  }

  if (!c.env?.DB) return;

  try {
    const db = drizzle(c.env.DB);
    await db.insert(securityAuditLogs).values({
      id: crypto.randomUUID(),
      eventType: input.eventType,
      severity,
      actorUserId,
      actorRole,
      actorIpHash: ipHash,
      requestId,
      path,
      method,
      statusCode: input.statusCode ?? null,
      detailsJson: JSON.stringify(input.details ?? {}),
      createdAt: nowIso,
    });
  } catch {
    // Table may not exist before migration 0002 is applied
  }
}
