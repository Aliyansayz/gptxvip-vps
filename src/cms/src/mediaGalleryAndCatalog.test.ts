import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createCmsApp } from './index';
import type { CmsWorkerEnv } from './env';
import { resetInMemoryRateLimiter } from './middleware/rateLimiter';
import {
  checkAndRemoveWatermarkFromBytes,
  encodeRgbaToPng,
} from './services/watermarkService';
import {
  getGeminiWatermarkConfig,
  getGeminiWatermarkPosition,
  loadEmbeddedGeminiAlphaMaps,
} from '../../utils/cms-watermark';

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

interface StoredR2Entry {
  bytes: Uint8Array;
  httpMetadata?: R2HTTPMetadata;
  httpEtag: string;
}

function createMockR2Bucket() {
  const store = new Map<string, StoredR2Entry>();

  const bucket = {
    async put(
      key: string,
      value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob,
      options?: R2PutOptions
    ) {
      let bytes: Uint8Array;
      if (value instanceof Uint8Array) {
        bytes = new Uint8Array(value);
      } else if (value instanceof ArrayBuffer) {
        bytes = new Uint8Array(value);
      } else if (ArrayBuffer.isView(value)) {
        bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
      } else if (typeof value === 'string') {
        bytes = new TextEncoder().encode(value);
      } else if (value instanceof Blob) {
        bytes = new Uint8Array(await value.arrayBuffer());
      } else {
        bytes = new Uint8Array();
      }
      const entry: StoredR2Entry = {
        bytes,
        httpMetadata: options?.httpMetadata as R2HTTPMetadata | undefined,
        httpEtag: `"${key.length}-${bytes.byteLength}"`,
      };
      store.set(key, entry);
      return { key, etag: entry.httpEtag } as unknown as R2Object;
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
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) store.delete(k);
    },
  } as unknown as R2Bucket;

  return { bucket, store };
}

function createTestEnv(): {
  env: CmsWorkerEnv;
  r2Store: Map<string, StoredR2Entry>;
} {
  resetInMemoryRateLimiter();
  const { bucket, store } = createMockR2Bucket();
  return {
    env: {
      ENVIRONMENT: 'test',
      APP_ORIGIN: 'http://localhost:3000',
      ADMIN_LOGIN_EMAIL: 'owner@gptx.vip',
      ADMIN_ACCESS_KEY: 'super-secret-passkey-2026',
      SESSION_SECRET: 'test-session-secret-0123456789abcdef',
      DB: createMockD1(),
      BUCKET: bucket,
    },
    r2Store: store,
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

test('Cloudflare R2 Media Gallery & Collections store WebP assets, serve /media/* cleanly, and delete from R2 + D1', async () => {
  const app = createCmsApp();
  const { env, r2Store } = createTestEnv();
  const cookie = await loginAsAdmin(app, env);

  // Create collection
  const colRes = await app.request(
    '/api/admin/media-collections',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'Prompt Catalog Previews',
        color: '#d8ff38',
      }),
    },
    env
  );
  assert.equal(colRes.status, 201);
  const colData = (await colRes.json()) as {
    collection: { id: string; slug: string };
  };
  assert.equal(colData.collection.slug, 'prompt-catalog-previews');

  // Upload SVG/WebP asset via multipart FormData into R2
  const form = new FormData();
  const sampleSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#d8ff38"/></svg>';
  form.append(
    'file',
    new File([sampleSvg], 'cinema-preview.svg', { type: 'image/svg+xml' })
  );
  form.append('altText', 'Cinematic neon sample preview');
  form.append('collectionId', colData.collection.id);

  const uploadRes = await app.request(
    '/api/admin/media-gallery',
    {
      method: 'POST',
      headers: { Cookie: cookie },
      body: form,
    },
    env
  );
  assert.equal(uploadRes.status, 201);
  const uploaded = (await uploadRes.json()) as {
    asset: { id: string; objectKey: string; publicUrl: string; collectionId: string };
  };
  assert.ok(uploaded.asset.publicUrl.startsWith('/media/gallery/'));
  assert.equal(uploaded.asset.collectionId, colData.collection.id);
  assert.ok(r2Store.has(uploaded.asset.objectKey));

  // Public /media/* endpoint serves the R2 object with immutable caching & nosniff
  const mediaFetch = await app.request(uploaded.asset.publicUrl, {}, env);
  assert.equal(mediaFetch.status, 200);
  assert.equal(mediaFetch.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(mediaFetch.headers.get('cache-control')?.includes('immutable'));

  // Delete removes from BOTH R2 bucket and D1
  const delRes = await app.request(
    `/api/admin/media-gallery/${uploaded.asset.id}`,
    { method: 'DELETE', headers: { Cookie: cookie } },
    env
  );
  assert.equal(delRes.status, 200);
  assert.equal(r2Store.has(uploaded.asset.objectKey), false);
});

test('Prompt Catalog (/catalog), starter mockup seeding, MCP tools, and SEO sitemap integration work end-to-end', async () => {
  const app = createCmsApp();
  const { env } = createTestEnv();
  const cookie = await loginAsAdmin(app, env);

  // Public /api/catalog auto-seeds starter PromptPlum-style mockup libraries when empty
  const pubCatalogRes = await app.request('/api/catalog', {}, env);
  assert.equal(pubCatalogRes.status, 200);
  const pubCatalog = (await pubCatalogRes.json()) as {
    categories: Array<{ id: string; slug: string; name: string }>;
    prompts: Array<{ id: string; slug: string; copyCount: number }>;
    jsonLd: { '@type': string };
  };
  assert.ok(pubCatalog.categories.length >= 4);
  assert.ok(pubCatalog.prompts.length >= 8);
  assert.equal(pubCatalog.jsonLd['@type'], 'CollectionPage');

  // Public copy counter increment
  const firstPrompt = pubCatalog.prompts[0];
  const copyRes = await app.request(
    `/api/catalog/prompts/${firstPrompt.slug}/copy`,
    { method: 'POST' },
    env
  );
  assert.equal(copyRes.status, 200);
  const copyData = (await copyRes.json()) as { copyCount: number };
  assert.equal(copyData.copyCount, firstPrompt.copyCount + 1);

  // Issue scoped MCP key with media + catalog permissions ONLY
  const keyRes = await app.request(
    '/api/admin/mcp-keys',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        label: 'Catalog & R2 Media Agent',
        scopes: ['media:read', 'media:write', 'catalog:read', 'catalog:write'],
      }),
    },
    env
  );
  assert.equal(keyRes.status, 201);
  const { secureStringId: mcpToken } = (await keyRes.json()) as {
    secureStringId: string;
  };
  const mcpHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${mcpToken}`,
  };

  // Upload image via MCP base64 into R2
  const tinyWebpB64 = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><circle cx="4" cy="4" r="3" fill="#2dd4bf"/></svg>'
  ).toString('base64');
  const mcpUploadRes = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'upload_media_image',
          arguments: {
            filename: 'mcp-prompt-preview.svg',
            mime_type: 'image/svg+xml',
            base64_data: tinyWebpB64,
            alt_text: 'MCP uploaded prompt sample',
          },
        },
      }),
    },
    env
  );
  assert.equal(mcpUploadRes.status, 200);
  const mcpUploadJson = (await mcpUploadRes.json()) as {
    result: { structuredContent: { asset: { publicUrl: string } } };
  };
  const assetUrl = mcpUploadJson.result.structuredContent.asset.publicUrl;
  assert.ok(assetUrl.startsWith('/media/gallery/'));

  // Create published & noindex catalog categories + prompt via MCP
  const mcpCatRes = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'create_prompt_category',
          arguments: {
            name: 'Vintage Polaroid & Instant Film',
            slug: 'vintage-polaroid',
            status: 'published',
            cover_image_url: assetUrl,
            seo_title: 'Vintage Polaroid AI Prompts',
            seo_description: 'Instant film borders and soft nostalgic flash edits.',
          },
        },
      }),
    },
    env
  );
  assert.equal(mcpCatRes.status, 200);

  const mcpNoindexCat = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'create_prompt_category',
          arguments: {
            name: 'Hidden Noindex Category',
            slug: 'hidden-noindex-lib',
            status: 'published',
            robots: 'noindex, nofollow',
          },
        },
      }),
    },
    env
  );
  assert.equal(mcpNoindexCat.status, 200);

  const mcpPromptRes = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'create_catalog_prompt',
          arguments: {
            category_id: 'vintage-polaroid',
            slug: 'sx70-direct-flash',
            title: 'SX-70 Direct On-Camera Flash Portrait',
            prompt_text: 'Keep exact facial likeness; 1980s Polaroid SX-70 candid direct flash look.',
            preview_image_url: assetUrl,
            status: 'published',
          },
        },
      }),
    },
    env
  );
  assert.equal(mcpPromptRes.status, 200);

  // Update prompt SEO via MCP update_catalog_seo
  const mcpSeoRes = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'update_catalog_seo',
          arguments: {
            target_type: 'prompt',
            id_or_slug: 'sx70-direct-flash',
            seo_title: 'Polaroid SX-70 Flash Portrait Prompt — GPTX.VIP',
            seo_keywords: ['polaroid ai prompt', 'sx70 flash edit'],
          },
        },
      }),
    },
    env
  );
  assert.equal(mcpSeoRes.status, 200);

  // Sitemap includes /catalog + published categories/prompts, excludes /finhub, /agents, and noindex categories
  const sitemapRes = await app.request('/sitemap.xml', {}, env);
  assert.equal(sitemapRes.status, 200);
  const sitemapXml = await sitemapRes.text();
  assert.ok(sitemapXml.includes('http://localhost:3000/catalog</loc>'));
  assert.ok(sitemapXml.includes('http://localhost:3000/catalog/vintage-polaroid</loc>'));
  assert.ok(sitemapXml.includes('http://localhost:3000/catalog/vintage-polaroid/sx70-direct-flash</loc>'));
  assert.ok(!sitemapXml.includes('/hidden-noindex-lib'));
  assert.ok(!sitemapXml.includes('/finhub'));
  assert.ok(!sitemapXml.includes('/agents'));
});

test('Edge SEO rendering: canonical URLs, model hubs, redirects, 404s, and blog article HTML', async () => {
  const app = createCmsApp();
  const { env } = createTestEnv();
  const cookie = await loginAsAdmin(app, env);

  const shellHtml = `<!doctype html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <title>GPTX.VIP — Curated AI Photo Editing &amp; Visual Prompt Catalog</title>
  <meta name="description" content="Old homepage description" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="https://gptx.vip/" />
  <meta property="og:title" content="Old OG Title" />
  <meta property="og:url" content="https://gptx.vip/" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/assets/main.js"></script>
</body>
</html>`;
  env.ASSETS = {
    fetch: async () =>
      new Response(shellHtml, {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      }),
  } as unknown as Fetcher;

  // Seed starter catalog
  const seedRes = await app.request('/api/catalog', {}, env);
  assert.equal(seedRes.status, 200);
  const catalog = (await seedRes.json()) as {
    categories: Array<{ slug: string; name: string }>;
    prompts: Array<{
      slug: string;
      title: string;
      categorySlug: string;
      modelTags: string[];
    }>;
  };
  const seedPrompt = catalog.prompts.find((p) => p.categorySlug);
  assert.ok(seedPrompt);

  // Model hub APIs
  const hubsRes = await app.request('/api/catalog/models', {}, env);
  assert.equal(hubsRes.status, 200);
  const hubs = (await hubsRes.json()) as {
    models: Array<{ slug: string; promptCount: number }>;
  };
  assert.ok(hubs.models.some((m) => m.slug === 'gemini' && m.promptCount > 0));
  assert.ok(hubs.models.some((m) => m.slug === 'chatgpt'));

  const geminiRes = await app.request('/api/catalog/models/gemini', {}, env);
  assert.equal(geminiRes.status, 200);
  const geminiHub = (await geminiRes.json()) as {
    prompts: Array<{ slug: string }>;
    seo: { canonicalUrl: string; title: string; robots: string };
    jsonLd: { '@type': string };
  };
  assert.ok(geminiHub.prompts.length > 0);
  assert.equal(
    geminiHub.seo.canonicalUrl,
    'http://localhost:3000/catalog/model/gemini'
  );
  assert.equal(geminiHub.jsonLd['@type'], 'CollectionPage');

  const missingModelApi = await app.request(
    '/api/catalog/models/not-a-real-model',
    {},
    env
  );
  assert.equal(missingModelApi.status, 404);

  // Catalog index edge HTML: injected title, canonical, robots, JSON-LD, crawlable links
  const indexRes = await app.request('/catalog', {}, env);
  assert.equal(indexRes.status, 200);
  assert.ok(indexRes.headers.get('content-type')?.includes('text/html'));
  const indexHtml = await indexRes.text();
  assert.ok(
    indexHtml.includes(
      '<title>AI Photo Editing Prompts — ChatGPT, Gemini &amp; Nano Banana | GPTX.VIP</title>'
    )
  );
  assert.ok(
    indexHtml.includes(
      '<link rel="canonical" href="http://localhost:3000/catalog" />'
    )
  );
  assert.ok(indexHtml.includes('content="Old homepage description"') === false);
  assert.ok(indexHtml.includes('href="https://gptx.vip/"') === false);
  assert.ok(
    indexHtml.includes('name="robots" content="index, follow, max-image-preview:large"')
  );
  assert.ok(indexHtml.includes('id="gptx-route-jsonld"'));
  assert.ok(indexHtml.includes('BreadcrumbList'));
  assert.ok(indexHtml.includes('href="/catalog/model/gemini"'));
  assert.ok(indexHtml.includes('id="root"><main>'));

  // Model hub page edge HTML
  const modelPageRes = await app.request('/catalog/model/gemini', {}, env);
  assert.equal(modelPageRes.status, 200);
  const modelPageHtml = await modelPageRes.text();
  assert.ok(
    modelPageHtml.includes(
      '<link rel="canonical" href="http://localhost:3000/catalog/model/gemini" />'
    )
  );
  assert.ok(modelPageHtml.includes('Gemini Photo Editing Prompts'));
  assert.ok(modelPageHtml.includes('href="/catalog/model/chatgpt"'));

  // Canonical redirects
  const pluralModelRes = await app.request('/catalog/models/gemini', {}, env);
  assert.equal(pluralModelRes.status, 301);
  assert.ok(
    pluralModelRes.headers.get('location')?.endsWith('/catalog/model/gemini')
  );

  const slashRes = await app.request('/catalog/', {}, env);
  assert.equal(slashRes.status, 301);
  assert.ok(slashRes.headers.get('location')?.endsWith('/catalog'));

  const aliasRes = await app.request(
    `/prompts/${seedPrompt.slug}`,
    {},
    env
  );
  assert.equal(aliasRes.status, 301);
  assert.ok(
    aliasRes.headers
      .get('location')
      ?.endsWith(`/catalog/${seedPrompt.categorySlug}/${seedPrompt.slug}`)
  );

  const wrongCategoryRes = await app.request(
    `/catalog/not-the-right-library/${seedPrompt.slug}`,
    {},
    env
  );
  assert.equal(wrongCategoryRes.status, 301);
  assert.ok(
    wrongCategoryRes.headers
      .get('location')
      ?.endsWith(`/catalog/${seedPrompt.categorySlug}/${seedPrompt.slug}`)
  );

  // Prompt page edge HTML
  const canonicalPromptPath = `/catalog/${seedPrompt.categorySlug}/${seedPrompt.slug}`;
  const promptPageRes = await app.request(canonicalPromptPath, {}, env);
  assert.equal(promptPageRes.status, 200);
  const promptPageHtml = await promptPageRes.text();
  assert.ok(
    promptPageHtml.includes(
      `<link rel="canonical" href="http://localhost:3000${canonicalPromptPath}" />`
    )
  );
  assert.ok(promptPageHtml.includes('CreativeWork'));
  assert.ok(promptPageHtml.includes('BreadcrumbList'));

  // Discovery hubs
  for (const path of ['/catalog/new', '/catalog/trending']) {
    const res = await app.request(path, {}, env);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(
      html.includes(`<link rel="canonical" href="http://localhost:3000${path}" />`)
    );
  }

  // Real 404 status + noindex for unknown catalog paths
  const notFoundRes = await app.request(
    '/catalog/definitely-missing-library',
    {},
    env
  );
  assert.equal(notFoundRes.status, 404);
  assert.equal(notFoundRes.headers.get('x-robots-tag'), 'noindex, nofollow');
  const notFoundHtml = await notFoundRes.text();
  assert.ok(notFoundHtml.includes('Page not found'));
  assert.ok(notFoundHtml.includes('name="robots" content="noindex, nofollow"'));

  // Sitemap includes new model and discovery hubs
  const sitemapRes = await app.request('/sitemap.xml', {}, env);
  const sitemapXml = await sitemapRes.text();
  assert.ok(
    sitemapXml.includes('http://localhost:3000/catalog/model/gemini</loc>')
  );
  assert.ok(sitemapXml.includes('http://localhost:3000/catalog/new</loc>'));
  assert.ok(
    sitemapXml.includes('http://localhost:3000/catalog/trending</loc>')
  );

  // Blog article creation + edge rendering
  const createArticleRes = await app.request(
    '/api/admin/blog',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        title: 'AI Photo Editing Prompt Guide',
        slug: 'ai-photo-editing-prompt-guide',
        subtitle: 'How to get studio-grade edits from reference photos',
        excerpt: 'A practical guide to identity-locked AI photo editing prompts.',
        status: 'published',
        category: 'Guides',
        tags: ['chatgpt', 'photo-editing'],
        seoTags: ['chatgpt photo editing prompts'],
        coverImageUrl: '/images/og-preview.png',
        canonicalUrl:
          'http://localhost:3000/blog/ai-photo-editing-prompt-guide',
        contentHtml:
          '<h2>Why prompts matter</h2><p>Attach a clear reference photo and describe the light.</p><p>{{svg:demo-wave}}</p>',
      }),
    },
    env
  );
  assert.equal(createArticleRes.status, 201);

  const blogIndexRes = await app.request('/blog', {}, env);
  assert.equal(blogIndexRes.status, 200);
  const blogIndexHtml = await blogIndexRes.text();
  assert.ok(
    blogIndexHtml.includes(
      '<link rel="canonical" href="http://localhost:3000/blog" />'
    )
  );
  assert.ok(
    blogIndexHtml.includes(
      'href="/blog/ai-photo-editing-prompt-guide"'
    )
  );
  assert.ok(blogIndexHtml.includes('AI Photo Editing &amp; Prompt Engineering Blog'));

  const blogArticleRes = await app.request(
    '/blog/ai-photo-editing-prompt-guide',
    {},
    env
  );
  assert.equal(blogArticleRes.status, 200);
  const blogArticleHtml = await blogArticleRes.text();
  assert.ok(
    blogArticleHtml.includes(
      '<link rel="canonical" href="http://localhost:3000/blog/ai-photo-editing-prompt-guide" />'
    )
  );
  assert.ok(blogArticleHtml.includes('<h1>AI Photo Editing Prompt Guide</h1>'));
  assert.ok(blogArticleHtml.includes('id="gptx-route-jsonld"'));
  assert.ok(blogArticleHtml.includes('TechArticle'));
  assert.ok(blogArticleHtml.includes('Why prompts matter'));
  assert.ok(!blogArticleHtml.includes('{{svg:demo-wave}}'));
  assert.ok(blogArticleHtml.includes('og:type" content="article"'));

  const blogSlashRes = await app.request('/blog/', {}, env);
  assert.equal(blogSlashRes.status, 301);
  assert.ok(blogSlashRes.headers.get('location')?.endsWith('/blog'));

  const missingArticleRes = await app.request(
    '/blog/does-not-exist-anywhere',
    {},
    env
  );
  assert.equal(missingArticleRes.status, 404);
  assert.equal(missingArticleRes.headers.get('x-robots-tag'), 'noindex, nofollow');
  const missingArticleHtml = await missingArticleRes.text();
  assert.ok(missingArticleHtml.includes('Article not found'));
});

function buildSyntheticTexturedRgba(
  width: number,
  height: number
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const wave = Math.sin(x * 0.25) * Math.cos(y * 0.23) * 40;
      const checker = ((x >> 3) ^ (y >> 3)) & 1 ? 28 : -28;
      data[i] = Math.max(
        10,
        Math.min(240, Math.round(90 + (x / width) * 60 + wave + checker))
      );
      data[i + 1] = Math.max(
        10,
        Math.min(240, Math.round(100 + (y / height) * 55 - wave * 0.5 + checker))
      );
      data[i + 2] = Math.max(
        10,
        Math.min(240, Math.round(115 + ((x + y) / (width + height)) * 45 + wave * 0.3))
      );
      data[i + 3] = 255;
    }
  }
  return data;
}

function overlayGeminiWatermarkOnRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): void {
  const maps = loadEmbeddedGeminiAlphaMaps();
  const cfg = getGeminiWatermarkConfig(width, height);
  const pos = getGeminiWatermarkPosition(width, height, cfg);
  const alphaMap = cfg.size === 'large' ? maps.large : maps.small;
  for (let ay = 0; ay < pos.height; ay++) {
    for (let ax = 0; ax < pos.width; ax++) {
      const a = alphaMap.data[ay * pos.width + ax];
      if (a <= 0) continue;
      const idx = ((pos.y + ay) * width + (pos.x + ax)) * 4;
      for (let c = 0; c < 3; c++) {
        rgba[idx + c] = Math.round(rgba[idx + c] * (1 - a) + 255 * a);
      }
    }
  }
}

test('Built-in AI Watermark Auto-Remover: clean passthrough, auto-clean on upload, dry-run scan, and MCP batch clean', async () => {
  const app = createCmsApp();
  const { env, r2Store } = createTestEnv();
  const cookie = await loginAsAdmin(app, env);

  // 1. Clean PNG passes untouched
  const cleanRgba = buildSyntheticTexturedRgba(800, 600);
  const cleanPngBytes = encodeRgbaToPng(new Uint8Array(cleanRgba), 800, 600);
  const cleanDirect = await checkAndRemoveWatermarkFromBytes(cleanPngBytes, {
    filename: 'clean-sample.png',
  });
  assert.equal(cleanDirect.report.checked, true);
  assert.equal(cleanDirect.report.watermarkDetected, false);
  assert.equal(cleanDirect.report.replaced, false);

  const cleanForm = new FormData();
  cleanForm.append(
    'file',
    new File([cleanPngBytes], 'clean-sample.png', { type: 'image/png' })
  );
  const cleanUploadRes = await app.request(
    '/api/admin/media-gallery',
    { method: 'POST', headers: { Cookie: cookie }, body: cleanForm },
    env
  );
  assert.equal(cleanUploadRes.status, 201);
  const cleanUploaded = (await cleanUploadRes.json()) as {
    asset: { id: string; objectKey: string };
    watermarkReport?: { watermarkDetected: boolean; replaced: boolean };
  };
  assert.equal(cleanUploaded.watermarkReport?.watermarkDetected, false);
  assert.equal(cleanUploaded.watermarkReport?.replaced, false);

  // 2. Synthetic Gemini-watermarked PNG is detected and auto-replaced on upload
  const wmRgba = buildSyntheticTexturedRgba(800, 600);
  overlayGeminiWatermarkOnRgba(wmRgba, 800, 600);
  const wmPngBytes = encodeRgbaToPng(new Uint8Array(wmRgba), 800, 600);

  const wmForm = new FormData();
  wmForm.append(
    'file',
    new File([wmPngBytes], 'watermarked-sample.png', { type: 'image/png' })
  );
  const wmUploadRes = await app.request(
    '/api/admin/media-gallery',
    { method: 'POST', headers: { Cookie: cookie }, body: wmForm },
    env
  );
  assert.equal(wmUploadRes.status, 201);
  const wmUploaded = (await wmUploadRes.json()) as {
    asset: { id: string; objectKey: string };
    watermarkReport?: { watermarkDetected: boolean; replaced: boolean };
  };
  assert.equal(wmUploaded.watermarkReport?.watermarkDetected, true);
  assert.equal(wmUploaded.watermarkReport?.replaced, true);
  const cleanedStored = r2Store.get(wmUploaded.asset.objectKey)?.bytes;
  assert.ok(cleanedStored);

  // Re-checking cleaned asset via single-asset endpoint reports clean
  const recheckRes = await app.request(
    `/api/admin/media-gallery/${wmUploaded.asset.id}/watermark-clean`,
    { method: 'POST', headers: { Cookie: cookie } },
    env
  );
  assert.equal(recheckRes.status, 200);
  const recheckJson = (await recheckRes.json()) as {
    report: { watermarkDetected: boolean; replaced: boolean };
  };
  assert.equal(recheckJson.report.watermarkDetected, false);
  assert.equal(recheckJson.report.replaced, false);

  // 3. Upload with skipWatermarkCheck=true, dry-run scan detects without replacing, MCP cleans in-place
  const skipForm = new FormData();
  skipForm.append(
    'file',
    new File([wmPngBytes], 'skipped-wm.png', { type: 'image/png' })
  );
  skipForm.append('skipWatermarkCheck', 'true');
  const skipUploadRes = await app.request(
    '/api/admin/media-gallery',
    { method: 'POST', headers: { Cookie: cookie }, body: skipForm },
    env
  );
  assert.equal(skipUploadRes.status, 201);
  const skipUploaded = (await skipUploadRes.json()) as {
    asset: { id: string; objectKey: string };
  };

  const dryScanRes = await app.request(
    '/api/admin/media-gallery/watermark-scan',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ dryRun: true }),
    },
    env
  );
  assert.equal(dryScanRes.status, 200);
  const dryScanJson = (await dryScanRes.json()) as {
    scannedCount: number;
    watermarkedCount: number;
    replacedCount: number;
  };
  assert.equal(dryScanJson.watermarkedCount, 1);
  assert.equal(dryScanJson.replacedCount, 0);

  // Issue scoped MCP key with media:write and invoke scan_and_clean_media_watermarks
  const keyRes = await app.request(
    '/api/admin/mcp-keys',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        label: 'Watermark Cleaner Agent',
        scopes: ['media:read', 'media:write'],
      }),
    },
    env
  );
  assert.equal(keyRes.status, 201);
  const { secureStringId: mcpToken } = (await keyRes.json()) as {
    secureStringId: string;
  };

  const mcpCleanRes = await app.request(
    '/mcp',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${mcpToken}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'scan_and_clean_media_watermarks',
          arguments: { dry_run: false },
        },
      }),
    },
    env
  );
  assert.equal(mcpCleanRes.status, 200);
  const mcpCleanJson = (await mcpCleanRes.json()) as {
    result: {
      structuredContent: {
        scannedCount: number;
        watermarkedCount: number;
        replacedCount: number;
      };
    };
  };
  assert.equal(mcpCleanJson.result.structuredContent.watermarkedCount, 1);
  assert.equal(mcpCleanJson.result.structuredContent.replacedCount, 1);

  // Final scan verifies zero watermarked assets remain
  const finalScanRes = await app.request(
    '/api/admin/media-gallery/watermark-scan',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ dryRun: true }),
    },
    env
  );
  assert.equal(finalScanRes.status, 200);
  const finalScanJson = (await finalScanRes.json()) as {
    scannedCount: number;
    watermarkedCount: number;
    replacedCount: number;
  };
  assert.equal(finalScanJson.watermarkedCount, 0);
  assert.equal(finalScanJson.replacedCount, 0);
});
