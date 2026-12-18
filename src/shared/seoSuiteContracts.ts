/**
 * Pure TypeScript contracts, template rendering, redirect validation,
 * robots.txt safety auditing, webmaster verification tags, FAQ/Breadcrumb
 * JSON-LD, sitewide SEO audit, and internal link suggester for GPTX.VIP `seo-suite`.
 *
 * Shared cleanly between the Vite SPA (`src/`) and Cloudflare Workers CMS (`src/cms/`).
 */

import type { BlogArticleDto } from './cmsContracts';
import { stripHtmlToText } from './cmsContracts';

export type CmsSeoRedirectStatusCode = 301 | 302 | 307 | 410;

export type CmsSeoRedirectMatchType = 'exact' | 'prefix';

export interface CmsSeoRedirectDto {
  id: string;
  sourcePath: string;
  targetUrl: string;
  statusCode: CmsSeoRedirectStatusCode;
  matchType: CmsSeoRedirectMatchType;
  enabled: boolean;
  note: string;
  sourceType: 'admin_ui' | 'mcp_agent' | 'auto_slug';
  hitCount: number;
  lastHitAt: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CmsSeo404LogDto {
  id: string;
  path: string;
  referer: string;
  userAgent: string;
  hitCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
  resolvedRedirectId: string | null;
}

export interface GptxSeoSuiteSettings {
  enabled: boolean;
  siteName: string;
  titleSeparator: string;
  homeTitle: string;
  homeDescription: string;
  articlesTitleTemplate: string;
  defaultOgImageUrl: string;
  twitterHandle: string;
  defaultRobots: string;
  googleSiteVerification: string;
  bingSiteVerification: string;
  yandexVerification: string;
  pinterestVerification: string;
  robotsTxt: string;
  sitemapEnabled: boolean;
  sitemapIncludeImages: boolean;
  sitemapExcludeNoindex: boolean;
  sitemapIncludeLegalPages: boolean;
  sitemapIncludeCatalog: boolean;
  catalogTitleTemplate: string;
  catalogDefaultDescription: string;
  autoRedirectOnSlugChange: boolean;
  monitor404Enabled: boolean;
  schemaBreadcrumbsEnabled: boolean;
  schemaFaqAutoExtract: boolean;
  indexNowEnabled: boolean;
  indexNowKey: string;
  indexNowAutoPingOnPublish: boolean;
  indexNowEndpoint: string;
}

export interface CmsSeoIndexNowLogDto {
  id: string;
  urls: string[];
  urlCount: number;
  endpoint: string;
  httpStatus: number;
  ok: boolean;
  responseExcerpt: string;
  triggerSource: string;
  createdBy: string | null;
  createdAt: string;
}

export interface ExtractedFaqItem {
  question: string;
  answer: string;
}

export interface InternalLinkSuggestion {
  anchorText: string;
  targetUrl: string;
  targetTitle: string;
  targetKind: 'article' | 'route';
  contextSnippet: string;
}

export interface SitewideSeoAuditIssue {
  severity: 'error' | 'warning' | 'info';
  category:
    | 'orphan'
    | 'cannibalization'
    | 'duplicate_title'
    | 'duplicate_description'
    | 'missing_alt'
    | 'thin_content'
    | 'noindex';
  title: string;
  resourcePath: string;
  details: string;
}

export interface SitewideSeoAuditReport {
  siteHealthScore: number;
  summary: {
    publishedArticlesCount: number;
    orphanArticlesCount: number;
    cannibalizedKeywordsCount: number;
    duplicateTitlesCount: number;
    duplicateDescriptionsCount: number;
    missingAltImagesCount: number;
    thinArticlesCount: number;
    noindexPublishedCount: number;
  };
  orphanArticles: Array<{
    id: string;
    slug: string;
    title: string;
    inboundLinkCount: number;
  }>;
  cannibalizedKeywords: Array<{
    keyword: string;
    resources: Array<{ title: string; path: string }>;
  }>;
  duplicateTitles: Array<{
    seoTitle: string;
    resources: Array<{ title: string; path: string }>;
  }>;
  duplicateDescriptions: Array<{
    seoDescription: string;
    resources: Array<{ title: string; path: string }>;
  }>;
  missingAltImages: Array<{
    source: 'article';
    title: string;
    path: string;
  }>;
  issues: SitewideSeoAuditIssue[];
}

export const DEFAULT_ROBOTS_TXT = [
  'User-agent: Googlebot',
  'Allow: /',
  'Allow: /blog',
  'Allow: /api/blog',
  'Allow: /api/plugins/',
  'Disallow: /admin',
  'Disallow: /mcp',
  'Disallow: /api/admin/',
  'Disallow: /api/auth/',
  'Disallow: /api/mcp/',
  '',
  'User-agent: *',
  'Allow: /',
  'Allow: /blog',
  'Allow: /api/blog',
  'Allow: /api/plugins/',
  'Disallow: /admin',
  'Disallow: /mcp',
  'Disallow: /api/admin/',
  'Disallow: /api/auth/',
  'Disallow: /api/mcp/',
  '',
  'Sitemap: https://gptx.vip/sitemap.xml',
].join('\n');

export const DEFAULT_SEO_SUITE_SETTINGS: GptxSeoSuiteSettings = {
  enabled: true,
  siteName: 'GPTX.VIP',
  titleSeparator: '—',
  homeTitle: 'GPTX.VIP — Curated AI Photo Editing & Visual Prompt Catalog',
  homeDescription:
    'Browse studio-grade AI photo editing prompts for e-commerce products, food photography, cinematic portraits, brand packaging, and creative visuals. One-click copy for Nano Banana, ChatGPT, Gemini, Midjourney, and Flux.',
  articlesTitleTemplate: '%title% %sep% %sitename%',
  defaultOgImageUrl: '/images/og-preview.png',
  twitterHandle: '',
  defaultRobots: 'index, follow',
  googleSiteVerification: '',
  bingSiteVerification: '',
  yandexVerification: '',
  pinterestVerification: 'c0abaf35ea7fd9459074461479864c52',
  robotsTxt: DEFAULT_ROBOTS_TXT,
  sitemapEnabled: true,
  sitemapIncludeImages: true,
  sitemapExcludeNoindex: true,
  sitemapIncludeLegalPages: true,
  sitemapIncludeCatalog: true,
  catalogTitleTemplate: '{{category}} — AI Prompt Library | GPTX.VIP',
  catalogDefaultDescription:
    'Curated AI photo editing and creative prompt libraries on GPTX.VIP.',
  autoRedirectOnSlugChange: true,
  monitor404Enabled: true,
  schemaBreadcrumbsEnabled: true,
  schemaFaqAutoExtract: true,
  indexNowEnabled: false,
  indexNowKey: '',
  indexNowAutoPingOnPublish: true,
  indexNowEndpoint: 'https://api.indexnow.org/indexnow',
};

function cleanStr(val: unknown, fallback = '', maxLen = 500): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function escapeAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function normalizeSeoSuiteSettings(
  raw: Record<string, unknown> | null | undefined,
  enabled?: boolean
): GptxSeoSuiteSettings {
  const s = raw ?? {};
  const robotsRaw =
    typeof s.robotsTxt === 'string' && s.robotsTxt.trim()
      ? s.robotsTxt.replace(/\r\n/g, '\n').trim().slice(0, 12000)
      : DEFAULT_ROBOTS_TXT;

  let twitter = cleanStr(s.twitterHandle, '', 64);
  if (twitter && !twitter.startsWith('@')) {
    twitter = `@${twitter.replace(/^@+/, '')}`;
  }

  return {
    enabled:
      enabled !== undefined
        ? Boolean(enabled)
        : s.enabled !== undefined
          ? Boolean(s.enabled)
          : DEFAULT_SEO_SUITE_SETTINGS.enabled,
    siteName:
      cleanStr(s.siteName, DEFAULT_SEO_SUITE_SETTINGS.siteName, 120) ||
      DEFAULT_SEO_SUITE_SETTINGS.siteName,
    titleSeparator:
      cleanStr(s.titleSeparator, DEFAULT_SEO_SUITE_SETTINGS.titleSeparator, 8) ||
      DEFAULT_SEO_SUITE_SETTINGS.titleSeparator,
    homeTitle:
      cleanStr(s.homeTitle, DEFAULT_SEO_SUITE_SETTINGS.homeTitle, 180) ||
      DEFAULT_SEO_SUITE_SETTINGS.homeTitle,
    homeDescription:
      cleanStr(s.homeDescription, DEFAULT_SEO_SUITE_SETTINGS.homeDescription, 320) ||
      DEFAULT_SEO_SUITE_SETTINGS.homeDescription,
    articlesTitleTemplate:
      cleanStr(
        s.articlesTitleTemplate,
        DEFAULT_SEO_SUITE_SETTINGS.articlesTitleTemplate,
        180
      ) || DEFAULT_SEO_SUITE_SETTINGS.articlesTitleTemplate,
    defaultOgImageUrl: cleanStr(
      s.defaultOgImageUrl,
      DEFAULT_SEO_SUITE_SETTINGS.defaultOgImageUrl,
      600
    ),
    twitterHandle: twitter,
    defaultRobots:
      cleanStr(s.defaultRobots, DEFAULT_SEO_SUITE_SETTINGS.defaultRobots, 80) ||
      DEFAULT_SEO_SUITE_SETTINGS.defaultRobots,
    googleSiteVerification: cleanStr(s.googleSiteVerification, '', 200),
    bingSiteVerification: cleanStr(s.bingSiteVerification, '', 200),
    yandexVerification: cleanStr(s.yandexVerification, '', 200),
    pinterestVerification: cleanStr(
      s.pinterestVerification,
      DEFAULT_SEO_SUITE_SETTINGS.pinterestVerification,
      200
    ),
    robotsTxt: robotsRaw,
    sitemapEnabled:
      s.sitemapEnabled !== undefined
        ? Boolean(s.sitemapEnabled)
        : DEFAULT_SEO_SUITE_SETTINGS.sitemapEnabled,
    sitemapIncludeImages:
      s.sitemapIncludeImages !== undefined
        ? Boolean(s.sitemapIncludeImages)
        : DEFAULT_SEO_SUITE_SETTINGS.sitemapIncludeImages,
    sitemapExcludeNoindex:
      s.sitemapExcludeNoindex !== undefined
        ? Boolean(s.sitemapExcludeNoindex)
        : DEFAULT_SEO_SUITE_SETTINGS.sitemapExcludeNoindex,
    sitemapIncludeLegalPages:
      s.sitemapIncludeLegalPages !== undefined
        ? Boolean(s.sitemapIncludeLegalPages)
        : DEFAULT_SEO_SUITE_SETTINGS.sitemapIncludeLegalPages,
    sitemapIncludeCatalog:
      s.sitemapIncludeCatalog !== undefined
        ? Boolean(s.sitemapIncludeCatalog)
        : DEFAULT_SEO_SUITE_SETTINGS.sitemapIncludeCatalog,
    catalogTitleTemplate:
      cleanStr(
        s.catalogTitleTemplate,
        DEFAULT_SEO_SUITE_SETTINGS.catalogTitleTemplate,
        180
      ) || DEFAULT_SEO_SUITE_SETTINGS.catalogTitleTemplate,
    catalogDefaultDescription:
      cleanStr(
        s.catalogDefaultDescription,
        DEFAULT_SEO_SUITE_SETTINGS.catalogDefaultDescription,
        320
      ) || DEFAULT_SEO_SUITE_SETTINGS.catalogDefaultDescription,
    autoRedirectOnSlugChange:
      s.autoRedirectOnSlugChange !== undefined
        ? Boolean(s.autoRedirectOnSlugChange)
        : DEFAULT_SEO_SUITE_SETTINGS.autoRedirectOnSlugChange,
    monitor404Enabled:
      s.monitor404Enabled !== undefined
        ? Boolean(s.monitor404Enabled)
        : DEFAULT_SEO_SUITE_SETTINGS.monitor404Enabled,
    schemaBreadcrumbsEnabled:
      s.schemaBreadcrumbsEnabled !== undefined
        ? Boolean(s.schemaBreadcrumbsEnabled)
        : DEFAULT_SEO_SUITE_SETTINGS.schemaBreadcrumbsEnabled,
    schemaFaqAutoExtract:
      s.schemaFaqAutoExtract !== undefined
        ? Boolean(s.schemaFaqAutoExtract)
        : DEFAULT_SEO_SUITE_SETTINGS.schemaFaqAutoExtract,
    indexNowEnabled:
      s.indexNowEnabled !== undefined
        ? Boolean(s.indexNowEnabled)
        : DEFAULT_SEO_SUITE_SETTINGS.indexNowEnabled,
    indexNowKey: cleanStr(s.indexNowKey, '', 128).replace(/[^a-zA-Z0-9-]/g, ''),
    indexNowAutoPingOnPublish:
      s.indexNowAutoPingOnPublish !== undefined
        ? Boolean(s.indexNowAutoPingOnPublish)
        : DEFAULT_SEO_SUITE_SETTINGS.indexNowAutoPingOnPublish,
    indexNowEndpoint:
      cleanStr(
        s.indexNowEndpoint,
        DEFAULT_SEO_SUITE_SETTINGS.indexNowEndpoint,
        300
      ) || DEFAULT_SEO_SUITE_SETTINGS.indexNowEndpoint,
  };
}

export function renderSeoTitleTemplate(
  template: string,
  vars: {
    title?: string;
    sep?: string;
    sitename?: string;
  }
): string {
  const titleVal = (vars.title ?? '').trim();
  const sepVal = (vars.sep ?? '—').trim() || '—';
  const siteVal = (vars.sitename ?? 'GPTX.VIP').trim() || 'GPTX.VIP';

  const raw = (template || '%title% %sep% %sitename%')
    .replace(/%title%/gi, titleVal)
    .replace(/%sep%/gi, sepVal)
    .replace(/%sitename%/gi, siteVal);

  return raw
    .replace(/\s{2,}/g, ' ')
    .replace(/^\s*[-—|·:]+\s*/, '')
    .replace(/\s*[-—|·:]+\s*$/, '')
    .trim();
}

export function normalizeRedirectSourcePath(raw: string): string {
  let path = String(raw || '').trim();
  if (!path) return '/';
  if (/^https?:\/\//i.test(path)) {
    try {
      path = new URL(path).pathname;
    } catch {
      // keep raw
    }
  }
  path = path.split('#')[0].split('?')[0].trim();
  if (!path.startsWith('/')) {
    path = `/${path}`;
  }
  path = path.replace(/\/{2,}/g, '/');
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1);
  }
  return path.toLowerCase();
}

const RESERVED_REDIRECT_PREFIXES = [
  '/api',
  '/admin',
  '/mcp',
  '/robots.txt',
  '/sitemap.xml',
  '/.well-known',
];

export function validateRedirectRule(input: {
  sourcePath: string;
  targetUrl?: string;
  statusCode?: number;
  matchType?: string;
}):
  | {
      ok: true;
      sourcePath: string;
      targetUrl: string;
      statusCode: CmsSeoRedirectStatusCode;
      matchType: CmsSeoRedirectMatchType;
    }
  | { ok: false; error: string } {
  const sourcePath = normalizeRedirectSourcePath(input.sourcePath);
  if (!sourcePath || sourcePath === '/') {
    return { ok: false, error: 'Source path cannot be empty or "/".' };
  }
  if (
    RESERVED_REDIRECT_PREFIXES.some(
      (prefix) => sourcePath === prefix || sourcePath.startsWith(`${prefix}/`)
    )
  ) {
    return {
      ok: false,
      error: `Source path "${sourcePath}" is a reserved system endpoint and cannot be redirected.`,
    };
  }

  const codeNum = Number(input.statusCode ?? 301);
  if (codeNum !== 301 && codeNum !== 302 && codeNum !== 307 && codeNum !== 410) {
    return {
      ok: false,
      error: 'Status code must be 301, 302, 307, or 410 (Gone).',
    };
  }
  const statusCode = codeNum as CmsSeoRedirectStatusCode;

  const matchType: CmsSeoRedirectMatchType =
    String(input.matchType || 'exact').toLowerCase() === 'prefix'
      ? 'prefix'
      : 'exact';

  const targetUrl = String(input.targetUrl ?? '').trim();
  if (statusCode === 410) {
    return { ok: true, sourcePath, targetUrl: '', statusCode, matchType };
  }

  if (!targetUrl) {
    return {
      ok: false,
      error: `Target URL is required for HTTP ${statusCode} redirects.`,
    };
  }

  if (
    !targetUrl.startsWith('/') &&
    !/^https?:\/\/[a-z0-9.-]+/i.test(targetUrl)
  ) {
    return {
      ok: false,
      error: 'Target URL must start with "/", "https://", or "http://".',
    };
  }

  if (targetUrl.startsWith('/') && targetUrl.length > 1) {
    const normalizedTarget = normalizeRedirectSourcePath(targetUrl);
    if (normalizedTarget === sourcePath) {
      return {
        ok: false,
        error: `Redirect loop blocked: "${sourcePath}" cannot redirect to itself.`,
      };
    }
  } else if (/^https?:\/\//i.test(targetUrl)) {
    try {
      new URL(targetUrl);
    } catch {
      return { ok: false, error: 'Target URL is not a valid URL.' };
    }
  }

  return { ok: true, sourcePath, targetUrl, statusCode, matchType };
}

export function isNoindexDirective(robots: string | null | undefined): boolean {
  if (!robots) return false;
  return /\bnoindex\b/i.test(robots);
}

export function auditRobotsTxtSafety(
  robotsTxt: string,
  origin = 'https://gptx.vip'
): string[] {
  const warnings: string[] = [];
  const lines = robotsTxt.replace(/\r\n/g, '\n').split('\n');
  let activeAgents: string[] = [];

  for (const rawLine of lines) {
    const clean = rawLine.split('#')[0].trim();
    if (!clean) continue;
    const colonIdx = clean.indexOf(':');
    if (colonIdx < 0) continue;
    const directive = clean.slice(0, colonIdx).trim().toLowerCase();
    const val = clean.slice(colonIdx + 1).trim();

    if (directive === 'user-agent') {
      activeAgents.push(val.toLowerCase());
    } else if (directive === 'disallow' && val === '/') {
      const blocksCritical = activeAgents.some(
        (ua) => ua === '*' || ua === 'googlebot' || ua === 'mediapartners-google'
      );
      if (blocksCritical) {
        warnings.push(
          `CRITICAL: "Disallow: /" blocks search indexing (${activeAgents.join(', ')}).`
        );
      }
    } else if (
      directive !== 'user-agent' &&
      directive !== 'allow' &&
      directive !== 'disallow' &&
      directive !== 'crawl-delay'
    ) {
      activeAgents = [];
    }
    if (directive === 'user-agent' && activeAgents.length > 5) {
      activeAgents = activeAgents.slice(-5);
    }
  }

  const cleanOrigin = origin.replace(/\/+$/, '');
  const hasBlanketApiDisallow = lines.some(
    (rawLine) => rawLine.split('#')[0].trim().toLowerCase() === 'disallow: /api/'
  );
  const allowsPublicBlogApi = lines.some((rawLine) =>
    /^allow:\s*\/api\/blog/i.test(rawLine.split('#')[0].trim())
  );
  if (hasBlanketApiDisallow && !allowsPublicBlogApi) {
    warnings.push(
      'WARNING: "Disallow: /api/" without "Allow: /api/blog" blocks crawlers from public CMS blog endpoints. Disallow /api/admin/, /api/auth/, and /api/mcp/ explicitly instead.'
    );
  }
  if (!/sitemap:\s*https?:\/\//i.test(robotsTxt)) {
    warnings.push(
      `Missing "Sitemap: ${cleanOrigin}/sitemap.xml" directive in robots.txt.`
    );
  }
  return Array.from(new Set(warnings));
}

export function buildVerificationMetaTags(
  settings: GptxSeoSuiteSettings
): string[] {
  if (!settings.enabled) return [];
  const tags: string[] = [];
  if (settings.googleSiteVerification) {
    tags.push(
      `<meta name="google-site-verification" content="${escapeAttr(settings.googleSiteVerification)}" />`
    );
  }
  if (settings.bingSiteVerification) {
    tags.push(
      `<meta name="msvalidate.01" content="${escapeAttr(settings.bingSiteVerification)}" />`
    );
  }
  if (settings.yandexVerification) {
    tags.push(
      `<meta name="yandex-verification" content="${escapeAttr(settings.yandexVerification)}" />`
    );
  }
  if (settings.pinterestVerification) {
    tags.push(
      `<meta name="p:domain_verify" content="${escapeAttr(settings.pinterestVerification)}" />`
    );
  }
  if (settings.twitterHandle) {
    tags.push(
      `<meta name="twitter:site" content="${escapeAttr(settings.twitterHandle)}" />`
    );
  }
  return tags;
}

export function isValidIndexNowKey(key: string | null | undefined): boolean {
  if (!key) return false;
  return /^[a-zA-Z0-9-]{8,128}$/.test(key.trim());
}

export function buildBreadcrumbListNode(
  items: Array<{ name: string; url: string }>
): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function extractFaqItemsFromHtml(html: string): ExtractedFaqItem[] {
  if (!html || typeof html !== 'string') return [];
  const items: ExtractedFaqItem[] = [];
  const seen = new Set<string>();

  const pushFaq = (q: string, a: string) => {
    const cleanQ = q.replace(/\s+/g, ' ').trim();
    const cleanA = a.replace(/\s+/g, ' ').trim();
    if (cleanQ.length < 6 || cleanA.length < 8) return;
    const key = cleanQ.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    items.push({ question: cleanQ, answer: cleanA.slice(0, 600) });
  };

  const detailsRegex =
    /<details\b[^>]*>[\s\S]*?<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;
  let dMatch: RegExpExecArray | null;
  while ((dMatch = detailsRegex.exec(html)) !== null && items.length < 15) {
    const q = stripHtmlToText(dMatch[1]);
    const a = stripHtmlToText(dMatch[2]);
    pushFaq(q, a);
  }

  const headingRegex = /<(h[23])\b[^>]*>([\s\S]*?)<\/\1>/gi;
  const matches: Array<{ index: number; end: number; headingText: string }> = [];
  let hMatch: RegExpExecArray | null;
  while ((hMatch = headingRegex.exec(html)) !== null) {
    matches.push({
      index: hMatch.index,
      end: hMatch.index + hMatch[0].length,
      headingText: stripHtmlToText(hMatch[2]),
    });
  }

  for (let i = 0; i < matches.length && items.length < 15; i++) {
    const cur = matches[i];
    if (!cur.headingText.endsWith('?')) continue;
    const nextStart = i + 1 < matches.length ? matches[i + 1].index : html.length;
    const slice = html.slice(cur.end, nextStart);
    const paraMatches = Array.from(
      slice.matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)
    )
      .map((m) => stripHtmlToText(m[2]))
      .filter(Boolean);
    const answerText =
      paraMatches.length > 0
        ? paraMatches.slice(0, 2).join(' ')
        : stripHtmlToText(slice);
    pushFaq(cur.headingText, answerText);
  }

  return items.slice(0, 15);
}

export function buildFaqPageNode(
  items: ExtractedFaqItem[]
): Record<string, unknown> {
  return {
    '@type': 'FAQPage',
    mainEntity: items.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function extractInternalHrefsFromHtml(
  html: string,
  origin = 'https://gptx.vip'
): string[] {
  if (!html) return [];
  const results = new Set<string>();
  const cleanOrigin = origin.replace(/\/+$/, '').toLowerCase();
  const anchorRegex = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(html)) !== null) {
    const rawHref = (match[1] ?? match[2] ?? '').trim();
    if (!rawHref || rawHref.startsWith('#')) continue;
    if (rawHref.startsWith('/') && !rawHref.startsWith('//')) {
      results.add(normalizeRedirectSourcePath(rawHref));
    } else if (rawHref.toLowerCase().startsWith(cleanOrigin)) {
      results.add(normalizeRedirectSourcePath(rawHref));
    }
  }
  return Array.from(results);
}

export function runSitewideSeoAuditPure(input: {
  articles: BlogArticleDto[];
}): SitewideSeoAuditReport {
  const published = input.articles.filter((a) => a.status === 'published');
  const inboundCountBySlug = new Map<string, number>();

  for (const a of published) {
    inboundCountBySlug.set(a.slug.toLowerCase(), 0);
  }

  for (const sourceArticle of published) {
    const hrefs = extractInternalHrefsFromHtml(sourceArticle.contentHtml);
    const selfSlug = sourceArticle.slug.toLowerCase();
    const selfPath = `/blog/${selfSlug}`;
    for (const href of hrefs) {
      if (href === selfPath || href === `/${selfSlug}`) continue;
      let targetSlug: string | null = null;
      if (href.startsWith('/blog/')) {
        targetSlug = href.slice('/blog/'.length);
      } else if (/^\/[a-z0-9-]+$/i.test(href)) {
        targetSlug = href.slice(1).toLowerCase();
      }
      if (targetSlug && inboundCountBySlug.has(targetSlug)) {
        inboundCountBySlug.set(
          targetSlug,
          (inboundCountBySlug.get(targetSlug) ?? 0) + 1
        );
      }
    }
  }

  const orphanArticles: SitewideSeoAuditReport['orphanArticles'] = [];
  for (const a of published) {
    const inbound = inboundCountBySlug.get(a.slug.toLowerCase()) ?? 0;
    if (inbound === 0) {
      orphanArticles.push({
        id: a.id,
        slug: a.slug,
        title: a.title,
        inboundLinkCount: inbound,
      });
    }
  }

  const keywordBuckets = new Map<string, Array<{ title: string; path: string }>>();
  const titleBuckets = new Map<string, Array<{ title: string; path: string }>>();
  const descBuckets = new Map<string, Array<{ title: string; path: string }>>();

  const addBucket = (
    map: Map<string, Array<{ title: string; path: string }>>,
    rawKey: string | undefined | null,
    entry: { title: string; path: string }
  ) => {
    const key = (rawKey ?? '').trim().toLowerCase();
    if (!key) return;
    const list = map.get(key) ?? [];
    list.push(entry);
    map.set(key, list);
  };

  for (const a of published) {
    const resEntry = { title: a.title, path: `/blog/${a.slug}` };
    addBucket(keywordBuckets, a.seoFocusKeyword, resEntry);
    addBucket(titleBuckets, a.seoTitle || a.title, resEntry);
    addBucket(descBuckets, a.seoDescription || a.excerpt, resEntry);
  }

  const cannibalizedKeywords = Array.from(keywordBuckets.entries())
    .filter(([, list]) => list.length > 1)
    .map(([keyword, resources]) => ({ keyword, resources }));

  const duplicateTitles = Array.from(titleBuckets.entries())
    .filter(([, list]) => list.length > 1)
    .map(([seoTitle, resources]) => ({ seoTitle, resources }));

  const duplicateDescriptions = Array.from(descBuckets.entries())
    .filter(([, list]) => list.length > 1)
    .map(([seoDescription, resources]) => ({ seoDescription, resources }));

  const missingAltImages: SitewideSeoAuditReport['missingAltImages'] = [];
  for (const a of published) {
    const imgTags = a.contentHtml.match(/<img\b[^>]*>/gi) ?? [];
    for (const tag of imgTags) {
      const altMatch = tag.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const altVal = (altMatch?.[1] ?? altMatch?.[2] ?? '').trim();
      if (!altVal) {
        missingAltImages.push({
          source: 'article',
          title: a.title,
          path: `/blog/${a.slug}`,
        });
        break;
      }
    }
  }

  const thinArticles = published.filter((a) => a.wordCount < 300);
  const noindexPublished = published.filter((a) =>
    isNoindexDirective(a.robots)
  );

  const issues: SitewideSeoAuditIssue[] = [];
  for (const orph of orphanArticles) {
    issues.push({
      severity: 'warning',
      category: 'orphan',
      title: `Orphan Article: ${orph.title}`,
      resourcePath: `/blog/${orph.slug}`,
      details: 'Has 0 inbound internal links from other published articles.',
    });
  }
  for (const can of cannibalizedKeywords) {
    issues.push({
      severity: 'error',
      category: 'cannibalization',
      title: `Keyword Cannibalization: "${can.keyword}"`,
      resourcePath: can.resources.map((r) => r.path).join(', '),
      details: `${can.resources.length} pages share the identical focus keyword "${can.keyword}".`,
    });
  }
  for (const dup of duplicateTitles) {
    issues.push({
      severity: 'warning',
      category: 'duplicate_title',
      title: 'Duplicate SEO Title',
      resourcePath: dup.resources.map((r) => r.path).join(', '),
      details: `${dup.resources.length} pages share the title "${dup.seoTitle}".`,
    });
  }
  for (const dup of duplicateDescriptions) {
    issues.push({
      severity: 'warning',
      category: 'duplicate_description',
      title: 'Duplicate Meta Description',
      resourcePath: dup.resources.map((r) => r.path).join(', '),
      details: `${dup.resources.length} pages share an identical meta description.`,
    });
  }
  for (const miss of missingAltImages.slice(0, 25)) {
    issues.push({
      severity: 'warning',
      category: 'missing_alt',
      title: `Missing Image Alt Text: ${miss.title}`,
      resourcePath: miss.path,
      details: 'Found image without descriptive alt text in article body.',
    });
  }
  for (const thin of thinArticles) {
    issues.push({
      severity: 'info',
      category: 'thin_content',
      title: `Thin Content (${thin.wordCount} words): ${thin.title}`,
      resourcePath: `/blog/${thin.slug}`,
      details: 'Expand above 300 words for stronger editorial depth.',
    });
  }
  for (const ni of noindexPublished) {
    issues.push({
      severity: 'info',
      category: 'noindex',
      title: `Published Article Marked noindex: ${ni.title}`,
      resourcePath: `/blog/${ni.slug}`,
      details: `Excluded from smart /sitemap.xml because robots="${ni.robots}".`,
    });
  }

  let penalty = 0;
  penalty += Math.min(24, cannibalizedKeywords.length * 8);
  penalty += Math.min(20, orphanArticles.length * 5);
  penalty += Math.min(18, duplicateTitles.length * 6);
  penalty += Math.min(12, duplicateDescriptions.length * 4);
  penalty += Math.min(16, missingAltImages.length * 2);
  penalty += Math.min(10, thinArticles.length * 3);
  const siteHealthScore = Math.max(0, Math.min(100, 100 - penalty));

  return {
    siteHealthScore,
    summary: {
      publishedArticlesCount: published.length,
      orphanArticlesCount: orphanArticles.length,
      cannibalizedKeywordsCount: cannibalizedKeywords.length,
      duplicateTitlesCount: duplicateTitles.length,
      duplicateDescriptionsCount: duplicateDescriptions.length,
      missingAltImagesCount: missingAltImages.length,
      thinArticlesCount: thinArticles.length,
      noindexPublishedCount: noindexPublished.length,
    },
    orphanArticles,
    cannibalizedKeywords,
    duplicateTitles,
    duplicateDescriptions,
    missingAltImages,
    issues,
  };
}

function escapeRegexLiteral(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const STATIC_INTERNAL_LINK_ROUTES: ReadonlyArray<{
  term: string;
  targetUrl: string;
  targetTitle: string;
}> = [
  { term: 'Agent Labs', targetUrl: '/agents', targetTitle: 'GPTX.VIP Agent Labs Catalog' },
  { term: 'Agent Workspace', targetUrl: '/workspace', targetTitle: 'Interactive Agent Workspace' },
  { term: 'Case Studies', targetUrl: '/resources/usecases', targetTitle: 'Enterprise Case Studies' },
  { term: 'Code Concepts', targetUrl: '/code_concepts/general', targetTitle: 'Interactive Code Concepts' },
  { term: 'Field Guides', targetUrl: '/guide', targetTitle: 'Engineering Field Guides' },
];

export function suggestInternalLinksForArticlePure(input: {
  targetArticle: BlogArticleDto;
  allArticles: BlogArticleDto[];
  maxSuggestions?: number;
}): InternalLinkSuggestion[] {
  const maxSuggestions = Math.max(1, Math.min(25, input.maxSuggestions ?? 12));
  const alreadyLinked = new Set(
    extractInternalHrefsFromHtml(input.targetArticle.contentHtml)
  );
  const selfPath = `/blog/${input.targetArticle.slug.toLowerCase()}`;

  const linkableHtml = input.targetArticle.contentHtml
    .replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, ' ')
    .replace(/<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>/gi, ' ')
    .replace(/<(pre|code)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');
  const bodyText = stripHtmlToText(linkableHtml);
  if (!bodyText) return [];

  interface Candidate {
    term: string;
    targetUrl: string;
    targetTitle: string;
    targetKind: 'article' | 'route';
    priority: number;
  }

  const candidates: Candidate[] = [];

  for (const route of STATIC_INTERNAL_LINK_ROUTES) {
    if (alreadyLinked.has(route.targetUrl)) continue;
    candidates.push({
      term: route.term,
      targetUrl: route.targetUrl,
      targetTitle: route.targetTitle,
      targetKind: 'route',
      priority: 82,
    });
  }

  for (const other of input.allArticles) {
    if (other.id === input.targetArticle.id || other.status !== 'published') {
      continue;
    }
    const targetSlug = other.slug.toLowerCase();
    const targetUrl = `/blog/${targetSlug}`;
    if (
      targetUrl === selfPath ||
      alreadyLinked.has(targetUrl) ||
      alreadyLinked.has(`/${targetSlug}`)
    ) {
      continue;
    }

    if (other.seoFocusKeyword && other.seoFocusKeyword.trim().length >= 4) {
      candidates.push({
        term: other.seoFocusKeyword.trim(),
        targetUrl,
        targetTitle: other.title,
        targetKind: 'article',
        priority: 95,
      });
    }
    if (other.title && other.title.trim().length >= 6) {
      candidates.push({
        term: other.title.trim(),
        targetUrl,
        targetTitle: other.title,
        targetKind: 'article',
        priority: 70,
      });
    }
  }

  candidates.sort(
    (a, b) => b.priority - a.priority || b.term.length - a.term.length
  );

  const suggestions: InternalLinkSuggestion[] = [];
  const usedUrls = new Set<string>();

  for (const cand of candidates) {
    if (suggestions.length >= maxSuggestions) break;
    if (usedUrls.has(cand.targetUrl)) continue;
    const regex = new RegExp(`\\b${escapeRegexLiteral(cand.term)}\\b`, 'i');
    const match = regex.exec(bodyText);
    if (!match) continue;

    const start = Math.max(0, match.index - 40);
    const end = Math.min(bodyText.length, match.index + match[0].length + 55);
    const snippet =
      (start > 0 ? '…' : '') +
      bodyText.slice(start, end).trim() +
      (end < bodyText.length ? '…' : '');

    usedUrls.add(cand.targetUrl);
    suggestions.push({
      anchorText: match[0],
      targetUrl: cand.targetUrl,
      targetTitle: cand.targetTitle,
      targetKind: cand.targetKind,
      contextSnippet: snippet,
    });
  }

  return suggestions;
}
