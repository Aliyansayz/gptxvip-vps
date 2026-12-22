import { Hono, type Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { drizzle } from 'drizzle-orm/d1';
import { and, desc, eq, ne } from 'drizzle-orm';
import type { CmsWorkerEnv, CmsWorkerVariables } from '../env';
import { blogPosts } from '../db/schema';
import { serializeBlogRow } from '../utils/htmlSanitizer';
import {
  buildArticleJsonLd,
  type BlogArticleDto,
} from '../../../shared/cmsPluginContracts';
import {
  buildBreadcrumbListNode,
  buildFaqPageNode,
  extractFaqItemsFromHtml,
} from '../../../shared/seoSuiteContracts';
import { promoteDueScheduledArticles } from '../services/svgAndMcpService';
import {
  getSeoSuiteSettings,
  record404Hit,
} from '../services/seoSuiteService';
import {
  escapeHtml,
  fetchSpaShell,
  renderSpaDocument,
} from '../services/spaHtmlRenderer';

type CmsContext = Context<{
  Bindings: CmsWorkerEnv;
  Variables: CmsWorkerVariables;
}>;

const HTML_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';

function resolveOrigin(c: CmsContext): string {
  const url = new URL(c.req.url);
  return (c.env?.APP_ORIGIN || url.origin).replace(/\/+$/, '');
}

function safeDecodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function toAbsoluteUrl(origin: string, maybeUrl: string | null | undefined): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const raw = (maybeUrl || '').trim();
  if (!raw) return `${cleanOrigin}/images/og-preview.png`;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `${cleanOrigin}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function formatIsoDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

function cleanArticleBodyHtml(html: string): string {
  return String(html || '')
    .replace(/\{\{\s*(?:svg|widget)\s*:[^}]+\}\}/gi, '')
    .replace(/\[\s*(?:svg|widget)\s*:[^\]]+\]/gi, '')
    .trim();
}

function permanentRedirect(c: CmsContext, target: string) {
  c.header('Cache-Control', 'public, max-age=3600');
  return c.redirect(target, 301);
}

async function passThroughAssetsOr503(c: CmsContext) {
  if (c.env?.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.text('Blog is temporarily unavailable.', 503);
}

async function respondHtml(
  c: CmsContext,
  opts: {
    status?: number;
    seo: {
      title: string;
      description?: string | null;
      canonicalUrl?: string | null;
      robots?: string | null;
      keywords?: string[] | null;
      imageUrl?: string | null;
      imageAlt?: string | null;
      ogType?: 'website' | 'article';
      siteName?: string;
      jsonLd?: unknown | null;
    };
    bodyHtml: string;
    cacheControl?: string;
  }
) {
  const status = opts.status ?? 200;
  const shell = await fetchSpaShell(c);
  const html = renderSpaDocument(shell, {
    seo: opts.seo,
    bodyHtml: opts.bodyHtml,
  });
  c.header('Content-Type', 'text/html; charset=utf-8');
  c.header(
    'Cache-Control',
    opts.cacheControl ?? (status === 200 ? HTML_CACHE_CONTROL : 'no-store')
  );
  if (status >= 400) {
    c.header('X-Robots-Tag', 'noindex, nofollow');
  }
  return c.body(html, status as ContentfulStatusCode);
}

function renderArticleList(articles: BlogArticleDto[]): string {
  if (articles.length === 0) {
    return '<p>No articles published yet.</p>';
  }
  return `<ul class="blog-article-list">${articles
    .map((article) => {
      const href = `/blog/${encodeURIComponent(article.slug)}`;
      const date = formatIsoDate(
        article.publishedAt || article.createdAt
      );
      const image = article.coverImageUrl
        ? `<img src="${escapeHtml(article.coverImageUrl)}" alt="${escapeHtml(
            article.coverImageAlt || article.title
          )}" loading="lazy" decoding="async" />`
        : '';
      return `<li><article>${image}<h3><a href="${escapeHtml(
        href
      )}">${escapeHtml(article.title)}</a></h3><p>${escapeHtml(
        article.excerpt || article.subtitle
      )}</p><p>${escapeHtml(article.category)} · ${escapeHtml(
        article.authorName
      )}${date ? ` · <time datetime="${escapeHtml(date)}">${escapeHtml(date)}</time>` : ''} · ${
        article.readingTimeMinutes
      } min read</p></article></li>`;
    })
    .join('')}</ul>`;
}

function renderBlogIndexBody(
  articles: BlogArticleDto[],
  siteName: string
): string {
  return `<main>
  <header>
    <h1>AI Photo Editing &amp; Prompt Engineering Blog</h1>
    <p>Guides, prompt breakdowns, and before/after workflows for ChatGPT, Gemini, Nano Banana, and AI photo editing — written by the ${escapeHtml(
      siteName
    )} team.</p>
    <p><a href="/catalog">Browse the AI photo editing prompt catalog</a></p>
  </header>
  <section aria-labelledby="blog-latest-heading">
    <h2 id="blog-latest-heading">Latest articles (${articles.length})</h2>
    ${renderArticleList(articles)}
  </section>
</main>`;
}

function renderBlogArticleBody(params: {
  article: BlogArticleDto;
  related: BlogArticleDto[];
  siteName: string;
}): string {
  const { article, related, siteName } = params;
  const date = formatIsoDate(article.publishedAt || article.createdAt);
  const image = article.coverImageUrl
    ? `<img src="${escapeHtml(article.coverImageUrl)}" alt="${escapeHtml(
        article.coverImageAlt || article.title
      )}" loading="eager" decoding="async" />`
    : '';
  const body = cleanArticleBodyHtml(article.contentHtml);
  return `<main>
  <nav aria-label="Breadcrumb"><ol>
    <li><a href="/">${escapeHtml(siteName)}</a></li>
    <li><a href="/blog">Blog</a></li>
    <li><span aria-current="page">${escapeHtml(article.title)}</span></li>
  </ol></nav>
  <article>
    <header>
      <p><a href="/blog">${escapeHtml(article.category || 'Blog')}</a></p>
      <h1>${escapeHtml(article.title)}</h1>
      ${article.subtitle ? `<p>${escapeHtml(article.subtitle)}</p>` : ''}
      ${image}
      <p>By ${escapeHtml(article.authorName)}${
        date
          ? ` · <time datetime="${escapeHtml(date)}">${escapeHtml(date)}</time>`
          : ''
      } · ${article.readingTimeMinutes} min read</p>
    </header>
    <div class="blog-article-content">${body}</div>
    ${
      related.length > 0
        ? `<section aria-labelledby="blog-related-heading"><h2 id="blog-related-heading">Related articles</h2>${renderArticleList(
            related
          )}</section>`
        : ''
    }
    <nav aria-label="Blog navigation">
      <p><a href="/blog">All articles</a> · <a href="/catalog">AI photo editing prompt catalog</a></p>
    </nav>
  </article>
</main>`;
}

function renderBlogNotFoundBody(articles: BlogArticleDto[]): string {
  return `<main>
  <h1>Article not found</h1>
  <p>The article you requested does not exist or has been unpublished. Browse the GPTX.VIP blog for AI photo editing guides and prompt breakdowns.</p>
  <p><a href="/blog">Back to all articles</a></p>
  ${
    articles.length > 0
      ? `<section aria-labelledby="blog-more-heading"><h2 id="blog-more-heading">Latest articles</h2>${renderArticleList(
          articles.slice(0, 5)
        )}</section>`
      : ''
  }
</main>`;
}

async function loadPublishedArticles(
  db: D1Database
): Promise<BlogArticleDto[]> {
  const rows = await drizzle(db)
    .select()
    .from(blogPosts)
    .where(eq(blogPosts.status, 'published'))
    .orderBy(
      desc(blogPosts.featured),
      desc(blogPosts.publishedAt),
      desc(blogPosts.createdAt)
    )
    .limit(100);
  return rows.map(serializeBlogRow);
}

async function handleBlogPage(c: CmsContext) {
  const url = new URL(c.req.url);
  const origin = resolveOrigin(c);
  if (!c.env?.DB) return passThroughAssetsOr503(c);

  await promoteDueScheduledArticles(c.env.DB);

  const settings = await getSeoSuiteSettings(c.env.DB);
  const siteName = settings.siteName || 'GPTX.VIP';
  const rawSegments = url.pathname.split('/').filter(Boolean);

  // /blog or /blog/ → canonical /blog
  if (rawSegments.length === 1) {
    if (url.pathname !== '/blog') {
      return permanentRedirect(c, `/blog${url.search}`);
    }
    const articles = await loadPublishedArticles(c.env.DB);
    const title = `AI Photo Editing & Prompt Engineering Blog | ${siteName}`;
    const description =
      'Guides, prompt breakdowns, and before/after workflows for ChatGPT, Gemini, Nano Banana, and AI photo editing.';
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      name: `${siteName} Blog`,
      description,
      url: `${origin}/blog`,
      inLanguage: 'en-US',
      blogPost: articles.map((article) => ({
        '@type': 'BlogPosting',
        headline: article.seoTitle || article.title,
        description:
          article.seoDescription || article.excerpt || article.subtitle,
        url: article.canonicalUrl || `${origin}/blog/${article.slug}`,
        datePublished: article.publishedAt || article.createdAt,
        dateModified: article.updatedAt || article.publishedAt || article.createdAt,
        author: {
          '@type': 'Person',
          name: article.authorName,
        },
      })),
    };
    return respondHtml(c, {
      seo: {
        title,
        description,
        canonicalUrl: `${origin}/blog`,
        robots: 'index, follow, max-image-preview:large',
        keywords: [
          'ai photo editing blog',
          'prompt engineering guides',
          'chatgpt photo editing prompts',
          'gemini photo prompts',
          'nano banana prompts',
        ],
        imageUrl: `${origin}/images/og-preview.png`,
        imageAlt: `${siteName} Blog`,
        ogType: 'website',
        siteName,
        jsonLd,
      },
      bodyHtml: renderBlogIndexBody(articles, siteName),
    });
  }

  const rawSlug = rawSegments[1];
  const slug = safeDecodeSegment(rawSlug).trim().toLowerCase();
  if (rawSegments.length > 2 || !slug) {
    const articles = await loadPublishedArticles(c.env.DB);
    if (settings.monitor404Enabled) {
      await record404Hit(
        c.env.DB,
        url.pathname,
        c.req.header('referer') ?? '',
        c.req.header('user-agent') ?? ''
      ).catch(() => {});
    }
    return respondHtml(c, {
      status: 404,
      seo: {
        title: `Article Not Found — ${siteName}`,
        description:
          'The article you requested could not be found. Browse the GPTX.VIP blog for AI photo editing guides and prompt breakdowns.',
        canonicalUrl: null,
        robots: 'noindex, nofollow',
        siteName,
        jsonLd: null,
      },
      bodyHtml: renderBlogNotFoundBody(articles),
    });
  }

  const db = drizzle(c.env.DB);
  const rows = await db
    .select()
    .from(blogPosts)
    .where(and(eq(blogPosts.slug, slug), eq(blogPosts.status, 'published')))
    .limit(1);
  const row = rows[0];
  if (!row) {
    const articles = await loadPublishedArticles(c.env.DB);
    if (settings.monitor404Enabled) {
      await record404Hit(
        c.env.DB,
        url.pathname,
        c.req.header('referer') ?? '',
        c.req.header('user-agent') ?? ''
      ).catch(() => {});
    }
    return respondHtml(c, {
      status: 404,
      seo: {
        title: `Article Not Found — ${siteName}`,
        description:
          'The article you requested could not be found. Browse the GPTX.VIP blog for AI photo editing guides and prompt breakdowns.',
        canonicalUrl: null,
        robots: 'noindex, nofollow',
        siteName,
        jsonLd: null,
      },
      bodyHtml: renderBlogNotFoundBody(articles),
    });
  }

  const article = serializeBlogRow(row);
  const canonicalPath = `/blog/${article.slug}`;
  if (url.pathname !== canonicalPath) {
    return permanentRedirect(c, `${canonicalPath}${url.search}`);
  }

  const articleSchema = buildArticleJsonLd(article, origin);
  const graphNodes: Record<string, unknown>[] = [articleSchema];
  if (settings.enabled && settings.schemaBreadcrumbsEnabled) {
    graphNodes.push(
      buildBreadcrumbListNode([
        { name: siteName, url: `${origin}/` },
        { name: 'Blog', url: `${origin}/blog` },
        { name: article.title, url: `${origin}${canonicalPath}` },
      ])
    );
  }
  if (settings.enabled && settings.schemaFaqAutoExtract) {
    const faqItems = extractFaqItemsFromHtml(article.contentHtml);
    if (faqItems.length > 0) graphNodes.push(buildFaqPageNode(faqItems));
  }
  const jsonLd =
    graphNodes.length === 1
      ? articleSchema
      : { '@context': 'https://schema.org', '@graph': graphNodes };

  const relatedRows = await db
    .select()
    .from(blogPosts)
    .where(and(eq(blogPosts.status, 'published'), ne(blogPosts.id, row.id)))
    .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.createdAt))
    .limit(12);
  const serializedRelated = relatedRows.map(serializeBlogRow);
  const sameCategory = serializedRelated.filter(
    (r) => r.category.toLowerCase() === article.category.toLowerCase()
  );
  const others = serializedRelated.filter(
    (r) => r.category.toLowerCase() !== article.category.toLowerCase()
  );
  const related = [...sameCategory, ...others].slice(0, 3);

  const baseTitle = article.seoTitle || article.title;
  const title = /gptx\.vip/i.test(baseTitle)
    ? baseTitle
    : `${baseTitle} | ${siteName} Blog`;
  const description =
    article.seoDescription ||
    article.excerpt ||
    article.subtitle ||
    article.title;
  const keywords = Array.from(
    new Set([...(article.seoTags ?? []), ...(article.tags ?? [])])
  ).filter(Boolean);
  const imageAlt = article.coverImageAlt || article.title;

  return respondHtml(c, {
    seo: {
      title,
      description,
      canonicalUrl: article.canonicalUrl || `${origin}${canonicalPath}`,
      robots: article.robots || 'index, follow',
      keywords,
      imageUrl: toAbsoluteUrl(
        origin,
        article.ogImageUrl || article.coverImageUrl
      ),
      imageAlt,
      ogType: 'article',
      siteName,
      jsonLd,
    },
    bodyHtml: renderBlogArticleBody({ article, related, siteName }),
  });
}

export function createBlogSeoRoutes() {
  const routes = new Hono<{
    Bindings: CmsWorkerEnv;
    Variables: CmsWorkerVariables;
  }>();
  routes.on(['GET', 'HEAD'], '/blog', handleBlogPage);
  routes.on(['GET', 'HEAD'], '/blog/*', handleBlogPage);
  return routes;
}
