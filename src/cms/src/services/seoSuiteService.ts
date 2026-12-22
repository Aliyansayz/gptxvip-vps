import { and, desc, eq, or } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  blogPosts,
  cmsPluginSettings,
  cmsSeo404Logs,
  cmsSeoIndexnowLogs,
  cmsSeoRedirects,
} from '../db/schema';
import {
  DEFAULT_SEO_SUITE_SETTINGS,
  isNoindexDirective,
  isValidIndexNowKey,
  normalizeRedirectSourcePath,
  normalizeSeoSuiteSettings,
  runSitewideSeoAuditPure,
  suggestInternalLinksForArticlePure,
  validateRedirectRule,
  type CmsSeo404LogDto,
  type CmsSeoIndexNowLogDto,
  type CmsSeoRedirectDto,
  type CmsSeoRedirectMatchType,
  type CmsSeoRedirectStatusCode,
  type GptxSeoSuiteSettings,
  type InternalLinkSuggestion,
  type SitewideSeoAuditReport,
} from '../../../shared/seoSuiteContracts';
import { serializeBlogRow } from '../utils/htmlSanitizer';
import {
  CATALOG_NEW_PATH,
  CATALOG_PACKS_ROOT_PATH,
  CATALOG_TOOLS_ROOT_PATH,
  CATALOG_TRENDING_PATH,
  catalogFacetHubPath,
  catalogModelHubPath,
  catalogPackPath,
  catalogToolPath,
  listAllCatalogTools,
  listCatalogFacetHubEntries,
  listCatalogModelHubs,
  sortPromptsNewest,
  sortPromptsTrending,
} from '../../../shared/catalogRouting';
import {
  listCatalogPrompts,
  listPromptCategories,
  listPromptPacks,
} from './promptCatalogService';

function rowToRedirectDto(
  row: typeof cmsSeoRedirects.$inferSelect
): CmsSeoRedirectDto {
  const code = Number(row.statusCode);
  const statusCode: CmsSeoRedirectStatusCode =
    code === 302 || code === 307 || code === 410 ? code : 301;
  const matchType: CmsSeoRedirectMatchType =
    row.matchType === 'prefix' ? 'prefix' : 'exact';
  const sourceType =
    row.sourceType === 'mcp_agent' || row.sourceType === 'auto_slug'
      ? row.sourceType
      : 'admin_ui';

  return {
    id: row.id,
    sourcePath: row.sourcePath,
    targetUrl: row.targetUrl,
    statusCode,
    matchType,
    enabled: row.enabled === 1,
    note: row.note || '',
    sourceType,
    hitCount: Number(row.hitCount || 0),
    lastHitAt: row.lastHitAt ?? null,
    createdBy: row.createdBy ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowTo404LogDto(
  row: typeof cmsSeo404Logs.$inferSelect
): CmsSeo404LogDto {
  return {
    id: row.id,
    path: row.path,
    referer: row.referer || '',
    userAgent: row.userAgent || '',
    hitCount: Number(row.hitCount || 0),
    firstSeenAt: row.firstSeenAt,
    lastSeenAt: row.lastSeenAt,
    resolvedRedirectId: row.resolvedRedirectId ?? null,
  };
}

function rowToIndexNowLogDto(
  row: typeof cmsSeoIndexnowLogs.$inferSelect
): CmsSeoIndexNowLogDto {
  let urls: string[] = [];
  try {
    const parsed = JSON.parse(row.urlsJson);
    if (Array.isArray(parsed)) urls = parsed.map(String);
  } catch {
    urls = [];
  }
  return {
    id: row.id,
    urls,
    urlCount: Number(row.urlCount || urls.length),
    endpoint: row.endpoint,
    httpStatus: Number(row.httpStatus || 0),
    ok: row.ok === 1,
    responseExcerpt: row.responseExcerpt || '',
    triggerSource: row.triggerSource || 'manual',
    createdBy: row.createdBy ?? null,
    createdAt: row.createdAt,
  };
}

export async function getSeoSuiteSettings(
  d1: D1Database | undefined
): Promise<GptxSeoSuiteSettings> {
  if (!d1) return { ...DEFAULT_SEO_SUITE_SETTINGS };
  try {
    const rows = await drizzle(d1)
      .select({
        enabled: cmsPluginSettings.enabled,
        settingsJson: cmsPluginSettings.settingsJson,
      })
      .from(cmsPluginSettings)
      .where(eq(cmsPluginSettings.pluginName, 'seo-suite'))
      .limit(1);

    if (!rows[0]) return { ...DEFAULT_SEO_SUITE_SETTINGS };
    let parsed: Record<string, unknown> = {};
    try {
      const raw = JSON.parse(rows[0].settingsJson);
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        parsed = raw as Record<string, unknown>;
      }
    } catch {
      parsed = {};
    }
    return normalizeSeoSuiteSettings(parsed, rows[0].enabled === 1);
  } catch {
    return { ...DEFAULT_SEO_SUITE_SETTINGS };
  }
}

export async function listSeoRedirects(
  d1: D1Database | undefined,
  options: { search?: string; enabledOnly?: boolean } = {}
): Promise<CmsSeoRedirectDto[]> {
  if (!d1) return [];
  try {
    const rows = await drizzle(d1)
      .select()
      .from(cmsSeoRedirects)
      .orderBy(desc(cmsSeoRedirects.updatedAt))
      .limit(500);
    let list = rows.map(rowToRedirectDto);
    if (options.enabledOnly) list = list.filter((r) => r.enabled);
    if (options.search && options.search.trim()) {
      const q = options.search.trim().toLowerCase();
      list = list.filter(
        (r) =>
          r.sourcePath.toLowerCase().includes(q) ||
          r.targetUrl.toLowerCase().includes(q) ||
          r.note.toLowerCase().includes(q)
      );
    }
    return list;
  } catch {
    return [];
  }
}

export async function getSeoRedirectById(
  d1: D1Database,
  id: string
): Promise<CmsSeoRedirectDto | null> {
  const rows = await drizzle(d1)
    .select()
    .from(cmsSeoRedirects)
    .where(eq(cmsSeoRedirects.id, id))
    .limit(1);
  return rows[0] ? rowToRedirectDto(rows[0]) : null;
}

export async function upsertSeoRedirect(
  d1: D1Database,
  input: {
    id?: string;
    sourcePath: string;
    targetUrl?: string;
    statusCode?: number;
    matchType?: string;
    enabled?: boolean;
    note?: string;
  },
  actorId: string | null,
  sourceType: 'admin_ui' | 'mcp_agent' | 'auto_slug' = 'admin_ui'
): Promise<CmsSeoRedirectDto> {
  const validated = validateRedirectRule({
    sourcePath: input.sourcePath,
    targetUrl: input.targetUrl,
    statusCode: input.statusCode,
    matchType: input.matchType,
  });
  if (!validated.ok) {
    throw new Error(validated.error);
  }

  const db = drizzle(d1);
  const nowIso = new Date().toISOString();
  const enabledFlag = input.enabled !== false ? 1 : 0;
  const note = String(input.note ?? '').trim().slice(0, 300);

  const existingRows = input.id
    ? await db
        .select()
        .from(cmsSeoRedirects)
        .where(eq(cmsSeoRedirects.id, input.id))
        .limit(1)
    : await db
        .select()
        .from(cmsSeoRedirects)
        .where(eq(cmsSeoRedirects.sourcePath, validated.sourcePath))
        .limit(1);

  const existing = existingRows[0];
  if (existing) {
    await db
      .update(cmsSeoRedirects)
      .set({
        sourcePath: validated.sourcePath,
        targetUrl: validated.targetUrl,
        statusCode: validated.statusCode,
        matchType: validated.matchType,
        enabled: enabledFlag,
        note: input.note !== undefined ? note : existing.note,
        updatedAt: nowIso,
      })
      .where(eq(cmsSeoRedirects.id, existing.id));

    if (validated.targetUrl.startsWith('/')) {
      const normalizedTarget = normalizeRedirectSourcePath(validated.targetUrl);
      await db
        .delete(cmsSeoRedirects)
        .where(
          and(
            eq(cmsSeoRedirects.sourcePath, normalizedTarget),
            eq(cmsSeoRedirects.targetUrl, validated.sourcePath)
          )
        )
        .catch(() => {});
    }

    return (await getSeoRedirectById(d1, existing.id))!;
  }

  const id = crypto.randomUUID();
  await db.insert(cmsSeoRedirects).values({
    id,
    sourcePath: validated.sourcePath,
    targetUrl: validated.targetUrl,
    statusCode: validated.statusCode,
    matchType: validated.matchType,
    enabled: enabledFlag,
    note,
    sourceType,
    hitCount: 0,
    lastHitAt: null,
    createdBy: actorId,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  if (validated.targetUrl.startsWith('/')) {
    const normalizedTarget = normalizeRedirectSourcePath(validated.targetUrl);
    await db
      .delete(cmsSeoRedirects)
      .where(
        and(
          eq(cmsSeoRedirects.sourcePath, normalizedTarget),
          eq(cmsSeoRedirects.targetUrl, validated.sourcePath)
        )
      )
      .catch(() => {});
  }

  await db
    .update(cmsSeo404Logs)
    .set({ resolvedRedirectId: id })
    .where(eq(cmsSeo404Logs.path, validated.sourcePath))
    .catch(() => {});

  return (await getSeoRedirectById(d1, id))!;
}

export async function deleteSeoRedirect(
  d1: D1Database,
  idOrSourcePath: string
): Promise<boolean> {
  const db = drizzle(d1);
  const byId = await getSeoRedirectById(d1, idOrSourcePath);
  const existing =
    byId ??
    (
      await db
        .select()
        .from(cmsSeoRedirects)
        .where(
          eq(
            cmsSeoRedirects.sourcePath,
            normalizeRedirectSourcePath(idOrSourcePath)
          )
        )
        .limit(1)
    ).map(rowToRedirectDto)[0];

  if (!existing) return false;

  await db.delete(cmsSeoRedirects).where(eq(cmsSeoRedirects.id, existing.id));
  await db
    .update(cmsSeo404Logs)
    .set({ resolvedRedirectId: null })
    .where(eq(cmsSeo404Logs.resolvedRedirectId, existing.id))
    .catch(() => {});
  return true;
}

export async function matchSeoRedirect(
  d1: D1Database | undefined,
  rawPathname: string
): Promise<{ rule: CmsSeoRedirectDto; resolvedTargetUrl: string } | null> {
  if (!d1) return null;
  const normalizedPath = normalizeRedirectSourcePath(rawPathname);
  if (!normalizedPath || normalizedPath === '/') return null;

  try {
    const db = drizzle(d1);
    const rows = await db
      .select()
      .from(cmsSeoRedirects)
      .where(eq(cmsSeoRedirects.enabled, 1));
    const activeRedirects = rows
      .map(rowToRedirectDto)
      .sort((a, b) => b.sourcePath.length - a.sourcePath.length);

    let matchedRule: CmsSeoRedirectDto | null =
      activeRedirects.find(
        (r) => r.matchType === 'exact' && r.sourcePath === normalizedPath
      ) ?? null;
    let resolvedTargetUrl = matchedRule?.targetUrl ?? '';

    if (!matchedRule) {
      for (const candidate of activeRedirects) {
        if (candidate.matchType !== 'prefix') continue;
        if (
          normalizedPath === candidate.sourcePath ||
          normalizedPath.startsWith(`${candidate.sourcePath}/`)
        ) {
          matchedRule = candidate;
          const suffix = normalizedPath.slice(candidate.sourcePath.length);
          resolvedTargetUrl =
            candidate.statusCode === 410
              ? ''
              : `${candidate.targetUrl.replace(/\/+$/, '')}${suffix}`;
          break;
        }
      }
    }

    if (!matchedRule) return null;

    const nowIso = new Date().toISOString();
    await db
      .update(cmsSeoRedirects)
      .set({
        hitCount: matchedRule.hitCount + 1,
        lastHitAt: nowIso,
      })
      .where(eq(cmsSeoRedirects.id, matchedRule.id))
      .catch(() => {});

    return {
      rule: {
        ...matchedRule,
        hitCount: matchedRule.hitCount + 1,
        lastHitAt: nowIso,
      },
      resolvedTargetUrl,
    };
  } catch {
    return null;
  }
}

export function shouldMonitor404Path(pathname: string): boolean {
  const lower = (pathname || '/').toLowerCase();
  if (lower === '/' || lower === '/index.html') return false;
  const skipPrefixes = [
    '/api/',
    '/assets/',
    '/images/',
    '/media/',
    '/admin',
    '/mcp',
    '/plugins/',
    '/robots.txt',
    '/sitemap.xml',
    '/.well-known/',
    '/favicon',
  ];
  return !skipPrefixes.some((p) => lower === p || lower.startsWith(p));
}

export async function record404Hit(
  d1: D1Database,
  rawPathname: string,
  referer = '',
  userAgent = ''
): Promise<void> {
  const cleanPath = normalizeRedirectSourcePath(rawPathname);
  if (!cleanPath || !shouldMonitor404Path(cleanPath)) return;

  const nowIso = new Date().toISOString();
  const safeReferer = referer.trim().slice(0, 500);
  const safeUa = userAgent.trim().slice(0, 300);

  try {
    const db = drizzle(d1);
    const existing = await db
      .select()
      .from(cmsSeo404Logs)
      .where(eq(cmsSeo404Logs.path, cleanPath))
      .limit(1);

    if (existing[0]) {
      await db
        .update(cmsSeo404Logs)
        .set({
          hitCount: Number(existing[0].hitCount || 0) + 1,
          lastSeenAt: nowIso,
          referer: safeReferer || existing[0].referer,
          userAgent: safeUa || existing[0].userAgent,
        })
        .where(eq(cmsSeo404Logs.id, existing[0].id));
      return;
    }

    await db.insert(cmsSeo404Logs).values({
      id: crypto.randomUUID(),
      path: cleanPath,
      referer: safeReferer,
      userAgent: safeUa,
      hitCount: 1,
      firstSeenAt: nowIso,
      lastSeenAt: nowIso,
      resolvedRedirectId: null,
    });
  } catch {
    // non-fatal
  }
}

export async function listSeo404Logs(
  d1: D1Database | undefined,
  options: { includeResolved?: boolean; limit?: number } = {}
): Promise<CmsSeo404LogDto[]> {
  if (!d1) return [];
  try {
    const limit = Math.min(200, Math.max(1, options.limit ?? 100));
    const rows = await drizzle(d1)
      .select()
      .from(cmsSeo404Logs)
      .orderBy(desc(cmsSeo404Logs.hitCount), desc(cmsSeo404Logs.lastSeenAt))
      .limit(limit);
    let list = rows.map(rowTo404LogDto);
    if (!options.includeResolved) {
      list = list.filter((row) => !row.resolvedRedirectId);
    }
    return list;
  } catch {
    return [];
  }
}

export async function clearSeo404Logs(
  d1: D1Database,
  id?: string
): Promise<number> {
  try {
    const db = drizzle(d1);
    if (id) {
      const existing = await db
        .select({ id: cmsSeo404Logs.id })
        .from(cmsSeo404Logs)
        .where(eq(cmsSeo404Logs.id, id));
      if (!existing[0]) return 0;
      await db.delete(cmsSeo404Logs).where(eq(cmsSeo404Logs.id, id));
      return 1;
    }
    const all = await db.select({ id: cmsSeo404Logs.id }).from(cmsSeo404Logs);
    await db.delete(cmsSeo404Logs);
    return all.length;
  } catch {
    return 0;
  }
}

export async function resolve404WithRedirect(
  d1: D1Database,
  idOrPath: string,
  targetUrl: string,
  statusCode: number,
  actorId: string | null,
  sourceType: 'admin_ui' | 'mcp_agent' = 'admin_ui'
): Promise<{ redirect: CmsSeoRedirectDto; resolvedLog: CmsSeo404LogDto | null }> {
  const db = drizzle(d1);
  const byIdRows = await db
    .select()
    .from(cmsSeo404Logs)
    .where(eq(cmsSeo404Logs.id, idOrPath))
    .limit(1);
  const byId = byIdRows[0];
  const normalizedPath = byId ? byId.path : normalizeRedirectSourcePath(idOrPath);

  const redirect = await upsertSeoRedirect(
    d1,
    {
      sourcePath: normalizedPath,
      targetUrl,
      statusCode,
      matchType: 'exact',
      enabled: true,
      note: 'Resolved from 404 Monitor',
    },
    actorId,
    sourceType
  );

  const logRow =
    byId ??
    (
      await db
        .select()
        .from(cmsSeo404Logs)
        .where(eq(cmsSeo404Logs.path, normalizedPath))
        .limit(1)
    )[0];

  if (logRow) {
    await db
      .update(cmsSeo404Logs)
      .set({ resolvedRedirectId: redirect.id })
      .where(eq(cmsSeo404Logs.id, logRow.id));
    return {
      redirect,
      resolvedLog: rowTo404LogDto({
        ...logRow,
        resolvedRedirectId: redirect.id,
      }),
    };
  }

  return { redirect, resolvedLog: null };
}

function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const GPTX_STATIC_ROUTES: ReadonlyArray<{ path: string; priority: string }> = [
  { path: '/', priority: '1.0' },
  { path: '/catalog', priority: '0.95' },
  { path: '/blog', priority: '0.9' },
  { path: '/workspace', priority: '0.85' },
  { path: '/resources/usecases', priority: '0.85' },
  { path: '/guide', priority: '0.8' },
  { path: '/code_concepts/general', priority: '0.8' },
  { path: '/contact', priority: '0.7' },
];

const GPTX_LEGAL_ROUTES: readonly string[] = [
  '/legal',
  '/privacy',
  '/terms',
  '/security',
  '/data',
];

export async function buildDynamicSitemapXml(
  d1: D1Database | undefined,
  origin = 'https://gptx.vip'
): Promise<string> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const settings = await getSeoSuiteSettings(d1);
  const today = new Date().toISOString().slice(0, 10);

  const urlNodes: string[] = [];
  const seenPaths = new Set<string>();

  const pushUrl = (
    pathStr: string,
    opts: {
      lastmod?: string;
      changefreq?: string;
      priority?: string;
      imageUrl?: string;
      imageTitle?: string;
    } = {}
  ) => {
    const cleanPath = pathStr.startsWith('/') ? pathStr : `/${pathStr}`;
    if (seenPaths.has(cleanPath)) return;
    seenPaths.add(cleanPath);

    const loc = `${cleanOrigin}${cleanPath === '/' ? '/' : cleanPath}`;
    let imageXml = '';
    if (settings.sitemapIncludeImages && opts.imageUrl) {
      const absImg = /^https?:\/\//i.test(opts.imageUrl)
        ? opts.imageUrl
        : `${cleanOrigin}${opts.imageUrl.startsWith('/') ? '' : '/'}${opts.imageUrl}`;
      imageXml = `\n    <image:image>\n      <image:loc>${escapeXml(absImg)}</image:loc>${
        opts.imageTitle
          ? `\n      <image:title>${escapeXml(opts.imageTitle)}</image:title>`
          : ''
      }\n    </image:image>`;
    }

    urlNodes.push(
      `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${escapeXml(
        opts.lastmod || today
      )}</lastmod>\n    <changefreq>${opts.changefreq || 'weekly'}</changefreq>\n    <priority>${
        opts.priority || '0.7'
      }</priority>${imageXml}\n  </url>`
    );
  };

  for (const route of GPTX_STATIC_ROUTES) {
    pushUrl(route.path, {
      changefreq: route.path === '/' ? 'daily' : 'weekly',
      priority: route.priority,
    });
  }

  if (settings.sitemapIncludeLegalPages) {
    for (const legalPath of GPTX_LEGAL_ROUTES) {
      pushUrl(legalPath, { changefreq: 'monthly', priority: '0.5' });
    }
  }

  if (d1) {
    try {
      const rows = await drizzle(d1)
        .select()
        .from(blogPosts)
        .where(eq(blogPosts.status, 'published'))
        .orderBy(desc(blogPosts.publishedAt));
      for (const r of rows) {
        const art = serializeBlogRow(r);
        if (settings.sitemapExcludeNoindex && isNoindexDirective(art.robots)) {
          continue;
        }
        pushUrl(`/blog/${art.slug}`, {
          lastmod: (art.updatedAt || art.publishedAt || today).slice(0, 10),
          changefreq: 'weekly',
          priority: '0.8',
          imageUrl: art.coverImageUrl || art.ogImageUrl || undefined,
          imageTitle: art.coverImageAlt || art.title,
        });
      }

      if (settings.sitemapIncludeCatalog) {
        const [catalogCategories, catalogPrompts] = await Promise.all([
          listPromptCategories(d1, { publicOnly: true }),
          listCatalogPrompts(d1, { publicOnly: true }),
        ]);

        const noindexCategorySlugs = new Set<string>();
        for (const cat of catalogCategories) {
          if (settings.sitemapExcludeNoindex && isNoindexDirective(cat.robots)) {
            noindexCategorySlugs.add(cat.slug);
            continue;
          }
          pushUrl(`/catalog/${cat.slug}`, {
            lastmod: (cat.updatedAt || today).slice(0, 10),
            changefreq: 'weekly',
            priority: '0.85',
            imageUrl: cat.coverImageUrl || cat.ogImageUrl || undefined,
            imageTitle: cat.coverImageAlt || cat.name,
          });
        }

        for (const prompt of catalogPrompts) {
          if (settings.sitemapExcludeNoindex && isNoindexDirective(prompt.robots)) {
            continue;
          }
          if (!prompt.categorySlug) continue;
          if (noindexCategorySlugs.has(prompt.categorySlug)) continue;
          pushUrl(`/catalog/${prompt.categorySlug}/${prompt.slug}`, {
            lastmod: (prompt.updatedAt || today).slice(0, 10),
            changefreq: 'weekly',
            priority: '0.75',
            imageUrl: prompt.previewImageUrl || prompt.ogImageUrl || undefined,
            imageTitle: prompt.previewImageAlt || prompt.title,
          });
        }

        // Model hub pages (/catalog/model/:model) for models with published prompts
        for (const { model, count } of listCatalogModelHubs(catalogPrompts)) {
          if (count < 1) continue;
          pushUrl(catalogModelHubPath(model.slug), {
            changefreq: 'weekly',
            priority: '0.85',
          });
        }

        // Facet hubs: only indexable hubs (enough prompts + unique intro + FAQ)
        for (const entry of listCatalogFacetHubEntries(catalogPrompts)) {
          if (!entry.indexable || entry.prompts.length === 0) continue;
          const newestFacetPrompt = sortPromptsNewest(entry.prompts)[0];
          pushUrl(catalogFacetHubPath(entry.hub.type, entry.hub.slug), {
            lastmod: (newestFacetPrompt?.updatedAt || today).slice(0, 10),
            changefreq: 'weekly',
            priority: '0.7',
          });
        }

        // Curated prompt packs
        const catalogPacks = await listPromptPacks(d1, { publicOnly: true });
        for (const pack of catalogPacks) {
          if (
            settings.sitemapExcludeNoindex &&
            isNoindexDirective(pack.robots)
          ) {
            continue;
          }
          pushUrl(catalogPackPath(pack.slug), {
            lastmod: (pack.updatedAt || today).slice(0, 10),
            changefreq: 'weekly',
            priority: '0.75',
            imageUrl: pack.coverImageUrl || pack.ogImageUrl || undefined,
            imageTitle: pack.coverImageAlt || pack.title,
          });
        }
        if (catalogPacks.length > 0) {
          pushUrl(CATALOG_PACKS_ROOT_PATH, {
            changefreq: 'weekly',
            priority: '0.8',
          });
        }

        // Free prompt tools (static registry)
        pushUrl(CATALOG_TOOLS_ROOT_PATH, {
          changefreq: 'monthly',
          priority: '0.7',
        });
        for (const tool of listAllCatalogTools()) {
          pushUrl(catalogToolPath(tool.slug), {
            changefreq: 'monthly',
            priority: '0.65',
          });
        }

        // Freshness hubs
        if (catalogPrompts.length > 0) {
          const newest = sortPromptsNewest(catalogPrompts)[0];
          const trending = sortPromptsTrending(catalogPrompts)[0];
          pushUrl(CATALOG_NEW_PATH, {
            lastmod: (newest?.updatedAt || today).slice(0, 10),
            changefreq: 'daily',
            priority: '0.8',
          });
          pushUrl(CATALOG_TRENDING_PATH, {
            lastmod: (trending?.updatedAt || today).slice(0, 10),
            changefreq: 'daily',
            priority: '0.8',
          });
        }
      }
    } catch {
      // ignore if DB missing
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urlNodes.join('\n')}\n</urlset>`;
}

export function generateIndexNowKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function listIndexNowLogs(
  d1: D1Database | undefined,
  limit = 30
): Promise<CmsSeoIndexNowLogDto[]> {
  if (!d1) return [];
  try {
    const safeLimit = Math.min(100, Math.max(1, limit));
    const rows = await drizzle(d1)
      .select()
      .from(cmsSeoIndexnowLogs)
      .orderBy(desc(cmsSeoIndexnowLogs.createdAt))
      .limit(safeLimit);
    return rows.map(rowToIndexNowLogDto);
  } catch {
    return [];
  }
}

export async function submitIndexNowUrls(
  d1: D1Database,
  rawUrls: string[],
  origin: string,
  options: {
    triggerSource?: string;
    actorId?: string | null;
    dryRun?: boolean;
    force?: boolean;
  } = {}
): Promise<{
  ok: boolean;
  error?: string;
  log?: CmsSeoIndexNowLogDto;
  payload?: {
    host: string;
    key: string;
    keyLocation: string;
    urlList: string[];
  };
}> {
  const settings = await getSeoSuiteSettings(d1);
  if (!settings.enabled) {
    return { ok: false, error: 'GPTX.VIP SEO Suite plugin is currently disabled.' };
  }
  if (!settings.indexNowEnabled && !options.force) {
    return {
      ok: false,
      error:
        'IndexNow is disabled in SEO Suite settings. Enable IndexNow first or pass force.',
    };
  }
  if (!isValidIndexNowKey(settings.indexNowKey)) {
    return {
      ok: false,
      error:
        'A valid 8–128 character IndexNow key is required. Generate one in SEO Settings first.',
    };
  }

  const cleanOrigin = origin.replace(/\/+$/, '');
  const originUrl = new URL(cleanOrigin);
  const urlSet = new Set<string>();

  for (const raw of rawUrls) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) continue;
    try {
      const resolved = trimmed.startsWith('/')
        ? new URL(`${cleanOrigin}${trimmed}`)
        : new URL(trimmed);
      if (resolved.host === originUrl.host) {
        urlSet.add(resolved.toString());
      }
    } catch {
      // skip malformed
    }
    if (urlSet.size >= 100) break;
  }

  const urlList = Array.from(urlSet);
  if (urlList.length === 0) {
    return {
      ok: false,
      error: `Provide at least one valid URL on host "${originUrl.host}".`,
    };
  }

  const endpoint =
    settings.indexNowEndpoint || 'https://api.indexnow.org/indexnow';
  const payload = {
    host: originUrl.host,
    key: settings.indexNowKey,
    keyLocation: `${cleanOrigin}/${settings.indexNowKey}.txt`,
    urlList,
  };

  let httpStatus = 200;
  let ok = true;
  let responseExcerpt = '';

  if (options.dryRun) {
    responseExcerpt = 'dry-run validated (no external HTTP request sent)';
  } else {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload),
      });
      httpStatus = res.status;
      ok = res.status === 200 || res.status === 202;
      const bodyText = await res.text().catch(() => '');
      responseExcerpt = bodyText.trim().slice(0, 240) || `HTTP ${res.status}`;
    } catch (err) {
      httpStatus = 0;
      ok = false;
      responseExcerpt =
        err instanceof Error
          ? err.message.slice(0, 240)
          : 'IndexNow request failed';
    }
  }

  const nowIso = new Date().toISOString();
  const id = crypto.randomUUID();
  const triggerSource = options.triggerSource || 'manual';

  await drizzle(d1).insert(cmsSeoIndexnowLogs).values({
    id,
    urlsJson: JSON.stringify(urlList),
    urlCount: urlList.length,
    endpoint,
    httpStatus,
    ok: ok ? 1 : 0,
    responseExcerpt,
    triggerSource,
    createdBy: options.actorId ?? null,
    createdAt: nowIso,
  });

  const log: CmsSeoIndexNowLogDto = {
    id,
    urls: urlList,
    urlCount: urlList.length,
    endpoint,
    httpStatus,
    ok,
    responseExcerpt,
    triggerSource,
    createdBy: options.actorId ?? null,
    createdAt: nowIso,
  };

  return {
    ok,
    ...(ok ? {} : { error: responseExcerpt }),
    log,
    payload,
  };
}

export async function maybeAutoPingIndexNowUrls(
  d1: D1Database,
  urls: string[],
  origin: string,
  actorId: string | null,
  triggerSource: 'auto_publish' | 'auto_cron' = 'auto_publish'
): Promise<void> {
  if (!urls || urls.length === 0) return;
  const settings = await getSeoSuiteSettings(d1);
  if (
    !settings.enabled ||
    !settings.indexNowEnabled ||
    !settings.indexNowAutoPingOnPublish ||
    !isValidIndexNowKey(settings.indexNowKey)
  ) {
    return;
  }
  await submitIndexNowUrls(d1, urls, origin, {
    triggerSource,
    actorId,
  }).catch(() => {});
}

export async function runFullSitewideSeoAudit(
  d1: D1Database
): Promise<SitewideSeoAuditReport> {
  const rows = await drizzle(d1)
    .select()
    .from(blogPosts)
    .orderBy(desc(blogPosts.updatedAt));
  const articles = rows.map(serializeBlogRow);
  return runSitewideSeoAuditPure({ articles });
}

export async function suggestInternalLinks(
  d1: D1Database,
  idOrSlug: string,
  maxSuggestions = 12
): Promise<InternalLinkSuggestion[]> {
  const db = drizzle(d1);
  const targetRows = await db
    .select()
    .from(blogPosts)
    .where(or(eq(blogPosts.id, idOrSlug), eq(blogPosts.slug, idOrSlug)))
    .limit(1);
  if (!targetRows[0]) {
    throw new Error(`Article "${idOrSlug}" not found.`);
  }
  const targetArticle = serializeBlogRow(targetRows[0]);
  const pubRows = await db
    .select()
    .from(blogPosts)
    .where(eq(blogPosts.status, 'published'));
  const allArticles = pubRows.map(serializeBlogRow);

  return suggestInternalLinksForArticlePure({
    targetArticle,
    allArticles,
    maxSuggestions,
  });
}
