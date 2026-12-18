import { Hono } from 'hono';
import { drizzle } from 'drizzle-orm/d1';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { CmsWorkerEnv, CmsWorkerVariables } from '../env';
import {
  complianceNdaRequests,
  gdprConsentRecords,
  gdprDsarRequests,
} from '../db/schema';
import { parseCookieHeader, serializeCookie } from '../auth/cryptoUtils';
import {
  extractClientIp,
  hashClientIp,
  recordSecurityAuditEvent,
} from '../security/auditLogger';
import {
  createRateLimitMiddleware,
  RATE_LIMIT_TIERS,
} from '../middleware/rateLimiter';

export const CURRENT_PRIVACY_POLICY_VERSION = '2026-12-18';
export const CURRENT_NDA_VERSION = '2026-12-18';
export const GDPR_SUBJECT_COOKIE_NAME = 'gptxvip_gdpr_sid';

const consentUpdateSchema = z.object({
  functional: z.boolean(),
  analytics: z.boolean(),
  policyVersion: z.string().min(4).max(32).optional(),
  source: z
    .enum(['banner', 'data_center', 'api'])
    .optional()
    .default('data_center'),
});

const dsarRequestSchema = z.object({
  requestType: z.enum([
    'access',
    'export',
    'rectification',
    'erasure',
    'restriction',
  ]),
  email: z.string().trim().email('Please provide a valid email address.').max(254),
  fullName: z.string().trim().max(120).optional().default(''),
  details: z.string().trim().max(2000).optional().default(''),
});

const soc2NdaRequestSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  workEmail: z.string().trim().email().max(180),
  organization: z.string().trim().min(2).max(160),
  roleTitle: z.string().trim().max(120).optional().default(''),
  organizationType: z
    .enum(['enterprise', 'education', 'government', 'auditor', 'partner', 'other'])
    .optional()
    .default('enterprise'),
  reportScope: z
    .enum(['soc2_type2', 'soc2_type1', 'soc2_plus_dpa', 'security_packet'])
    .optional()
    .default('soc2_type2'),
  notes: z.string().trim().max(1000).optional().default(''),
  ndaAccepted: z.literal(true),
});

function isHttpsOrigin(requestUrl: string, appOrigin?: string): boolean {
  return (appOrigin ?? requestUrl).startsWith('https://');
}

function buildReferenceCode(prefix: string): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  const year = new Date().getUTCFullYear();
  return `${prefix}-${year}-${hex}`;
}

export function createComplianceRoutes() {
  const routes = new Hono<{
    Bindings: CmsWorkerEnv;
    Variables: CmsWorkerVariables;
  }>();

  // ---- GDPR Art. 7: Granular Cookie & Telemetry Consent ----

  routes.get('/consent', async (c) => {
    c.header('Cache-Control', 'no-store');
    if (!c.env.DB) {
      return c.json({
        ok: true,
        consent: null,
        policyVersion: CURRENT_PRIVACY_POLICY_VERSION,
      });
    }

    const user = c.get('user');
    const cookies = parseCookieHeader(c.req.header('cookie'));
    const subjectId =
      user?.id ||
      c.req.header('x-gdpr-subject-id')?.trim() ||
      cookies[GDPR_SUBJECT_COOKIE_NAME] ||
      '';

    if (!subjectId) {
      return c.json({
        ok: true,
        consent: null,
        policyVersion: CURRENT_PRIVACY_POLICY_VERSION,
      });
    }

    try {
      const rows = await drizzle(c.env.DB)
        .select()
        .from(gdprConsentRecords)
        .where(eq(gdprConsentRecords.subjectId, subjectId))
        .limit(1);

      if (!rows[0]) {
        return c.json({
          ok: true,
          consent: null,
          policyVersion: CURRENT_PRIVACY_POLICY_VERSION,
        });
      }

      return c.json({
        ok: true,
        consent: {
          policyVersion: rows[0].policyVersion,
          necessary: Boolean(rows[0].necessary),
          functional: Boolean(rows[0].functional),
          analytics: Boolean(rows[0].analytics),
          source: rows[0].source,
          createdAt: rows[0].createdAt,
          updatedAt: rows[0].updatedAt,
        },
      });
    } catch {
      return c.json({
        ok: true,
        consent: null,
        policyVersion: CURRENT_PRIVACY_POLICY_VERSION,
      });
    }
  });

  routes.put('/consent', async (c) => {
    if (!c.env.DB) {
      return c.json({ ok: false, error: 'D1 not bound' }, 503);
    }

    const body = await c.req.json().catch(() => null);
    const parsed = consentUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { ok: false, error: 'Invalid consent preferences payload' },
        400
      );
    }

    const user = c.get('user');
    const cookies = parseCookieHeader(c.req.header('cookie'));
    let subjectId =
      user?.id ||
      c.req.header('x-gdpr-subject-id')?.trim() ||
      cookies[GDPR_SUBJECT_COOKIE_NAME] ||
      '';
    const isNewCookie = !subjectId && !user;
    if (!subjectId) {
      subjectId = crypto.randomUUID();
    }

    const db = drizzle(c.env.DB);
    const nowIso = new Date().toISOString();
    const policyVersion =
      parsed.data.policyVersion ?? CURRENT_PRIVACY_POLICY_VERSION;
    const ipHash = await hashClientIp(
      extractClientIp(c.req.raw.headers),
      c.env.SESSION_SECRET
    );

    await db
      .insert(gdprConsentRecords)
      .values({
        id: crypto.randomUUID(),
        subjectId,
        subjectType: user ? 'admin' : 'visitor',
        policyVersion,
        necessary: 1,
        functional: parsed.data.functional ? 1 : 0,
        analytics: parsed.data.analytics ? 1 : 0,
        source: parsed.data.source,
        ipHash,
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .onConflictDoUpdate({
        target: gdprConsentRecords.subjectId,
        set: {
          policyVersion,
          necessary: 1,
          functional: parsed.data.functional ? 1 : 0,
          analytics: parsed.data.analytics ? 1 : 0,
          source: parsed.data.source,
          ipHash,
          updatedAt: nowIso,
        },
      });

    await recordSecurityAuditEvent(c, {
      eventType: 'gdpr.consent_updated',
      severity: 'info',
      statusCode: 200,
      details: {
        policyVersion,
        functional: parsed.data.functional,
        analytics: parsed.data.analytics,
        source: parsed.data.source,
      },
    });

    if (isNewCookie) {
      const secure = isHttpsOrigin(c.req.url, c.env.APP_ORIGIN);
      c.header(
        'Set-Cookie',
        serializeCookie(GDPR_SUBJECT_COOKIE_NAME, subjectId, {
          httpOnly: true,
          secure,
          sameSite: 'Lax',
          path: '/',
          maxAgeSeconds: 60 * 60 * 24 * 365,
        })
      );
    }

    c.header('Cache-Control', 'no-store');
    return c.json({
      ok: true,
      consent: {
        policyVersion,
        necessary: true,
        functional: parsed.data.functional,
        analytics: parsed.data.analytics,
        source: parsed.data.source,
        updatedAt: nowIso,
      },
    });
  });

  // ---- GDPR Art. 15, 16, 17, 18, 20: Self-Service DSAR Submission ----

  routes.post(
    '/dsar-request',
    createRateLimitMiddleware(RATE_LIMIT_TIERS.gdprRequest),
    async (c) => {
      if (!c.env.DB) {
        return c.json({ ok: false, error: 'D1 not bound' }, 503);
      }

      const body = await c.req.json().catch(() => null);
      const parsed = dsarRequestSchema.safeParse(body);
      if (!parsed.success) {
        return c.json(
          {
            ok: false,
            error:
              parsed.error.issues[0]?.message ??
              'Please provide a valid request type and email address.',
          },
          400
        );
      }

      const db = drizzle(c.env.DB);
      const nowIso = new Date().toISOString();
      const id = crypto.randomUUID();
      const referenceCode = buildReferenceCode('GDPR-DSAR');
      const ipHash = await hashClientIp(
        extractClientIp(c.req.raw.headers),
        c.env.SESSION_SECRET
      );

      await db.insert(gdprDsarRequests).values({
        id,
        referenceCode,
        requestType: parsed.data.requestType,
        email: parsed.data.email.toLowerCase(),
        fullName: parsed.data.fullName,
        details: parsed.data.details,
        status: 'pending',
        resolutionNotes: '',
        requesterIpHash: ipHash,
        createdAt: nowIso,
        updatedAt: nowIso,
        completedAt: null,
      });

      await recordSecurityAuditEvent(c, {
        eventType: 'gdpr.dsar_submitted',
        severity: 'info',
        statusCode: 201,
        details: {
          referenceCode,
          requestType: parsed.data.requestType,
        },
      });

      c.header('Cache-Control', 'no-store');
      return c.json(
        {
          ok: true,
          referenceCode,
          requestType: parsed.data.requestType,
          status: 'pending',
          createdAt: nowIso,
          message:
            'Your GDPR EU data rights request has been logged. Our privacy team processes verified requests within 30 days under GDPR Art. 12(3).',
        },
        201
      );
    }
  );

  // ---- SOC 2 Trust Services Criteria: Restricted Report Request Under NDA ----

  routes.post(
    '/soc2-nda-request',
    createRateLimitMiddleware(RATE_LIMIT_TIERS.ndaRequest),
    async (c) => {
      if (!c.env.DB) {
        return c.json({ ok: false, error: 'D1 not bound' }, 503);
      }

      const body = await c.req.json().catch(() => null);
      const parsed = soc2NdaRequestSchema.safeParse(body);
      if (!parsed.success) {
        return c.json(
          {
            ok: false,
            error:
              parsed.error.issues[0]?.message ??
              'Please complete all required fields and accept the NDA terms.',
          },
          400
        );
      }

      const db = drizzle(c.env.DB);
      const nowIso = new Date().toISOString();
      const id = crypto.randomUUID();
      const referenceCode = buildReferenceCode('SOC2-NDA');
      const ipHash = await hashClientIp(
        extractClientIp(c.req.raw.headers),
        c.env.SESSION_SECRET
      );

      await db.insert(complianceNdaRequests).values({
        id,
        referenceCode,
        fullName: parsed.data.fullName,
        workEmail: parsed.data.workEmail.toLowerCase(),
        organization: parsed.data.organization,
        roleTitle: parsed.data.roleTitle,
        organizationType: parsed.data.organizationType,
        reportScope: parsed.data.reportScope,
        notes: parsed.data.notes,
        ndaAccepted: 1,
        ndaVersion: CURRENT_NDA_VERSION,
        status: 'pending',
        requesterIpHash: ipHash,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      await recordSecurityAuditEvent(c, {
        eventType: 'compliance.soc2_nda_requested',
        severity: 'info',
        statusCode: 201,
        details: {
          referenceCode,
          organization: parsed.data.organization,
          organizationType: parsed.data.organizationType,
          reportScope: parsed.data.reportScope,
        },
      });

      c.header('Cache-Control', 'no-store');
      return c.json(
        {
          ok: true,
          referenceCode,
          status: 'pending',
          ndaVersion: CURRENT_NDA_VERSION,
          createdAt: nowIso,
          message:
            'Your SOC 2 NDA access request has been logged. Our security team will counter-sign and deliver the restricted report packet under NDA.',
        },
        201
      );
    }
  );

  return routes;
}
