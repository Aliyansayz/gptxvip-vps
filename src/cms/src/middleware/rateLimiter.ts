import type { MiddlewareHandler } from 'hono';
import { lt, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import type { CmsWorkerEnv, CmsWorkerVariables } from '../env';
import { rateLimitBuckets } from '../db/schema';
import {
  extractClientIp,
  hashClientIp,
  recordSecurityAuditEvent,
} from '../security/auditLogger';

export interface RateLimitPolicy {
  tier: string;
  maxRequests: number;
  windowSeconds: number;
  keyBy?: 'ip' | 'user_or_ip';
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetEpochSeconds: number;
  retryAfterSeconds: number;
}

const memoryBuckets = new Map<string, { count: number; expiresAt: number }>();

export function resetInMemoryRateLimiter(): void {
  memoryBuckets.clear();
}

function evaluateInMemoryBucket(
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number,
  nowMs: number
): RateLimitResult {
  const windowMs = windowSeconds * 1000;
  const windowStart = Math.floor(nowMs / windowMs) * windowMs;
  const expiresAt = windowStart + windowMs;

  if (memoryBuckets.size > 5000) {
    for (const [k, v] of memoryBuckets.entries()) {
      if (v.expiresAt <= nowMs) memoryBuckets.delete(k);
    }
  }

  const existing = memoryBuckets.get(bucketKey);
  const nextCount =
    existing && existing.expiresAt === expiresAt ? existing.count + 1 : 1;
  memoryBuckets.set(bucketKey, { count: nextCount, expiresAt });

  const allowed = nextCount <= maxRequests;
  const remaining = Math.max(0, maxRequests - nextCount);
  const resetEpochSeconds = Math.ceil(expiresAt / 1000);
  const retryAfterSeconds = Math.max(1, Math.ceil((expiresAt - nowMs) / 1000));

  return {
    allowed,
    limit: maxRequests,
    remaining,
    resetEpochSeconds,
    retryAfterSeconds,
  };
}

export async function checkDistributedRateLimit(
  d1: D1Database | undefined,
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number,
  nowMs = Date.now()
): Promise<RateLimitResult> {
  if (!d1) {
    return evaluateInMemoryBucket(bucketKey, maxRequests, windowSeconds, nowMs);
  }

  const windowMs = windowSeconds * 1000;
  const windowStart = Math.floor(nowMs / windowMs) * windowMs;
  const expiresAt = windowStart + windowMs;
  const windowedKey = `${bucketKey}:${windowStart}`;

  try {
    const db = drizzle(d1);

    await db
      .insert(rateLimitBuckets)
      .values({
        bucketKey: windowedKey,
        count: 1,
        windowStart,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: rateLimitBuckets.bucketKey,
        set: {
          count: sql`${rateLimitBuckets.count} + 1`,
          expiresAt,
        },
      });

    const rows = await db
      .select({ count: rateLimitBuckets.count })
      .from(rateLimitBuckets)
      .where(sql`${rateLimitBuckets.bucketKey} = ${windowedKey}`)
      .limit(1);

    const currentCount = Number(rows[0]?.count ?? 1);

    if ((nowMs & 63) === 0) {
      await db
        .delete(rateLimitBuckets)
        .where(lt(rateLimitBuckets.expiresAt, nowMs))
        .catch(() => undefined);
    }

    const allowed = currentCount <= maxRequests;
    const remaining = Math.max(0, maxRequests - currentCount);
    const resetEpochSeconds = Math.ceil(expiresAt / 1000);
    const retryAfterSeconds = Math.max(1, Math.ceil((expiresAt - nowMs) / 1000));

    return {
      allowed,
      limit: maxRequests,
      remaining,
      resetEpochSeconds,
      retryAfterSeconds,
    };
  } catch {
    return evaluateInMemoryBucket(bucketKey, maxRequests, windowSeconds, nowMs);
  }
}

export function createRateLimitMiddleware(
  policy: RateLimitPolicy
): MiddlewareHandler<{
  Bindings: CmsWorkerEnv;
  Variables: CmsWorkerVariables;
}> {
  return async (c, next) => {
    const user = c.get('user');
    const rawIp = extractClientIp(c.req.raw.headers);
    const ipHash = await hashClientIp(rawIp, c.env?.SESSION_SECRET);

    const subjectKey =
      policy.keyBy === 'user_or_ip' && user?.id
        ? `u:${user.id}`
        : `ip:${ipHash}`;
    const bucketKey = `rl:${policy.tier}:${subjectKey}`;

    const result = await checkDistributedRateLimit(
      c.env?.DB,
      bucketKey,
      policy.maxRequests,
      policy.windowSeconds
    );

    c.header('X-RateLimit-Limit', String(result.limit));
    c.header('X-RateLimit-Remaining', String(result.remaining));
    c.header('X-RateLimit-Reset', String(result.resetEpochSeconds));

    if (!result.allowed) {
      c.header('Retry-After', String(result.retryAfterSeconds));
      await recordSecurityAuditEvent(c, {
        eventType: 'security.rate_limit_exceeded',
        severity: 'warn',
        statusCode: 429,
        details: {
          tier: policy.tier,
          limit: result.limit,
          windowSeconds: policy.windowSeconds,
        },
      });
      return c.json(
        {
          ok: false,
          error: 'Too many requests. Please wait before trying again.',
          retryAfterSeconds: result.retryAfterSeconds,
        },
        429
      );
    }

    await next();
  };
}

export const RATE_LIMIT_TIERS = {
  adminLogin: {
    tier: 'auth_admin_login',
    maxRequests: 5,
    windowSeconds: 15 * 60,
    keyBy: 'ip',
  },
  leadSubmit: {
    tier: 'public_lead_submit',
    maxRequests: 10,
    windowSeconds: 15 * 60,
    keyBy: 'ip',
  },
  ndaRequest: {
    tier: 'compliance_nda',
    maxRequests: 5,
    windowSeconds: 60 * 60,
    keyBy: 'ip',
  },
  gdprRequest: {
    tier: 'compliance_gdpr',
    maxRequests: 5,
    windowSeconds: 60 * 60,
    keyBy: 'ip',
  },
  gdprExport: {
    tier: 'gdpr_export',
    maxRequests: 5,
    windowSeconds: 60 * 60,
    keyBy: 'user_or_ip',
  },
  gdprDelete: {
    tier: 'gdpr_delete',
    maxRequests: 3,
    windowSeconds: 60 * 60,
    keyBy: 'user_or_ip',
  },
  mcpApi: {
    tier: 'mcp_api',
    maxRequests: 60,
    windowSeconds: 60,
    keyBy: 'ip',
  },
  apiGlobal: {
    tier: 'api_global',
    maxRequests: 180,
    windowSeconds: 60,
    keyBy: 'user_or_ip',
  },
} as const satisfies Record<string, RateLimitPolicy>;
