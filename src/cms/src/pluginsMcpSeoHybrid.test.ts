import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createCmsApp } from './index';
import type { CmsWorkerEnv } from './env';
import { resetInMemoryRateLimiter } from './middleware/rateLimiter';
import { evaluateSafeSvgExpression } from '../../shared/cmsPluginContracts';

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

test('MCP JSON-RPC 2.0 enforces key scopes and executes CMS / SVG / Widget / SEO tools', async () => {
  const app = createCmsApp();
  const env = createTestEnv();
  const cookie = await loginAsAdmin(app, env);

  // Unauthenticated MCP call rejected
  const unauthMcp = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    },
    env
  );
  assert.equal(unauthMcp.status, 401);

  // Issue a scoped MCP key without seo:write
  const createKeyRes = await app.request(
    '/api/admin/mcp-keys',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        label: 'Editorial Automation Agent',
        scopes: [
          'articles:read',
          'articles:write',
          'plugins:svg:read',
          'plugins:svg:write',
          'widgets:read',
          'widgets:write',
          'seo:read',
        ],
      }),
    },
    env
  );
  assert.equal(createKeyRes.status, 201);
  const keyPayload = (await createKeyRes.json()) as {
    secureStringId: string;
    key: { id: string; label: string };
  };
  const mcpToken = keyPayload.secureStringId;
  assert.ok(mcpToken.startsWith('gptx_mcp_'));

  const mcpHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${mcpToken}`,
  };

  // initialize
  const initRes = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }),
    },
    env
  );
  assert.equal(initRes.status, 200);
  const initJson = (await initRes.json()) as {
    result: { serverInfo: { name: string } };
  };
  assert.equal(initJson.result.serverInfo.name, 'gptxvip-cms-mcp');

  // Create interactive SVG component via MCP (verifies XSS stripping)
  const createSvgRes = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'create_svg_visual_component',
          arguments: {
            component_id: 'mcp-signal-wave',
            title: 'MCP Signal Wave',
            view_box: '0 0 600 260',
            svg_template:
              '<script>alert(1)</script><circle cx="100" cy="100" r="{{expr:10 + amp}}" onclick="evil()" fill="#d8ff38"/>',
            controls: [
              {
                id: 'amp',
                label: 'Amplitude',
                type: 'slider',
                min: 1,
                max: 50,
                step: 1,
                defaultValue: 20,
              },
            ],
          },
        },
      }),
    },
    env
  );
  assert.equal(createSvgRes.status, 200);
  const svgToolPayload = (await createSvgRes.json()) as {
    result: { isError?: boolean; content: Array<{ text: string }> };
  };
  assert.ok(!svgToolPayload.result.isError);
  assert.ok(!svgToolPayload.result.content[0].text.includes('<script>'));
  assert.ok(!svgToolPayload.result.content[0].text.includes('onclick='));

  // Create Hybrid Widget via MCP
  const createWidgetRes = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'create_hybrid_widget',
          arguments: {
            widget_id: 'mcp-kpi-note',
            name: 'MCP KPI Note',
            category: 'panel',
            html_markup:
              '<div class="p-4"><strong>{{title}}</strong><script>alert(9)</script></div>',
            default_values: { title: 'Latency 12ms' },
          },
        },
      }),
    },
    env
  );
  assert.equal(createWidgetRes.status, 200);

  // Create published article embedding both SVG & Hybrid Widget via MCP
  const createArticleRes = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'create_article',
          arguments: {
            title: 'Edge Inference Signals',
            slug: 'edge-inference-signals',
            status: 'published',
            content_html:
              '<h2>Signals</h2><p>Inline embeds work cleanly.</p><p>{{svg:mcp-signal-wave}}</p><p>{{widget:mcp-kpi-note}}</p>',
          },
        },
      }),
    },
    env
  );
  assert.equal(createArticleRes.status, 200);

  // Public blog article endpoint hydrates embedded svgComponents & hybridWidgets & jsonLd
  const pubArticleRes = await app.request(
    '/api/blog/edge-inference-signals',
    {},
    env
  );
  assert.equal(pubArticleRes.status, 200);
  const pubArticle = (await pubArticleRes.json()) as {
    svgComponents: Record<string, unknown>;
    hybridWidgets: Record<string, unknown>;
    jsonLd: Record<string, unknown>;
  };
  assert.ok(pubArticle.svgComponents['mcp-signal-wave']);
  assert.ok(pubArticle.hybridWidgets['mcp-kpi-note']);
  const graph = pubArticle.jsonLd['@graph'] as Array<Record<string, unknown>> | undefined;
  const articleSchemaType =
    pubArticle.jsonLd['@type'] ??
    graph?.find((node) =>
      ['TechArticle', 'BlogPosting', 'Article'].includes(String(node['@type']))
    )?.['@type'];
  assert.equal(articleSchemaType, 'TechArticle');

  // Scope enforcement: seo:write missing -> upsert_seo_redirect should return JSON-RPC isError / denial
  const deniedRes = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'upsert_seo_redirect',
          arguments: { source_path: '/old-test', target_url: '/blog' },
        },
      }),
    },
    env
  );
  assert.equal(deniedRes.status, 403);
  const deniedJson = (await deniedRes.json()) as {
    error?: { code: number; message: string };
    result?: { isError?: boolean };
  };
  assert.ok(deniedJson.error || deniedJson.result?.isError);
});

test('Plugin settings CRUD/reset, SEO robots/sitemap/redirects/404/IndexNow, Educational widgets, and safe SVG expr', async () => {
  const app = createCmsApp();
  const env = createTestEnv();
  const cookie = await loginAsAdmin(app, env);

  // Safe SVG arithmetic expression evaluator works cleanly and blocks injection
  assert.equal(evaluateSafeSvgExpression('10 + amp * 2', { amp: 15 }), 40);
  assert.equal(evaluateSafeSvgExpression('alert(1)', { amp: 15 }), 0);

  // Plugin settings list, update, and reset
  const pluginsRes = await app.request(
    '/api/admin/plugins/settings',
    { headers: { Cookie: cookie } },
    env
  );
  assert.equal(pluginsRes.status, 200);
  const pluginsData = (await pluginsRes.json()) as {
    plugins: Array<{ pluginName: string }>;
  };
  assert.ok(pluginsData.plugins.length >= 4);

  const savePluginRes = await app.request(
    '/api/admin/plugins/interactive-svg-visuals/settings',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        enabled: true,
        settings: { defaultTheme: 'emerald' },
      }),
    },
    env
  );
  assert.equal(savePluginRes.status, 200);

  const resetPluginRes = await app.request(
    '/api/admin/plugins/interactive-svg-visuals/settings',
    { method: 'DELETE', headers: { Cookie: cookie } },
    env
  );
  assert.equal(resetPluginRes.status, 200);

  // Educational equation widget builder
  const eduRes = await app.request(
    '/api/admin/hybrid-widgets/educational',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        kind: 'equation',
        widgetId: 'sharpe-ratio-card',
        name: 'Sharpe Ratio Formula',
        title: 'Annualized Sharpe Ratio',
        latex: 'S = \\frac{\\mathbb{E}[R_p - R_f]}{\\sigma_p}\\sqrt{252}',
      }),
    },
    env
  );
  assert.equal(eduRes.status, 201);
  const eduJson = (await eduRes.json()) as {
    widget: { htmlMarkup: string; category: string };
  };
  assert.equal(eduJson.widget.category, 'equation');
  assert.ok(eduJson.widget.htmlMarkup.includes('data-latex'));

  // SEO Suite settings, robots.txt, sitemap.xml, 301 redirect, and IndexNow dry-run
  const robotsSave = await app.request(
    '/api/admin/seo/robots',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        robotsTxt: 'User-agent: *\nAllow: /\nDisallow: /admin\n',
      }),
    },
    env
  );
  assert.equal(robotsSave.status, 200);

  const pubRobots = await app.request('/robots.txt', {}, env);
  assert.equal(pubRobots.status, 200);
  const robotsText = await pubRobots.text();
  assert.ok(robotsText.includes('Disallow: /admin'));

  const redirCreate = await app.request(
    '/api/admin/seo/redirects',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        sourcePath: '/legacy-notes',
        targetUrl: '/blog',
        statusCode: 301,
      }),
    },
    env
  );
  assert.equal(redirCreate.status, 201);

  const redirHit = await app.request('/legacy-notes', {}, env);
  assert.equal(redirHit.status, 301);
  assert.ok(redirHit.headers.get('location')?.endsWith('/blog'));

  const pubSitemap = await app.request('/sitemap.xml', {}, env);
  assert.equal(pubSitemap.status, 200);
  const sitemapXml = await pubSitemap.text();
  assert.ok(sitemapXml.includes('<urlset'));

  await app.request(
    '/api/admin/seo/indexnow/generate-key',
    { method: 'POST', headers: { Cookie: cookie } },
    env
  );
  const indexNowRes = await app.request(
    '/api/admin/seo/indexnow/submit',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        urls: ['http://localhost:3000/blog'],
        dryRun: true,
      }),
    },
    env
  );
  assert.equal(indexNowRes.status, 200);
  const indexNowData = (await indexNowRes.json()) as {
    ok: boolean;
    log: { triggerSource: string };
  };
  assert.equal(indexNowData.ok, true);
});
