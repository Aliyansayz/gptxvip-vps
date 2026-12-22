/**
 * Pure TypeScript contracts and JSON-LD builders for:
 *   1. Cloudflare R2 Media Gallery & Media Collections
 *   2. PromptPlum-style AI Photo Editing Prompt Catalog (`/catalog`)
 *
 * Shared cleanly between the Vite SPA (`src/`) and Cloudflare Workers CMS (`src/cms/`).
 */

export const NO_COLLECTION_FILTER = '__uncategorized__';

export function normalizeCatalogSlug(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s_-]+/g, '-')
    .replace(/[\s_]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

// ============================================================================
// Cloudflare R2 Media Gallery & Collections
// ============================================================================

export interface CmsMediaCollectionDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  color: string;
  itemCount: number;
  sourceType: 'admin_ui' | 'mcp_agent' | 'app_builtin';
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CmsMediaAssetDto {
  id: string;
  objectKey: string;
  publicUrl: string;
  filename: string;
  originalFilename: string;
  mimeType: string;
  originalMimeType: string;
  convertedToWebp: boolean;
  byteSize: number;
  originalByteSize: number;
  width: number | null;
  height: number | null;
  altText: string;
  caption: string;
  tags: string[];
  collectionId: string | null;
  conversionMethod: string;
  sourceType: 'admin_ui' | 'mcp_agent';
  uploadedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface R2StorageStatsDto {
  r2Bound: boolean;
  totalAssets: number;
  totalBytes: number;
  totalOriginalBytes: number;
  savedBytes: number;
  webpCount: number;
}

// ============================================================================
// PromptPlum-style Prompt Catalog (`/catalog`)
// ============================================================================

export type PromptStatus = 'draft' | 'published' | 'archived';

export interface PromptCategoryDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  badgeText: string;
  accentColor: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  sortOrder: number;
  featured: boolean;
  status: PromptStatus;
  promptCount?: number;
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeywords: string[];
  canonicalUrl: string | null;
  ogImageUrl: string | null;
  robots: string;
  sourceType: 'admin_ui' | 'mcp_agent' | 'app_builtin';
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PromptCategoryInput {
  slug?: string;
  name: string;
  description?: string;
  badgeText?: string;
  accentColor?: string;
  coverImageUrl?: string | null;
  coverImageAlt?: string | null;
  sortOrder?: number;
  featured?: boolean;
  status?: PromptStatus;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoKeywords?: string[];
  canonicalUrl?: string | null;
  ogImageUrl?: string | null;
  robots?: string;
}

export type PromptCatalogPromptType =
  | 'identity-edit'
  | 'before-after'
  | 'style-transform'
  | 'commercial-output'
  | 'typographic-ad'
  | 'seasonal-event'
  | 'model-variant-set'
  | 'workflow-recipe'
  | 'prompt-pack'
  | 'visual-productivity';

export type PromptDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface CatalogFaqItem {
  question: string;
  answer: string;
}

export interface CatalogModelVariant {
  modelSlug: string;
  modelName?: string;
  promptText: string;
  negativePrompt?: string;
  aspectRatio?: string;
  notes?: string;
}

export interface PromptCatalogItemDto {
  id: string;
  categoryId: string;
  categorySlug?: string;
  categoryName?: string;
  slug: string;
  title: string;
  summary: string;
  promptText: string;
  negativePrompt: string;
  modelTags: string[];
  aspectRatio: string;
  previewImageUrl: string | null;
  previewImageAlt: string | null;
  beforeImageUrl: string | null;
  usageNotes: string;
  promptType: PromptCatalogPromptType;
  difficulty: PromptDifficulty;
  requiresUpload: boolean;
  testedAt: string | null;
  testedModelVersion: string;
  authorName: string;
  inputRequirements: string;
  faq: CatalogFaqItem[];
  modelVariants: CatalogModelVariant[];
  useCaseTags: string[];
  styleTags: string[];
  subjectTags: string[];
  occasionTags: string[];
  copyCount: number;
  featured: boolean;
  status: PromptStatus;
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeywords: string[];
  canonicalUrl: string | null;
  ogImageUrl: string | null;
  robots: string;
  sourceType: 'admin_ui' | 'mcp_agent' | 'app_builtin';
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PromptCatalogItemInput {
  categoryId: string;
  slug?: string;
  title: string;
  summary?: string;
  promptText: string;
  negativePrompt?: string;
  modelTags?: string[];
  aspectRatio?: string;
  previewImageUrl?: string | null;
  previewImageAlt?: string | null;
  beforeImageUrl?: string | null;
  usageNotes?: string;
  promptType?: PromptCatalogPromptType;
  difficulty?: PromptDifficulty;
  requiresUpload?: boolean;
  testedAt?: string | null;
  testedModelVersion?: string;
  authorName?: string;
  inputRequirements?: string;
  faq?: CatalogFaqItem[];
  modelVariants?: CatalogModelVariant[];
  useCaseTags?: string[];
  styleTags?: string[];
  subjectTags?: string[];
  occasionTags?: string[];
  featured?: boolean;
  status?: PromptStatus;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoKeywords?: string[];
  canonicalUrl?: string | null;
  ogImageUrl?: string | null;
  robots?: string;
}

export interface PromptPackDto {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  badgeText: string;
  accentColor: string;
  status: PromptStatus;
  featured: boolean;
  sortOrder: number;
  promptCount?: number;
  promptSlugs: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeywords: string[];
  canonicalUrl: string | null;
  ogImageUrl: string | null;
  robots: string;
  sourceType: 'admin_ui' | 'mcp_agent' | 'app_builtin';
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PromptPackInput {
  slug?: string;
  title: string;
  summary?: string;
  description?: string;
  coverImageUrl?: string | null;
  coverImageAlt?: string | null;
  badgeText?: string;
  accentColor?: string;
  status?: PromptStatus;
  featured?: boolean;
  sortOrder?: number;
  promptSlugs?: string[];
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoKeywords?: string[];
  canonicalUrl?: string | null;
  ogImageUrl?: string | null;
  robots?: string;
}

export interface CatalogSeoAuditSummaryDto {
  overallScore: number;
  categoriesAudited: number;
  promptsAudited: number;
  issues: Array<{
    kind: 'category' | 'prompt';
    id: string;
    slug: string;
    title: string;
    status: PromptStatus;
    score: number;
    missingFields: string[];
  }>;
}

function toAbsoluteUrl(origin: string, maybeUrl: string | null | undefined): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const raw = (maybeUrl || '').trim();
  if (!raw) return `${cleanOrigin}/images/og-preview.png`;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `${cleanOrigin}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

export function buildCatalogIndexJsonLd(
  origin: string,
  categories: PromptCategoryDto[]
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'GPTX.VIP AI Photo Editing Prompt Libraries',
    description:
      'Browse curated, one-click copy AI photo editing prompts for ChatGPT, Gemini, Midjourney, and Nano Banana.',
    url: `${cleanOrigin}/catalog`,
    hasPart: categories
      .filter((c) => c.status === 'published')
      .map((cat) => ({
        '@type': 'CollectionPage',
        name: cat.seoTitle || cat.name,
        description: cat.seoDescription || cat.description,
        url: cat.canonicalUrl || `${cleanOrigin}/catalog/${cat.slug}`,
      })),
  };
}

export function buildCatalogCategoryJsonLd(
  origin: string,
  category: PromptCategoryDto,
  prompts: PromptCatalogItemDto[]
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: category.seoTitle || `${category.name} — AI Prompt Library`,
    description: category.seoDescription || category.description,
    url: category.canonicalUrl || `${cleanOrigin}/catalog/${category.slug}`,
    image: toAbsoluteUrl(cleanOrigin, category.ogImageUrl || category.coverImageUrl),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: prompts.length,
      itemListElement: prompts.map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: p.title,
        url: `${cleanOrigin}/catalog/${category.slug}/${p.slug}`,
      })),
    },
  };
}

export function buildCatalogPromptJsonLd(
  origin: string,
  category: PromptCategoryDto,
  prompt: PromptCatalogItemDto
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: prompt.seoTitle || prompt.title,
    headline: prompt.seoTitle || prompt.title,
    description: prompt.seoDescription || prompt.summary,
    url:
      prompt.canonicalUrl ||
      `${cleanOrigin}/catalog/${category.slug}/${prompt.slug}`,
    image: toAbsoluteUrl(
      cleanOrigin,
      prompt.ogImageUrl || prompt.previewImageUrl || category.coverImageUrl
    ),
    keywords: Array.from(
      new Set([...(prompt.seoKeywords ?? []), ...(prompt.modelTags ?? [])])
    ).join(', '),
    genre: category.name,
    isPartOf: {
      '@type': 'CollectionPage',
      name: category.name,
      url: `${cleanOrigin}/catalog/${category.slug}`,
    },
    dateCreated: prompt.createdAt,
    dateModified: prompt.updatedAt,
  };
}
