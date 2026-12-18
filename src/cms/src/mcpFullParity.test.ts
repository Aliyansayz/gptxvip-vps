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
      const rows = stmt.all(...(this.params as never[])) as Record<
        string,
        unknown
      >[];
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
      const rows = stmt.all(...(this.params as never[])) as Record<
        string,
        unknown
      >[];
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

function createMockR2Bucket(): R2Bucket {
  const store = new Map<
    string,
    { bytes: Uint8Array; httpMetadata?: R2HTTPMetadata; httpEtag: string }
  >();
  return {
    async put(
      key: string,
      value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob,
      options?: R2PutOptions
    ) {
      let bytes: Uint8Array;
      if (value instanceof Uint8Array) bytes = new Uint8Array(value);
      else if (value instanceof ArrayBuffer) bytes = new Uint8Array(value);
      else if (ArrayBuffer.isView(value)) {
        bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
      } else if (typeof value === 'string') {
        bytes = new TextEncoder().encode(value);
      } else if (value instanceof Blob) {
        bytes = new Uint8Array(await value.arrayBuffer());
      } else {
        bytes = new Uint8Array();
      }
      const httpEtag = `"${key.length}-${bytes.byteLength}"`;
      store.set(key, {
        bytes,
        httpMetadata: options?.httpMetadata as R2HTTPMetadata | undefined,
        httpEtag,
      });
      return { key, etag: httpEtag } as unknown as R2Object;
    },
    async get(key: string) {
      const entry = store.get(key);
      if (!entry) return null;
      return {
        key,
        httpEtag: entry.httpEtag,
        body: new Blob([entry.bytes]).stream(),
        async arrayBuffer() {
          return entry.bytes.buffer.slice(
            entry.bytes.byteOffset,
            entry.bytes.byteOffset + entry.bytes.byteLength
          );
        },
        writeHttpMetadata(headers: Headers) {
          if (entry.httpMetadata?.contentType) {
            headers.set('content-type', entry.httpMetadata.contentType);
          }
          if (entry.httpMetadata?.cacheControl) {
            headers.set('cache-control', entry.httpMetadata.cacheControl);
          }
        },
      } as unknown as R2ObjectBody;
    },
    async delete(keys: string | string[]) {
      for (const k of Array.isArray(keys) ? keys : [keys]) store.delete(k);
    },
  } as unknown as R2Bucket;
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
    BUCKET: createMockR2Bucket(),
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

async function issueMcpToken(
  app: ReturnType<typeof createCmsApp>,
  env: CmsWorkerEnv,
  cookie: string,
  scopes: string[],
  label = 'Full Parity MCP Key'
): Promise<string> {
  const res = await app.request(
    '/api/admin/mcp-keys',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ label, scopes }),
    },
    env
  );
  assert.equal(res.status, 201);
  const data = (await res.json()) as { secureStringId: string };
  return data.secureStringId;
}

async function callMcpTool<T = Record<string, unknown>>(
  app: ReturnType<typeof createCmsApp>,
  env: CmsWorkerEnv,
  token: string,
  name: string,
  args: Record<string, unknown> = {}
): Promise<T> {
  const res = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Math.floor(Math.random() * 100000),
        method: 'tools/call',
        params: { name, arguments: args },
      }),
    },
    env
  );
  assert.equal(res.status, 200, `MCP tool "${name}" expected HTTP 200`);
  const json = (await res.json()) as {
    error?: { message: string };
    result?: { isError?: boolean; structuredContent?: T; content?: Array<{ text: string }> };
  };
  assert.equal(json.error, undefined, `MCP JSON-RPC error for ${name}: ${json.error?.message}`);
  assert.notEqual(
    json.result?.isError,
    true,
    `MCP tool "${name}" returned isError: ${json.result?.content?.[0]?.text}`
  );
  return json.result!.structuredContent as T;
}

test('MCP transport, CORS, 6MB payload limit, resources/list+read, and prompts/list+get work end-to-end', async () => {
  const app = createCmsApp();
  const env = createTestEnv();
  const cookie = await loginAsAdmin(app, env);
  const token = await issueMcpToken(app, env, cookie, [
    'articles:read',
    'articles:write',
    'plugins:svg:read',
    'plugins:svg:write',
    'widgets:read',
    'widgets:write',
    'catalog:read',
    'catalog:write',
  ]);

  // 1. OPTIONS /mcp returns CORS 204
  const optRes = await app.request('/mcp', { method: 'OPTIONS' }, env);
  assert.equal(optRes.status, 204);
  assert.equal(optRes.headers.get('access-control-allow-origin'), '*');

  // 2. GET /mcp discovery
  const getRes = await app.request('/mcp', { method: 'GET' }, env);
  assert.equal(getRes.status, 200);
  const getJson = (await getRes.json()) as { ok: boolean; toolsCount: number };
  assert.equal(getJson.ok, true);
  assert.ok(getJson.toolsCount >= 40);

  // 3. notifications/initialized without id returns 202
  const notifRes = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    },
    env
  );
  assert.equal(notifRes.status, 202);

  // 4. >600 KB payload on /mcp passes bodySizeLimitMiddleware (6MB limit)
  const bigMarkdown = '## Section\n\n' + 'a'.repeat(620 * 1024);
  const bigBody = JSON.stringify({
    jsonrpc: '2.0',
    id: 10,
    method: 'tools/call',
    params: {
      name: 'create_article',
      arguments: { title: 'Large Payload Article', content_markdown: bigMarkdown },
    },
  });
  const bigRes = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': String(bigBody.length),
        Authorization: `Bearer ${token}`,
      },
      body: bigBody,
    },
    env
  );
  assert.equal(bigRes.status, 200);

  // 5. Seed resources across SVG, Widget, Article, Catalog
  await callMcpTool(app, env, token, 'create_svg_visual_component', {
    component_id: 'mcp-test-svg',
    title: 'MCP Test Diagram',
    svg_template: '<rect width="100" height="50" fill="#d8ff38"/>',
  });
  await callMcpTool(app, env, token, 'create_hybrid_widget', {
    widget_id: 'mcp-test-widget',
    name: 'MCP Test Widget',
    html_markup: '<div>Hello {{label}}</div>',
    default_values: { label: 'World' },
  });
  await callMcpTool(app, env, token, 'create_prompt_category', {
    name: 'Parity Test Category',
    slug: 'parity-test-cat',
    status: 'published',
  });

  // 6. resources/list and resources/read for all 4 schemes
  const resListResp = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ jsonrpc: '2.0', id: 20, method: 'resources/list' }),
    },
    env
  );
  const resList = (await resListResp.json()) as {
    result: { resources: Array<{ uri: string }> };
  };
  const uris = resList.result.resources.map((r) => r.uri);
  assert.ok(uris.some((u) => u.includes('mcp-test-svg')));
  assert.ok(uris.some((u) => u === 'gptxvip://hybrid-widgets/mcp-test-widget.json'));
  assert.ok(uris.some((u) => u === 'gptxvip://articles/large-payload-article'));
  assert.ok(uris.some((u) => u === 'gptxvip://catalog/parity-test-cat'));

  for (const uri of [
    'gptxvip://plugins/interactive-svg-visuals/resources/mcp-test-svg.json',
    'gptxvip://hybrid-widgets/mcp-test-widget.json',
    'gptxvip://articles/large-payload-article',
    'gptxvip://catalog/parity-test-cat',
  ]) {
    const readResp = await app.request(
      '/mcp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 21,
          method: 'resources/read',
          params: { uri },
        }),
      },
      env
    );
    assert.equal(readResp.status, 200);
    const readJson = (await readResp.json()) as {
      result: { contents: Array<{ uri: string; text: string }> };
    };
    assert.equal(readJson.result.contents[0].uri, uri);
    assert.ok(readJson.result.contents[0].text.length > 10);
  }

  // 7. prompts/list and prompts/get
  const prListResp = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ jsonrpc: '2.0', id: 30, method: 'prompts/list' }),
    },
    env
  );
  const prList = (await prListResp.json()) as {
    result: { prompts: Array<{ name: string }> };
  };
  assert.ok(prList.result.prompts.some((p) => p.name === 'write_seo_agent_article'));
  assert.ok(prList.result.prompts.some((p) => p.name === 'curate_prompt_catalog_library'));

  const prGetResp = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 31,
        method: 'prompts/get',
        params: { name: 'curate_prompt_catalog_library', arguments: { category_name: 'Neon' } },
      }),
    },
    env
  );
  assert.equal(prGetResp.status, 200);
  const prGet = (await prGetResp.json()) as {
    result: { messages: Array<{ content: { text: string } }> };
  };
  assert.ok(prGet.result.messages[0].content.text.includes('Neon'));
});

test('MCP full parity: article lifecycle (auto-redirect, image insert, pre-limit filter), prompt catalog CRUD, media collections, SVG/widget updates, and full SEO suite', async () => {
  const app = createCmsApp();
  const env = createTestEnv();
  const cookie = await loginAsAdmin(app, env);
  const token = await issueMcpToken(app, env, cookie, [
    'articles:read',
    'articles:write',
    'articles:schedule',
    'seo:read',
    'seo:write',
    'plugins:svg:read',
    'plugins:svg:write',
    'widgets:read',
    'widgets:write',
    'media:read',
    'media:write',
    'catalog:read',
    'catalog:write',
  ]);
  const catalogReadOnlyToken = await issueMcpToken(
    app,
    env,
    cookie,
    ['catalog:read'],
    'Catalog Read-Only'
  );

  // --- Full Article Lifecycle ---
  const created = await callMcpTool<{
    article: { id: string; slug: string; coverImageUrl: string; ogTitle: string; twitterCard: string; schemaType: string };
  }>(app, env, token, 'create_article', {
    title: 'Published Parity Guide',
    slug: 'published-parity-guide',
    subtitle: 'Full article field parity',
    content_markdown: 'First paragraph about AI agent workflows.\n\n## Architecture\n\nSecond paragraph explaining MCP tools.',
    cover_image_url: 'https://gptx.vip/images/cover.webp',
    cover_image_alt: 'AI Agent cover diagram',
    category: 'Agents',
    tags: ['mcp', 'seo'],
    author_name: 'Systems Team',
    featured: true,
    status: 'published',
    seo_title: 'Published Parity Guide — Complete AI Agent MCP Reference',
    seo_description: 'Deep reference for GPTX.VIP MCP article authoring, SEO, and R2 media.',
    focus_keyword: 'AI agent MCP',
    og_title: 'OG Parity Title',
    og_description: 'OG Parity Desc',
    twitter_card: 'summary',
    schema_type: 'BlogPosting',
  });
  assert.equal(created.article.coverImageUrl, 'https://gptx.vip/images/cover.webp');
  assert.equal(created.article.ogTitle, 'OG Parity Title');
  assert.equal(created.article.twitterCard, 'summary');
  assert.equal(created.article.schemaType, 'BlogPosting');

  // Create 2 more drafts to verify pre-limit status filtering
  await callMcpTool(app, env, token, 'create_article', { title: 'Draft One', status: 'draft' });
  await callMcpTool(app, env, token, 'create_article', { title: 'Draft Two', status: 'draft' });

  const pubList = await callMcpTool<{
    count: number;
    articles: Array<{ slug: string }>;
  }>(app, env, token, 'list_articles', {
    status: 'published',
    category: 'Agents',
    tag: 'mcp',
    limit: 1,
  });
  assert.equal(pubList.count, 1);
  assert.equal(pubList.articles[0].slug, 'published-parity-guide');

  // Insert R2 image into body + update cover image
  const upload = await callMcpTool<{ asset: { id: string; publicUrl: string } }>(
    app,
    env,
    token,
    'upload_media_image',
    {
      filename: 'diagram.svg',
      mime_type: 'image/svg+xml',
      base64_data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#d8ff38"/></svg>').toString('base64'),
      alt_text: 'Uploaded diagram',
    }
  );
  const bodyImg = await callMcpTool<{ article: { contentHtml: string } }>(
    app,
    env,
    token,
    'insert_image_into_article',
    {
      id_or_slug: 'published-parity-guide',
      image_id_or_key: upload.asset.id,
      placement: 'body',
      position: 'after_first_paragraph',
      caption: 'Figure 1: MCP Flow',
    }
  );
  assert.ok(bodyImg.article.contentHtml.includes(upload.asset.publicUrl));
  assert.ok(bodyImg.article.contentHtml.includes('Figure 1: MCP Flow'));

  // Update slug on published article -> auto 301 redirect created
  const slugUpdated = await callMcpTool<{
    autoRedirectCreated: boolean;
    article: { slug: string };
  }>(app, env, token, 'update_article', {
    id_or_slug: created.article.id,
    slug: 'renamed-parity-guide',
  });
  assert.equal(slugUpdated.autoRedirectCreated, true);
  assert.equal(slugUpdated.article.slug, 'renamed-parity-guide');

  const redirectsAfterSlug = await callMcpTool<{
    redirects: Array<{ sourcePath: string; targetUrl: string; statusCode: number }>;
  }>(app, env, token, 'list_seo_redirects');
  assert.ok(
    redirectsAfterSlug.redirects.some(
      (r) =>
        r.sourcePath === '/blog/published-parity-guide' &&
        r.targetUrl === '/blog/renamed-parity-guide' &&
        r.statusCode === 301
    )
  );

  // Update article SEO including OG/Twitter fields
  const seoUp = await callMcpTool<{
    article: { ogTitle: string; twitterCard: string; robots: string };
  }>(app, env, token, 'update_article_seo', {
    id_or_slug: 'renamed-parity-guide',
    og_title: 'Updated OG Title',
    og_description: 'Updated OG Desc',
    og_image_url: upload.asset.publicUrl,
    twitter_card: 'summary_large_image',
    robots: 'index, follow',
    schema_type: 'TechArticle',
  });
  assert.equal(seoUp.article.ogTitle, 'Updated OG Title');
  assert.equal(seoUp.article.twitterCard, 'summary_large_image');

  // Schedule, publish, and delete a draft
  const schedRes = await callMcpTool<{ article: { status: string } }>(
    app,
    env,
    token,
    'schedule_article',
    { id_or_slug: 'draft-one', scheduled_at: '2030-01-01T00:00:00Z' }
  );
  assert.equal(schedRes.article.status, 'scheduled');
  const pubRes = await callMcpTool<{ article: { status: string } }>(
    app,
    env,
    token,
    'publish_article',
    { id_or_slug: 'draft-one' }
  );
  assert.equal(pubRes.article.status, 'published');
  const delArt = await callMcpTool<{ deleted: boolean }>(
    app,
    env,
    token,
    'delete_article',
    { id_or_slug: 'draft-two' }
  );
  assert.equal(delArt.deleted, true);

  // --- Full Prompt Catalog Lifecycle ---
  const seeded = await callMcpTool<{ categoriesCreated: number; promptsCreated: number }>(
    app,
    env,
    token,
    'seed_prompt_catalog_mockup'
  );
  assert.ok(seeded.categoriesCreated >= 4);

  const catCreated = await callMcpTool<{ category: { id: string; slug: string } }>(
    app,
    env,
    token,
    'create_prompt_category',
    {
      name: 'Cyber Editorial',
      slug: 'cyber-editorial',
      status: 'published',
    }
  );
  const catUpdated = await callMcpTool<{
    category: { accentColor: string; robots: string; featured: boolean; seoTitle: string };
  }>(app, env, token, 'update_prompt_category', {
    id_or_slug: catCreated.category.id,
    accent_color: '#22d3ee',
    robots: 'index, follow',
    featured: true,
    seo_title: 'Cyber Editorial AI Prompts',
  });
  assert.equal(catUpdated.category.accentColor, '#22d3ee');
  assert.equal(catUpdated.category.featured, true);

  const promptCreated = await callMcpTool<{ prompt: { id: string; slug: string } }>(
    app,
    env,
    token,
    'create_catalog_prompt',
    {
      category_id: catCreated.category.id,
      slug: 'chrome-neon-studio',
      title: 'Chrome Neon Studio Look',
      prompt_text: 'Studio portrait with chrome reflections.',
      before_image_url: upload.asset.publicUrl,
      model_tags: ['Gemini', 'ChatGPT'],
      seo_keywords: ['chrome neon prompt'],
      status: 'published',
    }
  );
  const promptGot = await callMcpTool<{ prompt: { beforeImageUrl: string } }>(
    app,
    env,
    token,
    'get_catalog_prompt',
    { id_or_slug: promptCreated.prompt.id }
  );
  assert.equal(promptGot.prompt.beforeImageUrl, upload.asset.publicUrl);

  const promptUpdated = await callMcpTool<{
    prompt: { negativePrompt: string; modelTags: string[]; robots: string };
  }>(app, env, token, 'update_catalog_prompt', {
    id_or_slug: promptCreated.prompt.id,
    negative_prompt: 'blurry, watermark',
    model_tags: ['Flux', 'Midjourney'],
    robots: 'index, follow',
  });
  assert.equal(promptUpdated.prompt.negativePrompt, 'blurry, watermark');
  assert.deepEqual(promptUpdated.prompt.modelTags, ['Flux', 'Midjourney']);

  // Read-only catalog key can call get_catalog_seo_audit
  const auditRo = await callMcpTool<{
    audit: { overallScore: number; categoriesAudited: number; promptsAudited: number };
  }>(app, env, catalogReadOnlyToken, 'get_catalog_seo_audit');
  assert.ok(auditRo.audit.categoriesAudited >= 5);

  const delPrompt = await callMcpTool<{ deleted: boolean }>(
    app,
    env,
    token,
    'delete_catalog_prompt',
    { id_or_slug: promptCreated.prompt.id }
  );
  assert.equal(delPrompt.deleted, true);
  const delCat = await callMcpTool<{ deleted: boolean }>(
    app,
    env,
    token,
    'delete_prompt_category',
    { id_or_slug: catCreated.category.id }
  );
  assert.equal(delCat.deleted, true);

  // --- Media Collections & SVG / Widget Update Parity ---
  const mCol = await callMcpTool<{ collection: { id: string } }>(
    app,
    env,
    token,
    'create_media_collection',
    { name: 'MCP Temp Folder' }
  );
  const mColUp = await callMcpTool<{ collection: { name: string; color: string } }>(
    app,
    env,
    token,
    'update_media_collection',
    { id_or_slug: mCol.collection.id, name: 'MCP Renamed Folder', color: '#38bdf8' }
  );
  assert.equal(mColUp.collection.name, 'MCP Renamed Folder');
  const mColDel = await callMcpTool<{ deleted: boolean }>(
    app,
    env,
    token,
    'delete_media_collection',
    { id_or_slug: mCol.collection.id }
  );
  assert.equal(mColDel.deleted, true);

  await callMcpTool(app, env, token, 'create_svg_visual_component', {
    component_id: 'parity-svg',
    title: 'Original SVG Title',
    svg_template: '<rect width="10" height="10" fill="#fff"/>',
  });
  const svgUp = await callMcpTool<{ component: { title: string; caption: string } }>(
    app,
    env,
    token,
    'update_svg_visual_component',
    { component_id: 'parity-svg', title: 'Updated SVG Title', caption: 'New caption' }
  );
  assert.equal(svgUp.component.title, 'Updated SVG Title');
  assert.equal(svgUp.component.caption, 'New caption');

  await callMcpTool(app, env, token, 'create_hybrid_widget', {
    widget_id: 'parity-widget',
    name: 'Original Widget',
    html_markup: '<div>V1</div>',
  });
  const widgetUp = await callMcpTool<{ widget: { name: string; htmlMarkup: string } }>(
    app,
    env,
    token,
    'update_hybrid_widget',
    { widget_id: 'parity-widget', name: 'Updated Widget', html_markup: '<div>V2</div>' }
  );
  assert.equal(widgetUp.widget.name, 'Updated Widget');
  assert.ok(widgetUp.widget.htmlMarkup.includes('V2'));

  // --- Full SEO Suite Parity ---
  const seoSuiteUp = await callMcpTool<{
    settings: {
      articlesTitleTemplate: string;
      catalogTitleTemplate: string;
      sitemapIncludeCatalog: boolean;
      bingSiteVerification: string;
      twitterHandle: string;
      autoRedirectOnSlugChange: boolean;
      indexNowKey: string;
    };
  }>(app, env, token, 'update_seo_suite_settings', {
    articles_title_template: '%title% | %sitename%',
    catalog_title_template: '{{category}} Prompts | GPTX.VIP',
    sitemap_include_catalog: true,
    bing_site_verification: 'bing-verify-123',
    twitter_handle: 'gptxvip',
    auto_redirect_on_slug_change: true,
    generate_indexnow_key: true,
    indexnow_enabled: true,
  });
  assert.equal(seoSuiteUp.settings.articlesTitleTemplate, '%title% | %sitename%');
  assert.equal(seoSuiteUp.settings.catalogTitleTemplate, '{{category}} Prompts | GPTX.VIP');
  assert.equal(seoSuiteUp.settings.bingSiteVerification, 'bing-verify-123');
  assert.equal(seoSuiteUp.settings.twitterHandle, '@gptxvip');
  assert.ok(seoSuiteUp.settings.indexNowKey.length >= 16);

  const auditFull = await callMcpTool<{
    siteHealthScore: number;
    catalogSeoAudit: { categoriesAudited: number; promptsAudited: number };
  }>(app, env, token, 'run_sitewide_seo_audit');
  assert.equal(typeof auditFull.siteHealthScore, 'number');
  assert.ok(auditFull.catalogSeoAudit.categoriesAudited >= 4);

  const idxDry = await callMcpTool<{ ok: boolean; dryRun?: boolean }>(
    app,
    env,
    token,
    'submit_indexnow_urls',
    { urls: ['http://localhost:3000/blog/renamed-parity-guide'], dry_run: true }
  );
  assert.equal(idxDry.ok, true);

  const idxLogs = await callMcpTool<{ logs: unknown[] }>(
    app,
    env,
    token,
    'list_indexnow_logs'
  );
  assert.ok(Array.isArray(idxLogs.logs));

  const linkSugs = await callMcpTool<{ suggestions: unknown[] }>(
    app,
    env,
    token,
    'suggest_internal_links',
    { id_or_slug: 'renamed-parity-guide' }
  );
  assert.ok(Array.isArray(linkSugs.suggestions));
});
