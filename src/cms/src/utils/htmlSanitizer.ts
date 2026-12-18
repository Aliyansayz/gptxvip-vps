import type {
  BlogArticleDto,
  BlogArticleSchemaType,
  BlogArticleTwitterCard,
  BlogPostStatus,
} from '../../../shared/cmsContracts';
import {
  extractEmbeddedSvgIds,
  listHybridWidgetShortcodes,
  sanitizeCmsHtml,
} from '../../../shared/cmsPluginContracts';

/**
 * Lightweight Worker-safe HTML sanitizer for WYSIWYG blog articles.
 * Removes executable tags, inline event handlers, and javascript:/data: URLs
 * while preserving rich editorial markup, SVG visual shortcodes, and Hybrid Widget wrappers.
 */
export function sanitizeArticleHtml(rawHtml: string): string {
  return sanitizeCmsHtml(rawHtml);
}

function parseJsonStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (t): t is string => typeof t === 'string' && t.trim().length > 0
      );
    }
  } catch {
    // ignore malformed json
  }
  return [];
}

export function serializeBlogRow(row: {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  contentHtml: string;
  contentJson: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  category: string;
  tagsJson: string;
  authorName: string;
  authorAvatarUrl: string | null;
  authorBio: string | null;
  status: string;
  featured: number;
  readingTimeMinutes: number;
  wordCount: number;
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  scheduledAt?: string | null;
  seoFocusKeyword?: string | null;
  seoTagsJson?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImageUrl?: string | null;
  twitterCard?: string | null;
  robots?: string | null;
  schemaType?: string | null;
  seoScore?: number | null;
  embeddedSvgIdsJson?: string | null;
  embeddedWidgetIdsJson?: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}): BlogArticleDto {
  const tags = parseJsonStringArray(row.tagsJson);
  const seoTags = parseJsonStringArray(row.seoTagsJson);
  const storedSvgIds = parseJsonStringArray(row.embeddedSvgIdsJson);
  const storedWidgetIds = parseJsonStringArray(row.embeddedWidgetIdsJson);

  const embeddedSvgIds =
    storedSvgIds.length > 0
      ? storedSvgIds
      : extractEmbeddedSvgIds(row.contentHtml);
  const embeddedWidgetIds =
    storedWidgetIds.length > 0
      ? storedWidgetIds
      : listHybridWidgetShortcodes(row.contentHtml);

  const schemaType: BlogArticleSchemaType =
    row.schemaType === 'Article' ||
    row.schemaType === 'BlogPosting' ||
    row.schemaType === 'NewsArticle'
      ? row.schemaType
      : 'TechArticle';

  const twitterCard: BlogArticleTwitterCard =
    row.twitterCard === 'summary' ? 'summary' : 'summary_large_image';

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    excerpt: row.excerpt,
    contentHtml: row.contentHtml,
    contentJson: row.contentJson,
    coverImageUrl: row.coverImageUrl,
    coverImageAlt: row.coverImageAlt,
    category: row.category,
    tags,
    authorName: row.authorName,
    authorAvatarUrl: row.authorAvatarUrl,
    authorBio: row.authorBio,
    status: row.status as BlogPostStatus,
    featured: row.featured === 1,
    readingTimeMinutes: row.readingTimeMinutes,
    wordCount: row.wordCount,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    canonicalUrl: row.canonicalUrl,
    scheduledAt: row.scheduledAt ?? null,
    seoFocusKeyword: row.seoFocusKeyword ?? '',
    seoTags,
    ogTitle: row.ogTitle ?? null,
    ogDescription: row.ogDescription ?? null,
    ogImageUrl: row.ogImageUrl ?? null,
    twitterCard,
    robots: row.robots || 'index, follow',
    schemaType,
    seoScore: typeof row.seoScore === 'number' ? row.seoScore : 0,
    embeddedSvgIds,
    embeddedWidgetIds,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
