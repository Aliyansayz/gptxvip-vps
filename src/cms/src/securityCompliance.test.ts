import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createCmsApp } from './index';
import type { CmsWorkerEnv } from './env';
import { resetInMemoryRateLimiter } from './middleware/rateLimiter';

const __dirname = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(__dirname, '../migrations');
const migrationSql = readdirSync(migrationsDir)
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => readFileSync(join(migrationsDir, f), 'utf8'))
  .join('\n');

function createMockD1(): D1Database {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(migrationSql);

  class MockPreparedStatement {
    private params: unknown[] = [];
    constructor(private readonly sql: string) {}

    bind(...values: unknown[]) {
      const next = new MockPreparedStatement(this.sql);
      next.params = values.map((v) => (v === undefined ? null : v));
      return next;
    }

    async all<T = Record<string, unknown>>() {
      const stmt = sqlite.prepare(this.sql);
      const rows = stmt.all(...(this.params as never[])) as Record<string, unknown>[];
      return {
        results: rows.map((r) => ({ ...r })) as T[],
        success: true,
        meta: {},
      };
    }

    async raw<T = unknown[]>() {
      const stmt = sqlite.prepare(this.sql) as unknown as {
        setReturnArrays?: (enabled: boolean) => void;
        all: (...args: never[]) => unknown[];
      };
      if (typeof stmt.setReturnArrays === 'function') {
        stmt.setReturnArrays(true);
        return stmt.all(...(this.params as never[])) as T[];
      }
      const rows = stmt.all(...(this.params as never[])) as Record<string, unknown>[];
      return rows.map((r) => Object.values(r)) as T[];
    }

    async first<T = Record<string, unknown>>(colName?: string) {
      const stmt = sqlite.prepare(this.sql);
      const row = stmt.get(...(this.params as never[])) as
        | Record<string, unknown>
        | undefined;
      if (!row) return null;
      const copy = { ...row };
      if (colName) return (copy[colName] ?? null) as T;
      return copy as T;
    }

    async run() {
      const stmt = sqlite.prepare(this.sql);
      const info = stmt.run(...(this.params as never[]));
      return {
        results: [],
        success: true,
        meta: { changes: Number(info.changes ?? 0) },
      };
    }
  }

  return {
    prepare(sql: string) {
      return new MockPreparedStatement(sql);
    },
    async batch(stmts: MockPreparedStatement[]) {
      return Promise.all(stmts.map((s) => s.all()));
    },
    async exec(sql: string) {
      sqlite.exec(sql);
      return { count: 1, duration: 0 };
    },
  } as unknown as D1Database;
}

function createTestEnv(): CmsWorkerEnv {
  resetInMemoryRateLimiter();
  return {
    ENVIRONMENT: 'test',
    APP_ORIGIN: 'http://localhost:3000',
    ADMIN_LOGIN_EMAIL: 'owner@gptx.vip',
    ADMIN_ACCESS_KEY: 'super-secret-passkey-2026',
    SESSION_SECRET: 'test-session-secret-0123456789abcdef',
    DB: createMockD1(),
  };
}

async function loginAsAdmin(
  app: ReturnType<typeof createCmsApp>,
  env: CmsWorkerEnv
): Promise<string> {
  const loginRes = await app.request(
    '/api/auth/admin-login',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'owner@gptx.vip',
        accessKey: 'super-secret-passkey-2026',
      }),
    },
    env
  );
  assert.equal(loginRes.status, 200);
  const setCookie = loginRes.headers.get('set-cookie');
  assert.ok(setCookie);
  return setCookie.split(';')[0];
}

test('SOC 2 security headers, CSRF origin guard, 413 body limit, and media traversal defense', async () => {
  const app = createCmsApp();
  const env = createTestEnv();
  const cookie = await loginAsAdmin(app, env);

  // Security headers present on responses
  const healthRes = await app.request('/api/health', {}, env);
  assert.equal(healthRes.status, 200);
  assert.ok(healthRes.headers.get('content-security-policy'));
  assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(healthRes.headers.get('x-frame-options'), 'DENY');
  assert.ok(healthRes.headers.get('referrer-policy'));
  assert.ok(healthRes.headers.get('permissions-policy'));
  assert.ok(healthRes.headers.get('x-request-id'));

  // CSRF guard blocks cross-origin state-changing request
  const csrfBlocked = await app.request(
    '/api/admin/blog',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        Origin: 'https://evil-attacker.example',
        'Sec-Fetch-Site': 'cross-site',
      },
      body: JSON.stringify({ title: 'X', contentHtml: '<p>x</p>' }),
    },
    env
  );
  assert.equal(csrfBlocked.status, 403);

  // Payload size limit returns 413 on oversized Content-Length
  const tooLarge = await app.request(
    '/api/leads',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': String(25 * 1024 * 1024),
      },
      body: JSON.stringify({}),
    },
    env
  );
  assert.equal(tooLarge.status, 413);

  // Path traversal attempt on media route is rejected cleanly
  const traversal = await app.request('/api/media/..%2F..%2Fetc%2Fpasswd', {}, env);
  assert.ok(traversal.status === 400 || traversal.status === 404);
});

test('Brute-force login rate limiter triggers 429 and records pseudonymized IP in security events', async () => {
  const app = createCmsApp();
  const env = createTestEnv();

  let hit429 = false;
  for (let i = 0; i < 16; i += 1) {
    const res = await app.request(
      '/api/auth/admin-login',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '198.51.100.44',
        },
        body: JSON.stringify({
          email: 'owner@gptx.vip',
          accessKey: `wrong-attempt-${i}`,
        }),
      },
      env
    );
    if (res.status === 429) {
      hit429 = true;
      break;
    }
  }
  assert.equal(hit429, true);

  // Reset rate limiter for a fresh admin session check
  resetInMemoryRateLimiter();
  const cookie = await loginAsAdmin(app, env);
  const eventsRes = await app.request(
    '/api/admin/security-events',
    { headers: { Cookie: cookie } },
    env
  );
  assert.equal(eventsRes.status, 200);
  const eventsData = (await eventsRes.json()) as {
    events: Array<{ actorIpHash: string | null; eventType: string }>;
  };
  assert.ok(eventsData.events.length > 0);
  for (const ev of eventsData.events) {
    assert.ok(!String(ev.actorIpHash || '').includes('198.51.100.44'));
  }
});

test('GDPR EU consent, DSAR intake, Art. 15/20 export, Art. 17 erasure, SOC 2 NDA queue, and session revocation', async () => {
  const app = createCmsApp();
  const env = createTestEnv();
  const subjectEmail = 'claire.dubois@euro-partner.eu';

  // 1. GDPR Art. 7 consent recording & cookie retrieval
  const consentRes = await app.request(
    '/api/compliance/consent',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        functional: true,
        analytics: false,
        policyVersion: '2026-12-18',
        source: 'banner',
      }),
    },
    env
  );
  assert.equal(consentRes.status, 200);
  const consentCookie = consentRes.headers.get('set-cookie')?.split(';')[0];
  assert.ok(consentCookie);

  const consentGet = await app.request(
    '/api/compliance/consent',
    { headers: { Cookie: consentCookie } },
    env
  );
  assert.equal(consentGet.status, 200);
  const consentJson = (await consentGet.json()) as {
    consent: { functional: boolean; analytics: boolean };
  };
  assert.equal(consentJson.consent.functional, true);
  assert.equal(consentJson.consent.analytics, false);

  // 2. Submit a lead and a SOC 2 NDA request for Claire
  const leadRes = await app.request(
    '/api/leads',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Claire Dubois',
        email: subjectEmail,
        industry: 'Euro Partner SAS — Enterprise Security',
        subject: 'Enterprise Architecture Inquiry',
        message: 'Looking to review multi-agent compliance controls in EU.',
      }),
    },
    env
  );
  assert.equal(leadRes.status, 201);

  const ndaRes = await app.request(
    '/api/compliance/soc2-nda-request',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Claire Dubois',
        workEmail: subjectEmail,
        organization: 'Euro Partner SAS',
        roleTitle: 'CISO',
        reportScope: 'soc2_type2',
        ndaAccepted: true,
      }),
    },
    env
  );
  assert.equal(ndaRes.status, 201);
  const ndaJson = (await ndaRes.json()) as { referenceCode: string };
  assert.ok(ndaJson.referenceCode.startsWith('SOC2-NDA-'));

  // 3. Submit GDPR DSAR request
  const dsarRes = await app.request(
    '/api/compliance/dsar-request',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestType: 'export',
        email: subjectEmail,
        fullName: 'Claire Dubois',
        details: 'Requesting portable JSON export under Art. 20 GDPR.',
      }),
    },
    env
  );
  assert.equal(dsarRes.status, 201);
  const dsarJson = (await dsarRes.json()) as { referenceCode: string };
  assert.ok(dsarJson.referenceCode.startsWith('GDPR-DSAR-'));

  // 4. Admin checks compliance summary, exports subject JSON (Art. 15/20), then erases subject (Art. 17)
  const cookie = await loginAsAdmin(app, env);

  const sumRes = await app.request(
    '/api/admin/compliance/summary',
    { headers: { Cookie: cookie } },
    env
  );
  assert.equal(sumRes.status, 200);
  const sumJson = (await sumRes.json()) as {
    summary: { pendingNdaRequests: number; pendingDsarRequests: number };
  };
  assert.equal(sumJson.summary.pendingNdaRequests, 1);
  assert.equal(sumJson.summary.pendingDsarRequests, 1);

  const exportRes = await app.request(
    `/api/admin/compliance/lead-export?email=${encodeURIComponent(subjectEmail)}`,
    { headers: { Cookie: cookie } },
    env
  );
  assert.equal(exportRes.status, 200);
  const exportJson = (await exportRes.json()) as {
    contactLeads: unknown[];
    soc2NdaRequests: unknown[];
  };
  assert.equal(exportJson.contactLeads.length, 1);
  assert.equal(exportJson.soc2NdaRequests.length, 1);

  const eraseRes = await app.request(
    '/api/admin/compliance/lead-erase',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        email: subjectEmail,
        confirmPhrase: 'ERASE SUBJECT DATA',
      }),
    },
    env
  );
  assert.equal(eraseRes.status, 200);
  const eraseJson = (await eraseRes.json()) as {
    erased: boolean;
    erasedLeadsCount: number;
    erasedNdaCount: number;
    receiptHash: string;
  };
  assert.equal(eraseJson.erased, true);
  assert.equal(eraseJson.erasedLeadsCount, 1);
  assert.equal(eraseJson.erasedNdaCount, 1);
  assert.ok(eraseJson.receiptHash.length >= 16);

  // After Art. 17 erasure, subject export must return 0 records
  const afterEraseExport = await app.request(
    `/api/admin/compliance/lead-export?email=${encodeURIComponent(subjectEmail)}`,
    { headers: { Cookie: cookie } },
    env
  );
  const afterEraseJson = (await afterEraseExport.json()) as {
    contactLeads: unknown[];
    soc2NdaRequests: unknown[];
  };
  assert.equal(afterEraseJson.contactLeads.length, 0);
  assert.equal(afterEraseJson.soc2NdaRequests.length, 0);

  // 5. Admin session revocation works cleanly
  const otherCookie = await loginAsAdmin(app, env);
  const revokeRes = await app.request(
    '/api/admin/sessions/revoke-all',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ includeCurrent: false }),
    },
    env
  );
  assert.equal(revokeRes.status, 200);

  const revokedCheck = await app.request(
    '/api/admin/overview',
    { headers: { Cookie: otherCookie } },
    env
  );
  assert.equal(revokedCheck.status, 401);
});
