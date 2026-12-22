/**
 * Shared URL architecture, canonical routing and SEO builders for the
 * GPTX.VIP Prompt Catalog (`/catalog`).
 *
 * Used by:
 *  - the Cloudflare Worker edge SEO renderer (per-route HTML, canonical, JSON-LD)
 *  - the public catalog API (model hubs, metadata)
 *  - the React SPA (`src/catalog/PromptCatalogApp.tsx`) for crawlable <a href> links
 *
 * Canonical URL map:
 *   /catalog                                 → catalog index
 *   /catalog/:categorySlug                   → prompt library / category
 *   /catalog/:categorySlug/:promptSlug       → individual prompt (canonical)
 *   /catalog/model/:modelSlug                → model hub (ChatGPT, Gemini, Nano Banana…)
 *   /catalog/new                             → newest prompts
 *   /catalog/trending                        → most copied prompts
 *   /prompts/:promptSlug  (alias, 301)       → /catalog/:categorySlug/:promptSlug
 */

import type {
  PromptCatalogItemDto,
  PromptCategoryDto,
  PromptPackDto,
} from './mediaAndCatalogContracts';
import {
  CATALOG_FACET_HUBS,
  CATALOG_FACET_TYPE_META,
  CATALOG_TOOLS,
  getCatalogFacetHub,
  getCatalogTool,
  isCatalogFacetType,
  isFacetHubIndexable,
  listFacetHubMatches,
  promptMatchesFacetHub,
  type CatalogFacetHubDefinition,
  type CatalogFacetType,
  type CatalogToolDefinition,
} from './catalogFacets';

export type { CatalogFacetHubDefinition, CatalogFacetType, CatalogToolDefinition };

export const CATALOG_ROOT_PATH = '/catalog';

/** First path segments under /catalog that are reserved for hub route types. */
export const CATALOG_RESERVED_SEGMENTS = [
  'model',
  'models',
  'use-case',
  'use-cases',
  'style',
  'styles',
  'subject',
  'subjects',
  'occasion',
  'occasions',
  'packs',
  'pack',
  'new',
  'trending',
] as const;

const RESERVED_SEGMENT_SET = new Set<string>(CATALOG_RESERVED_SEGMENTS);

export function isReservedCatalogSegment(slug: string): boolean {
  return RESERVED_SEGMENT_SET.has(String(slug || '').trim().toLowerCase());
}

// ============================================================================
// Canonical model registry
// ============================================================================

export interface CatalogModelDefinition {
  slug: string;
  name: string;
  /** Case-insensitive model tags / aliases that map to this canonical model. */
  aliases: string[];
  accentColor: string;
  summary: string;
  intro: string;
  seoTitle: (promptCount: number) => string;
  seoDescription: (promptCount: number) => string;
  seoKeywords: string[];
}

export const CATALOG_MODELS: readonly CatalogModelDefinition[] = [
  {
    slug: 'chatgpt',
    name: 'ChatGPT',
    aliases: ['chatgpt', 'chat gpt', 'chat-gpt', 'gpt-4o', 'gpt 4o', 'openai chatgpt'],
    accentColor: '#10a37f',
    summary: 'Identity-locked edits with ChatGPT & GPT Image',
    intro:
      "ChatGPT's image editor (GPT Image) is strongest at identity-locked portraits, studio product packshots, and poster typography when you attach a clear reference photo. Every prompt below is written for ChatGPT photo editing and includes the preservation clause that keeps faces, products, and label text intact.",
    seoTitle: (count) =>
      `ChatGPT Photo Editing Prompts (${count}) — Copy & Paste | GPTX.VIP`,
    seoDescription: (count) =>
      `Copy ${count} tested ChatGPT photo editing prompts for product shots, headshots, cinematic portraits, poster ads, and more. Free one-click copy.`,
    seoKeywords: [
      'chatgpt photo editing prompts',
      'chatgpt photo prompts',
      'chatgpt image editing prompt',
      'gpt image prompts',
      'openai image prompt',
    ],
  },
  {
    slug: 'gemini',
    name: 'Gemini',
    aliases: ['gemini', 'google gemini', 'gemini ai', 'gemini 2.5', 'gemini 3', 'gemini pro'],
    accentColor: '#4285f4',
    summary: 'Photo editing prompts for Google Gemini',
    intro:
      'Google Gemini edits uploaded photos conversationally: describe the new scene, lock the subject identity, and let it relight and restage the image. Use these Gemini photo editing prompts for product photography, cinematic portraits, editorial scenes, and creative transformations, then swap the bracket variables for your own subject.',
    seoTitle: (count) =>
      `Gemini Photo Editing Prompts (${count}) — Copy & Paste | GPTX.VIP`,
    seoDescription: (count) =>
      `Copy ${count} tested Gemini photo editing prompts for product shots, headshots, cinematic portraits, poster ads, and more. Free one-click copy.`,
    seoKeywords: [
      'gemini photo editing prompts',
      'gemini photo prompts',
      'gemini image editing prompt',
      'google gemini picture prompts',
      'gemini ai photo editor',
    ],
  },
  {
    slug: 'nano-banana',
    name: 'Nano Banana',
    aliases: ['nano banana', 'nano-banana', 'nanobanana', 'nano banana pro', 'nano-banana-pro'],
    accentColor: '#facc15',
    summary: 'Reference-photo edits with Nano Banana',
    intro:
      'Nano Banana is built for reference-based editing: attach a photo, keep the subject faithful, and describe the new lighting, set, or style. These Nano Banana prompts cover identity-locked portraits, commercial product photography, bold poster design, and collectible 3D transformations.',
    seoTitle: (count) =>
      `Nano Banana Prompts (${count}) — Copy & Paste | GPTX.VIP`,
    seoDescription: (count) =>
      `Copy ${count} tested Nano Banana prompts for identity-locked portraits, product photography, poster design, and creative 3D visuals. Free one-click copy.`,
    seoKeywords: [
      'nano banana prompts',
      'nano banana photo prompts',
      'nano banana image editing',
      'nano banana pro prompts',
      'free nano banana prompts',
    ],
  },
  {
    slug: 'gpt-image',
    name: 'GPT Image',
    aliases: [
      'gpt image',
      'gpt-image',
      'gpt img-2',
      'gpt img 2',
      'gpt image 1',
      'gpt image 2',
      'gpt-image-1',
      'gpt-image-2',
      'dall-e',
      'dalle',
    ],
    accentColor: '#0ea5e9',
    summary: 'High-fidelity edits & typography with GPT Image',
    intro:
      'GPT Image excels at tight instruction following, legible poster typography, and accurate product label preservation. Use these GPT Image prompts to turn reference photos into studio packshots, advertising posters, headshots, and editorial brand visuals.',
    seoTitle: (count) =>
      `GPT Image Prompts (${count}) — Copy & Paste | GPTX.VIP`,
    seoDescription: (count) =>
      `Copy ${count} tested GPT Image prompts for product photography, posters, headshots, and editorial design. Free one-click copy.`,
    seoKeywords: [
      'gpt image prompts',
      'gpt image 2 prompts',
      'gpt img-2 prompts',
      'openai image prompts',
      'gpt image photo editing',
    ],
  },
  {
    slug: 'midjourney',
    name: 'Midjourney',
    aliases: ['midjourney', 'mj', 'midjourney v6', 'midjourney v7'],
    accentColor: '#6366f1',
    summary: 'Cinematic & editorial photo prompts',
    intro:
      'Midjourney rewards rich photographic language: lens choice, film stock, lighting direction, and color grading. These Midjourney photo prompts translate GPTX studio looks into cinematic portraits, editorial fashion scenes, and stylized product visuals.',
    seoTitle: (count) =>
      `Midjourney Photo Prompts (${count}) — Copy & Paste | GPTX.VIP`,
    seoDescription: (count) =>
      `Copy ${count} tested Midjourney photo prompts for cinematic portraits, product scenes, editorial fashion, and stylized art. Free one-click copy.`,
    seoKeywords: [
      'midjourney photo prompts',
      'midjourney prompts',
      'midjourney portrait prompts',
      'midjourney product photography prompt',
      'cinematic midjourney prompt',
    ],
  },
  {
    slug: 'flux',
    name: 'Flux',
    aliases: ['flux', 'flux 1', 'flux.1', 'flux pro', 'flux schnel', 'flux schnell', 'flux dev'],
    accentColor: '#f97316',
    summary: 'Photoreal product & brand visuals',
    intro:
      'Flux delivers photoreal materials, clean product rendering, and natural skin texture. Use these Flux prompts for commercial product photography, brand mockups, editorial portraits, and high-craft creative visuals.',
    seoTitle: (count) =>
      `Flux Photo Prompts (${count}) — Copy & Paste | GPTX.VIP`,
    seoDescription: (count) =>
      `Copy ${count} tested Flux photo prompts for product photography, brand mockups, cinematic portraits, and editorial visuals. Free one-click copy.`,
    seoKeywords: [
      'flux prompts',
      'flux photo prompts',
      'flux image prompts',
      'flux product photography prompt',
      'flux pro prompts',
    ],
  },
  {
    slug: 'insmind',
    name: 'insMind',
    aliases: ['insmind', 'ins mind'],
    accentColor: '#ec4899',
    summary: 'Poster & ad edits with insMind',
    intro:
      'insMind is an AI image editing suite suited to ad creatives, poster typography, and quick product background swaps. These insMind-compatible prompts pair clean composition instructions with bold headline-ready layouts.',
    seoTitle: (count) =>
      `insMind Photo Prompts (${count}) — Copy & Paste | GPTX.VIP`,
    seoDescription: (count) =>
      `Copy ${count} tested insMind photo editing prompts for product shots, poster design, portraits, and social visuals. Free one-click copy.`,
    seoKeywords: [
      'insmind prompts',
      'insmind photo editing',
      'ai poster prompt',
      'ai ad creative prompt',
    ],
  },
];

const MODEL_BY_SLUG = new Map<string, CatalogModelDefinition>();
const MODEL_BY_ALIAS = new Map<string, CatalogModelDefinition>();

for (const model of CATALOG_MODELS) {
  MODEL_BY_SLUG.set(model.slug, model);
  MODEL_BY_ALIAS.set(model.slug, model);
  MODEL_BY_ALIAS.set(model.name.toLowerCase(), model);
  for (const alias of model.aliases) {
    MODEL_BY_ALIAS.set(alias.trim().toLowerCase(), model);
  }
}

export function getCatalogModelBySlug(
  slugOrAlias: string | null | undefined
): CatalogModelDefinition | null {
  const key = String(slugOrAlias || '').trim().toLowerCase();
  if (!key) return null;
  return MODEL_BY_SLUG.get(key) ?? MODEL_BY_ALIAS.get(key) ?? null;
}

/** Maps a raw model tag (e.g. "GPT IMG-2", "Nano Banana Pro") to its canonical slug. */
export function normalizeCatalogModelSlug(rawTag: string): string | null {
  const key = String(rawTag || '').trim().toLowerCase();
  if (!key) return null;
  return MODEL_BY_ALIAS.get(key)?.slug ?? null;
}

export function resolveModelSlugsForTags(
  tags: string[] | null | undefined
): string[] {
  const slugs = new Set<string>();
  for (const tag of tags ?? []) {
    const slug = normalizeCatalogModelSlug(tag);
    if (slug) slugs.add(slug);
  }
  return Array.from(slugs);
}

export function promptMatchesCatalogModel(
  prompt: Pick<PromptCatalogItemDto, 'modelTags'>,
  modelSlugOrAlias: string | null | undefined
): boolean {
  const model = getCatalogModelBySlug(modelSlugOrAlias);
  if (!model) return false;
  for (const tag of prompt.modelTags ?? []) {
    const matched = normalizeCatalogModelSlug(tag);
    if (matched === model.slug) return true;
  }
  return false;
}

export function listCatalogModelHubs(
  prompts: PromptCatalogItemDto[]
): Array<{ model: CatalogModelDefinition; count: number; prompts: PromptCatalogItemDto[] }> {
  return CATALOG_MODELS.map((model) => {
    const matched = prompts.filter((p) => promptMatchesCatalogModel(p, model.slug));
    return { model, count: matched.length, prompts: matched };
  }).filter((entry) => entry.count > 0);
}

// ============================================================================
// Canonical URL builders
// ============================================================================

export function catalogCategoryPath(categorySlug: string): string {
  return `${CATALOG_ROOT_PATH}/${encodeURIComponent(categorySlug)}`;
}

export function catalogPromptPath(
  categorySlug: string,
  promptSlug: string
): string {
  return `${CATALOG_ROOT_PATH}/${encodeURIComponent(categorySlug)}/${encodeURIComponent(promptSlug)}`;
}

export function catalogPromptPathForPrompt(
  prompt: Pick<PromptCatalogItemDto, 'slug' | 'categorySlug'>
): string {
  return prompt.categorySlug
    ? catalogPromptPath(prompt.categorySlug, prompt.slug)
    : `${CATALOG_ROOT_PATH}/${encodeURIComponent(prompt.slug)}`;
}

export function catalogModelHubPath(modelSlug: string): string {
  return `${CATALOG_ROOT_PATH}/model/${encodeURIComponent(modelSlug)}`;
}

export const CATALOG_NEW_PATH = `${CATALOG_ROOT_PATH}/new`;
export const CATALOG_TRENDING_PATH = `${CATALOG_ROOT_PATH}/trending`;
export const CATALOG_PACKS_ROOT_PATH = `${CATALOG_ROOT_PATH}/packs`;
export const CATALOG_TOOLS_ROOT_PATH = '/tools';

export function catalogFacetHubPath(
  type: CatalogFacetType,
  facetSlug: string
): string {
  const meta = CATALOG_FACET_TYPE_META[type];
  return `${CATALOG_ROOT_PATH}/${meta.canonicalSegment}/${encodeURIComponent(
    facetSlug
  )}`;
}

export function catalogPackPath(packSlug: string): string {
  return `${CATALOG_PACKS_ROOT_PATH}/${encodeURIComponent(packSlug)}`;
}

export function catalogToolPath(toolSlug: string): string {
  return `${CATALOG_TOOLS_ROOT_PATH}/${encodeURIComponent(toolSlug)}`;
}

// ============================================================================
// Route parsing
// ============================================================================

export type CatalogRouteKind =
  | 'index'
  | 'category'
  | 'prompt'
  | 'model'
  | 'new'
  | 'trending'
  | 'facet'
  | 'pack'
  | 'packs'
  | 'tool'
  | 'tools'
  | 'invalid';

export interface CatalogRouteDescriptor {
  kind: CatalogRouteKind;
  categorySlug: string | null;
  promptSlug: string | null;
  modelSlug: string | null;
  facetType?: CatalogFacetType | null;
  facetSlug?: string | null;
  packSlug?: string | null;
  toolSlug?: string | null;
  /** Decoded lower-case path segments after `/catalog`. */
  segments: string[];
}

const EMPTY_ROUTE: CatalogRouteDescriptor = {
  kind: 'invalid',
  categorySlug: null,
  promptSlug: null,
  modelSlug: null,
  segments: [],
};

function safeDecodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw).trim().toLowerCase();
  } catch {
    return raw.trim().toLowerCase();
  }
}

export function resolveFacetTypeSegment(
  rawSegment: string | null | undefined
): CatalogFacetType | null {
  const key = String(rawSegment || '').trim().toLowerCase();
  if (!key) return null;
  if (isCatalogFacetType(key)) return key;
  for (const type of Object.keys(CATALOG_FACET_TYPE_META) as CatalogFacetType[]) {
    const meta = CATALOG_FACET_TYPE_META[type];
    if (meta.pluralSegment === key || meta.canonicalSegment === key) return type;
  }
  return null;
}

/** Parses `/tools` and `/tools/:slug` outside the `/catalog` route space. */
export function parseCatalogToolPath(
  pathname: string
): CatalogRouteDescriptor | null {
  const cleanPath = String(pathname || '').split(/[?#]/, 1)[0] || '';
  const rawSegments = cleanPath.split('/').filter(Boolean);
  if (rawSegments.length === 0 || rawSegments[0].toLowerCase() !== 'tools') {
    return null;
  }
  const segments = rawSegments.slice(1).map(safeDecodeSegment);
  if (segments.some((s) => !s) || segments.length > 1) {
    return { ...EMPTY_ROUTE, segments };
  }
  if (segments.length === 0) {
    return {
      kind: 'tools',
      categorySlug: null,
      promptSlug: null,
      modelSlug: null,
      segments,
    };
  }
  return {
    kind: 'tool',
    categorySlug: null,
    promptSlug: null,
    modelSlug: null,
    toolSlug: segments[0],
    segments,
  };
}

/**
 * Parses any `/catalog...` pathname into a route descriptor. Does not validate
 * DB existence — callers resolve slugs and enforce canonical redirects.
 */
export function parseCatalogRoutePath(pathname: string): CatalogRouteDescriptor {
  const cleanPath = String(pathname || '').split(/[?#]/, 1)[0] || '';
  const rawSegments = cleanPath.split('/').filter(Boolean);
  if (rawSegments.length === 0 || rawSegments[0].toLowerCase() !== 'catalog') {
    return EMPTY_ROUTE;
  }

  const segments = rawSegments.slice(1).map(safeDecodeSegment);
  if (segments.some((s) => !s)) return EMPTY_ROUTE;

  if (segments.length === 0) {
    return {
      kind: 'index',
      categorySlug: null,
      promptSlug: null,
      modelSlug: null,
      segments,
    };
  }

  if (segments[0] === 'model') {
    if (segments.length !== 2) return { ...EMPTY_ROUTE, segments };
    return {
      kind: 'model',
      categorySlug: null,
      promptSlug: null,
      modelSlug: segments[1],
      segments,
    };
  }

  if (segments.length === 1 && segments[0] === 'new') {
    return {
      kind: 'new',
      categorySlug: null,
      promptSlug: null,
      modelSlug: null,
      segments,
    };
  }

  if (segments.length === 1 && segments[0] === 'trending') {
    return {
      kind: 'trending',
      categorySlug: null,
      promptSlug: null,
      modelSlug: null,
      segments,
    };
  }

  // Facet hubs: singular canonical + plural aliases.
  //   /catalog/use-case/:slug  (alias /catalog/use-cases/:slug)
  //   /catalog/style/:slug     (alias /catalog/styles/:slug)
  //   /catalog/subject/:slug   (alias /catalog/subjects/:slug)
  //   /catalog/occasion/:slug  (alias /catalog/occasions/:slug)
  const facetType = resolveFacetTypeSegment(segments[0]);
  if (facetType) {
    if (segments.length !== 2) return { ...EMPTY_ROUTE, segments };
    return {
      kind: 'facet',
      categorySlug: null,
      promptSlug: null,
      modelSlug: null,
      facetType,
      facetSlug: segments[1],
      segments,
    };
  }

  if (segments[0] === 'packs' || segments[0] === 'pack') {
    if (segments.length === 1) {
      return {
        kind: 'packs',
        categorySlug: null,
        promptSlug: null,
        modelSlug: null,
        segments,
      };
    }
    if (segments.length !== 2) return { ...EMPTY_ROUTE, segments };
    return {
      kind: 'pack',
      categorySlug: null,
      promptSlug: null,
      modelSlug: null,
      packSlug: segments[1],
      segments,
    };
  }

  if (RESERVED_SEGMENT_SET.has(segments[0])) {
    return { ...EMPTY_ROUTE, segments };
  }

  if (segments.length === 1) {
    return {
      kind: 'category',
      categorySlug: segments[0],
      promptSlug: null,
      modelSlug: null,
      segments,
    };
  }

  if (segments.length === 2) {
    return {
      kind: 'prompt',
      categorySlug: segments[0],
      promptSlug: segments[1],
      modelSlug: null,
      segments,
    };
  }

  return { ...EMPTY_ROUTE, segments };
}

// ============================================================================
// Prompt sorting helpers (shared by SPA + edge renderer)
// ============================================================================

export function sortPromptsNewest(
  prompts: PromptCatalogItemDto[]
): PromptCatalogItemDto[] {
  return [...prompts].sort((a, b) => {
    const byCreated = b.createdAt.localeCompare(a.createdAt);
    if (byCreated !== 0) return byCreated;
    const byFeatured = Number(b.featured) - Number(a.featured);
    if (byFeatured !== 0) return byFeatured;
    const byCopies = (b.copyCount || 0) - (a.copyCount || 0);
    if (byCopies !== 0) return byCopies;
    const byUpdated = b.updatedAt.localeCompare(a.updatedAt);
    if (byUpdated !== 0) return byUpdated;
    return a.title.localeCompare(b.title);
  });
}

export function sortPromptsTrending(
  prompts: PromptCatalogItemDto[]
): PromptCatalogItemDto[] {
  return [...prompts].sort((a, b) => {
    const byCopies = (b.copyCount || 0) - (a.copyCount || 0);
    if (byCopies !== 0) return byCopies;
    const byFeatured = Number(b.featured) - Number(a.featured);
    if (byFeatured !== 0) return byFeatured;
    const byUpdated = b.updatedAt.localeCompare(a.updatedAt);
    if (byUpdated !== 0) return byUpdated;
    return a.title.localeCompare(b.title);
  });
}

// ============================================================================
// SEO metadata + JSON-LD builders
// ============================================================================

export interface CatalogRouteSeoMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  keywords?: string[];
  imageUrl?: string;
  imageAlt?: string;
  ogType?: 'website' | 'article';
}

export interface CatalogBreadcrumbItem {
  name: string;
  path: string;
}

function toAbsoluteUrl(origin: string, maybeUrl: string | null | undefined): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const raw = (maybeUrl || '').trim();
  if (!raw) return `${cleanOrigin}/images/og-preview.png`;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `${cleanOrigin}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

export function buildCatalogBreadcrumbJsonLd(
  origin: string,
  items: CatalogBreadcrumbItem[]
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${cleanOrigin}${item.path.startsWith('/') ? item.path : `/${item.path}`}`,
    })),
  };
}

export function buildCatalogModelHubSeo(
  origin: string,
  model: CatalogModelDefinition,
  prompts: PromptCatalogItemDto[]
): CatalogRouteSeoMeta {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const count = prompts.length;
  const firstImage =
    prompts.find((p) => p.previewImageUrl)?.previewImageUrl ??
    prompts.find((p) => p.ogImageUrl)?.ogImageUrl ??
    null;
  return {
    title: model.seoTitle(count),
    description: model.seoDescription(count),
    canonicalUrl: `${cleanOrigin}${catalogModelHubPath(model.slug)}`,
    robots: 'index, follow, max-image-preview:large',
    keywords: [...model.seoKeywords, model.name.toLowerCase()],
    imageUrl: toAbsoluteUrl(cleanOrigin, firstImage),
    imageAlt: `${model.name} photo editing prompt examples`,
    ogType: 'website',
  };
}

export function buildCatalogModelHubJsonLd(
  origin: string,
  model: CatalogModelDefinition,
  prompts: PromptCatalogItemDto[]
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const count = prompts.length;
  const firstImage =
    prompts.find((p) => p.previewImageUrl)?.previewImageUrl ??
    prompts.find((p) => p.ogImageUrl)?.ogImageUrl ??
    null;
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: model.seoTitle(count),
    description: model.seoDescription(count),
    url: `${cleanOrigin}${catalogModelHubPath(model.slug)}`,
    image: toAbsoluteUrl(cleanOrigin, firstImage),
    isPartOf: {
      '@type': 'CollectionPage',
      name: 'GPTX.VIP AI Photo Editing Prompt Libraries',
      url: `${cleanOrigin}${CATALOG_ROOT_PATH}`,
    },
    about: {
      '@type': 'SoftwareApplication',
      name: model.name,
      applicationCategory: 'DesignApplication',
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: count,
      itemListElement: prompts.map((prompt, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: prompt.title,
        url: `${cleanOrigin}${catalogPromptPathForPrompt(prompt)}`,
      })),
    },
  };
}

/**
 * Builds a single route-level JSON-LD graph from a primary schema node plus a
 * BreadcrumbList so edge-rendered pages expose complete structured data.
 */
export function combineCatalogJsonLd(
  primary: Record<string, unknown>,
  crumbs?: CatalogBreadcrumbItem[],
  origin?: string
): Record<string, unknown> {
  const { '@context': _context, ...primaryNode } = primary;
  if (!crumbs || crumbs.length === 0 || !origin) {
    return primary;
  }
  const { '@context': _crumbContext, ...breadcrumbNode } = buildCatalogBreadcrumbJsonLd(
    origin,
    crumbs
  );
  return {
    '@context': 'https://schema.org',
    '@graph': [primaryNode, breadcrumbNode],
  };
}

/**
 * Convenience helper for category pages so the edge renderer and API share one
 * canonical + breadcrumb definition.
 */
export function buildCatalogCategoryBreadcrumbs(
  category: PromptCategoryDto
): CatalogBreadcrumbItem[] {
  return [
    { name: 'Home', path: '/' },
    { name: 'Prompt Catalog', path: CATALOG_ROOT_PATH },
    { name: category.name, path: catalogCategoryPath(category.slug) },
  ];
}

export function buildCatalogPromptBreadcrumbs(
  category: PromptCategoryDto,
  prompt: PromptCatalogItemDto
): CatalogBreadcrumbItem[] {
  return [
    ...buildCatalogCategoryBreadcrumbs(category),
    {
      name: prompt.title,
      path: catalogPromptPath(category.slug, prompt.slug),
    },
  ];
}

export function buildCatalogModelBreadcrumbs(
  model: CatalogModelDefinition
): CatalogBreadcrumbItem[] {
  return [
    { name: 'Home', path: '/' },
    { name: 'Prompt Catalog', path: CATALOG_ROOT_PATH },
    { name: `${model.name} prompts`, path: catalogModelHubPath(model.slug) },
  ];
}

export function buildCatalogDiscoveryBreadcrumbs(
  kind: 'new' | 'trending'
): CatalogBreadcrumbItem[] {
  return [
    { name: 'Home', path: '/' },
    { name: 'Prompt Catalog', path: CATALOG_ROOT_PATH },
    {
      name: kind === 'new' ? 'New Prompts' : 'Trending Prompts',
      path: kind === 'new' ? CATALOG_NEW_PATH : CATALOG_TRENDING_PATH,
    },
  ];
}

function ensureBrandSuffix(title: string, siteName = 'GPTX.VIP'): string {
  const clean = title.trim();
  if (!clean) return siteName;
  if (/gptx\.vip/i.test(clean) || clean.includes('|')) return clean;
  return `${clean} | ${siteName}`;
}

export function buildCatalogPromptSeo(
  origin: string,
  category: PromptCategoryDto,
  prompt: PromptCatalogItemDto,
  siteName = 'GPTX.VIP'
): CatalogRouteSeoMeta {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const keywords = Array.from(
    new Set([
      ...(prompt.seoKeywords ?? []),
      ...(prompt.modelTags ?? []),
      ...(category.seoKeywords ?? []).slice(0, 2),
    ])
  ).filter(Boolean);
  const titleSource =
    prompt.seoTitle ||
    `${prompt.title} — ${category.name} AI Photo Editing Prompt`;
  return {
    title: ensureBrandSuffix(titleSource, siteName),
    description:
      prompt.seoDescription ||
      prompt.summary ||
      category.seoDescription ||
      category.description ||
      `Copy this ${category.name} AI photo editing prompt on GPTX.VIP.`,
    canonicalUrl:
      prompt.canonicalUrl ||
      `${cleanOrigin}${catalogPromptPath(category.slug, prompt.slug)}`,
    robots: prompt.robots || 'index, follow',
    keywords,
    imageUrl: toAbsoluteUrl(
      cleanOrigin,
      prompt.ogImageUrl || prompt.previewImageUrl || category.coverImageUrl
    ),
    imageAlt: prompt.previewImageAlt || prompt.title,
    ogType: 'website',
  };
}

export function buildCatalogCategorySeo(
  origin: string,
  category: PromptCategoryDto,
  opts: {
    titleTemplate?: string;
    defaultDescription?: string;
    siteName?: string;
  } = {}
): CatalogRouteSeoMeta {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const siteName = opts.siteName || 'GPTX.VIP';
  const template =
    opts.titleTemplate || '{{category}} — AI Prompt Library | GPTX.VIP';
  const title =
    category.seoTitle || template.replace(/\{\{category\}\}/g, category.name);
  return {
    title: ensureBrandSuffix(title, siteName),
    description:
      category.seoDescription ||
      category.description ||
      opts.defaultDescription ||
      `Copy curated AI photo editing prompts for ${category.name}.`,
    canonicalUrl:
      category.canonicalUrl ||
      `${cleanOrigin}${catalogCategoryPath(category.slug)}`,
    robots: category.robots || 'index, follow',
    keywords: category.seoKeywords,
    imageUrl: toAbsoluteUrl(
      cleanOrigin,
      category.ogImageUrl || category.coverImageUrl
    ),
    imageAlt: category.coverImageAlt || category.name,
    ogType: 'website',
  };
}

export function buildCatalogIndexSeo(
  origin: string,
  opts: {
    siteName?: string;
    defaultDescription?: string;
  } = {}
): CatalogRouteSeoMeta {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const siteName = opts.siteName || 'GPTX.VIP';
  return {
    title: `AI Photo Editing Prompts — ChatGPT, Gemini & Nano Banana | ${siteName}`,
    description:
      opts.defaultDescription ||
      'Browse tested, one-click copy AI photo editing prompts for product photography, headshots, cinematic portraits, posters, food, and 3D visuals on ChatGPT, Gemini, and Nano Banana.',
    canonicalUrl: `${cleanOrigin}${CATALOG_ROOT_PATH}`,
    robots: 'index, follow, max-image-preview:large',
    keywords: [
      'ai photo editing prompts',
      'chatgpt photo editing prompts',
      'gemini photo editing prompts',
      'nano banana prompts',
      'prompt library',
      'product photography prompts',
    ],
    imageUrl: `${cleanOrigin}/images/og-preview.png`,
    imageAlt: 'GPTX.VIP AI Photo Editing Prompt Catalog',
    ogType: 'website',
  };
}

export function buildCatalogDiscoverySeo(
  origin: string,
  kind: 'new' | 'trending',
  promptCount: number
): CatalogRouteSeoMeta {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const path = kind === 'new' ? CATALOG_NEW_PATH : CATALOG_TRENDING_PATH;
  if (kind === 'new') {
    return {
      title: `New AI Photo Editing Prompts (${promptCount}) — Updated Weekly | GPTX.VIP`,
      description:
        'The newest tested AI photo editing prompts for ChatGPT, Gemini, and Nano Banana. Fresh product photography, headshot, poster, and cinematic prompt ideas added weekly.',
      canonicalUrl: `${cleanOrigin}${path}`,
      robots: 'index, follow',
      keywords: ['new ai prompts', 'latest ai photo prompts', 'new chatgpt prompts', 'new gemini prompts'],
      imageUrl: `${cleanOrigin}/images/og-preview.png`,
      imageAlt: 'New AI photo editing prompts on GPTX.VIP',
      ogType: 'website',
    };
  }
  return {
    title: `Trending AI Photo Editing Prompts (${promptCount}) — Most Copied | GPTX.VIP`,
    description:
      'The most copied AI photo editing prompts on GPTX.VIP for ChatGPT, Gemini, and Nano Banana — product photography, portraits, posters, and creative styles.',
    canonicalUrl: `${cleanOrigin}${path}`,
    robots: 'index, follow',
    keywords: ['trending ai prompts', 'popular ai photo prompts', 'best chatgpt image prompts', 'most copied ai prompts'],
    imageUrl: `${cleanOrigin}/images/og-preview.png`,
    imageAlt: 'Trending AI photo editing prompts on GPTX.VIP',
    ogType: 'website',
  };
}

export function buildCatalogDiscoveryJsonLd(
  origin: string,
  kind: 'new' | 'trending',
  prompts: PromptCatalogItemDto[]
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const path = kind === 'new' ? CATALOG_NEW_PATH : CATALOG_TRENDING_PATH;
  const seo = buildCatalogDiscoverySeo(origin, kind, prompts.length);
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: seo.title,
    description: seo.description,
    url: `${cleanOrigin}${path}`,
    isPartOf: {
      '@type': 'CollectionPage',
      name: 'GPTX.VIP AI Photo Editing Prompt Libraries',
      url: `${cleanOrigin}${CATALOG_ROOT_PATH}`,
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: prompts.length,
      itemListElement: prompts.map((prompt, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: prompt.title,
        url: `${cleanOrigin}${catalogPromptPathForPrompt(prompt)}`,
      })),
    },
  };
}

// ============================================================================
// Facet hubs, prompt packs and free tools (SEO + JSON-LD)
// ============================================================================

export function buildCatalogFaqJsonLd(
  faqs: Array<{ question: string; answer: string }>
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

/**
 * Combines multiple top-level JSON-LD nodes (and an optional BreadcrumbList)
 * into one `@graph` document. Single-node graphs are flattened for readability.
 */
export function combineCatalogJsonLdNodes(
  nodes: Array<Record<string, unknown> | null | undefined>,
  crumbs?: CatalogBreadcrumbItem[],
  origin?: string
): Record<string, unknown> {
  const cleanNodes = nodes.filter(
    (node): node is Record<string, unknown> => Boolean(node)
  );
  const graph: Record<string, unknown>[] = cleanNodes.map((node) => {
    const { '@context': _context, ...rest } = node;
    return rest;
  });
  if (crumbs && crumbs.length > 0 && origin) {
    const { '@context': _crumbContext, ...breadcrumbNode } =
      buildCatalogBreadcrumbJsonLd(origin, crumbs);
    graph.push(breadcrumbNode);
  }
  if (graph.length === 0) return {};
  if (graph.length === 1) {
    return { '@context': 'https://schema.org', ...graph[0] };
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

export function buildCatalogFacetHubBreadcrumbs(
  hub: CatalogFacetHubDefinition
): CatalogBreadcrumbItem[] {
  const meta = CATALOG_FACET_TYPE_META[hub.type];
  return [
    { name: 'Home', path: '/' },
    { name: 'Prompt Catalog', path: CATALOG_ROOT_PATH },
    { name: meta.label + ' hubs', path: `${CATALOG_ROOT_PATH}#${meta.pluralSegment}` },
    { name: hub.name, path: catalogFacetHubPath(hub.type, hub.slug) },
  ];
}

export function buildCatalogFacetHubSeo(
  origin: string,
  hub: CatalogFacetHubDefinition,
  prompts: PromptCatalogItemDto[]
): CatalogRouteSeoMeta {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const count = prompts.length;
  const indexable = isFacetHubIndexable(hub, count);
  const meta = CATALOG_FACET_TYPE_META[hub.type];
  const firstImage =
    prompts.find((p) => p.previewImageUrl)?.previewImageUrl ??
    prompts.find((p) => p.ogImageUrl)?.ogImageUrl ??
    null;
  return {
    title: `${hub.name} AI Photo Editing Prompts (${count}) — ${meta.label} Hub | GPTX.VIP`,
    description: `${hub.summary}. Copy ${count} tested AI photo editing prompts for ChatGPT, Gemini, and Nano Banana with one click.`,
    canonicalUrl: `${cleanOrigin}${catalogFacetHubPath(hub.type, hub.slug)}`,
    robots: indexable
      ? 'index, follow, max-image-preview:large'
      : 'noindex, follow',
    keywords: [...hub.seoKeywords, meta.label.toLowerCase()],
    imageUrl: toAbsoluteUrl(cleanOrigin, firstImage),
    imageAlt: `${hub.name} AI photo editing prompt examples`,
    ogType: 'website',
  };
}

export function buildCatalogFacetHubJsonLd(
  origin: string,
  hub: CatalogFacetHubDefinition,
  prompts: PromptCatalogItemDto[]
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const meta = CATALOG_FACET_TYPE_META[hub.type];
  const firstImage =
    prompts.find((p) => p.previewImageUrl)?.previewImageUrl ??
    prompts.find((p) => p.ogImageUrl)?.ogImageUrl ??
    null;
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${hub.name} AI Photo Editing Prompts`,
    description: hub.summary,
    url: `${cleanOrigin}${catalogFacetHubPath(hub.type, hub.slug)}`,
    image: toAbsoluteUrl(cleanOrigin, firstImage),
    about: { '@type': 'Thing', name: `${hub.name} (${meta.label})` },
    isPartOf: {
      '@type': 'CollectionPage',
      name: 'GPTX.VIP AI Photo Editing Prompt Libraries',
      url: `${cleanOrigin}${CATALOG_ROOT_PATH}`,
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: prompts.length,
      itemListElement: prompts.map((prompt, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: prompt.title,
        url: `${cleanOrigin}${catalogPromptPathForPrompt(prompt)}`,
      })),
    },
  };
}

export function buildCatalogPackBreadcrumbs(
  pack: Pick<PromptPackDto, 'slug' | 'title'>
): CatalogBreadcrumbItem[] {
  return [
    { name: 'Home', path: '/' },
    { name: 'Prompt Catalog', path: CATALOG_ROOT_PATH },
    { name: 'Prompt Packs', path: `${CATALOG_ROOT_PATH}#packs` },
    { name: pack.title, path: catalogPackPath(pack.slug) },
  ];
}

export function buildCatalogPackSeo(
  origin: string,
  pack: PromptPackDto,
  prompts: PromptCatalogItemDto[]
): CatalogRouteSeoMeta {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const firstImage =
    pack.ogImageUrl ||
    pack.coverImageUrl ||
    prompts.find((p) => p.previewImageUrl)?.previewImageUrl ||
    null;
  return {
    title: ensureBrandSuffix(
      pack.seoTitle || `${pack.title} — ${prompts.length} AI Photo Prompts Pack`
    ),
    description:
      pack.seoDescription ||
      pack.summary ||
      pack.description ||
      `Copy curated AI photo editing prompts in the ${pack.title} prompt pack.`,
    canonicalUrl:
      pack.canonicalUrl || `${cleanOrigin}${catalogPackPath(pack.slug)}`,
    robots: pack.robots || 'index, follow',
    keywords: pack.seoKeywords,
    imageUrl: toAbsoluteUrl(cleanOrigin, firstImage),
    imageAlt: pack.coverImageAlt || pack.title,
    ogType: 'website',
  };
}

export function buildCatalogPackJsonLd(
  origin: string,
  pack: PromptPackDto,
  prompts: PromptCatalogItemDto[]
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: pack.seoTitle || pack.title,
    description: pack.seoDescription || pack.summary || pack.description,
    url: pack.canonicalUrl || `${cleanOrigin}${catalogPackPath(pack.slug)}`,
    image: toAbsoluteUrl(cleanOrigin, pack.ogImageUrl || pack.coverImageUrl),
    isPartOf: {
      '@type': 'CollectionPage',
      name: 'GPTX.VIP AI Photo Editing Prompt Libraries',
      url: `${cleanOrigin}${CATALOG_ROOT_PATH}`,
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: prompts.length,
      itemListElement: prompts.map((prompt, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: prompt.title,
        url: `${cleanOrigin}${catalogPromptPathForPrompt(prompt)}`,
      })),
    },
  };
}

export function buildCatalogPacksBreadcrumbs(): CatalogBreadcrumbItem[] {
  return [
    { name: 'Home', path: '/' },
    { name: 'Prompt Catalog', path: CATALOG_ROOT_PATH },
    { name: 'Prompt Packs', path: CATALOG_PACKS_ROOT_PATH },
  ];
}

export function buildCatalogPacksIndexSeo(
  origin: string,
  packCount: number
): CatalogRouteSeoMeta {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    title: 'AI Photo Prompt Packs — Curated Prompt Bundles | GPTX.VIP',
    description: `Browse ${packCount} curated AI photo editing prompt packs for product launches, headshot suites, seasonal campaigns and creator visuals. Copy every prompt with one click.`,
    canonicalUrl: `${cleanOrigin}${CATALOG_PACKS_ROOT_PATH}`,
    robots: 'index, follow, max-image-preview:large',
    keywords: [
      'ai prompt packs',
      'photo prompt bundle',
      'headshot prompt pack',
      'ecommerce prompt pack',
    ],
    imageUrl: `${cleanOrigin}/images/og-preview.png`,
    imageAlt: 'GPTX.VIP AI photo prompt packs',
    ogType: 'website',
  };
}

export function buildCatalogPacksIndexJsonLd(
  origin: string,
  packs: PromptPackDto[]
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'AI Photo Prompt Packs',
    description:
      'Curated AI photo editing prompt bundles for product launches, headshots, seasonal campaigns and creator visuals.',
    url: `${cleanOrigin}${CATALOG_PACKS_ROOT_PATH}`,
    isPartOf: {
      '@type': 'CollectionPage',
      name: 'GPTX.VIP AI Photo Editing Prompt Libraries',
      url: `${cleanOrigin}${CATALOG_ROOT_PATH}`,
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: packs.length,
      itemListElement: packs.map((pack, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: pack.title,
        url: `${cleanOrigin}${catalogPackPath(pack.slug)}`,
      })),
    },
  };
}

export function buildCatalogToolsBreadcrumbs(): CatalogBreadcrumbItem[] {
  return [
    { name: 'Home', path: '/' },
    { name: 'Prompt Catalog', path: CATALOG_ROOT_PATH },
    { name: 'Free AI Prompt Tools', path: CATALOG_TOOLS_ROOT_PATH },
  ];
}

export function buildCatalogToolBreadcrumbs(
  tool: CatalogToolDefinition
): CatalogBreadcrumbItem[] {
  return [
    ...buildCatalogToolsBreadcrumbs(),
    { name: tool.name, path: catalogToolPath(tool.slug) },
  ];
}

export function buildCatalogToolsIndexSeo(origin: string): CatalogRouteSeoMeta {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    title: 'Free AI Photo Prompt Generators & Tools | GPTX.VIP',
    description:
      'Use free GPTX.VIP prompt tools to build AI headshot prompts, product photography prompts, and improved photo editing prompts for ChatGPT, Gemini, and Nano Banana.',
    canonicalUrl: `${cleanOrigin}${CATALOG_TOOLS_ROOT_PATH}`,
    robots: 'index, follow, max-image-preview:large',
    keywords: [
      'ai photo prompt generator',
      'free prompt tools',
      'headshot prompt generator',
      'product photo prompt generator',
      'prompt improver',
    ],
    imageUrl: `${cleanOrigin}/images/og-preview.png`,
    imageAlt: 'Free AI photo prompt tools on GPTX.VIP',
    ogType: 'website',
  };
}

export function buildCatalogToolSeo(
  origin: string,
  tool: CatalogToolDefinition
): CatalogRouteSeoMeta {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    title: `Free ${tool.name} — Copy & Paste Prompt | GPTX.VIP`,
    description: tool.summary,
    canonicalUrl: `${cleanOrigin}${catalogToolPath(tool.slug)}`,
    robots: 'index, follow, max-image-preview:large',
    keywords: tool.seoKeywords,
    imageUrl: `${cleanOrigin}/images/og-preview.png`,
    imageAlt: tool.name,
    ogType: 'website',
  };
}

export function buildCatalogToolJsonLd(
  origin: string,
  tool: CatalogToolDefinition
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: tool.name,
    description: tool.summary,
    url: `${cleanOrigin}${catalogToolPath(tool.slug)}`,
    applicationCategory: 'DesignApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    isPartOf: {
      '@type': 'WebSite',
      name: 'GPTX.VIP',
      url: cleanOrigin,
    },
  };
}

/** Lists facet hubs with matched prompts and indexability for sitemap/API. */
export function listCatalogFacetHubEntries(
  prompts: PromptCatalogItemDto[],
  type?: CatalogFacetType
): Array<{
  hub: CatalogFacetHubDefinition;
  prompts: PromptCatalogItemDto[];
  indexable: boolean;
}> {
  if (type) {
    return listFacetHubMatches(prompts, type);
  }
  const entries: Array<{
    hub: CatalogFacetHubDefinition;
    prompts: PromptCatalogItemDto[];
    indexable: boolean;
  }> = [];
  for (const hub of CATALOG_FACET_HUBS) {
    const matched = prompts.filter((prompt) =>
      promptMatchesFacetHub(prompt, hub)
    );
    entries.push({
      hub,
      prompts: matched,
      indexable: isFacetHubIndexable(hub, matched.length),
    });
  }
  return entries;
}

export function getCatalogFacetHubSafe(
  type: CatalogFacetType,
  slug: string
): CatalogFacetHubDefinition | null {
  return getCatalogFacetHub(type, slug);
}

export function getCatalogToolSafe(
  slug: string
): CatalogToolDefinition | null {
  return getCatalogTool(slug);
}

export function listAllCatalogTools(): readonly CatalogToolDefinition[] {
  return CATALOG_TOOLS;
}
