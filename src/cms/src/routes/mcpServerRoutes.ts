import { Hono, type Context } from 'hono';
import { drizzle } from 'drizzle-orm/d1';
import { and, desc, eq, ne, or } from 'drizzle-orm';
import type { CmsWorkerEnv, CmsWorkerVariables } from '../env';
import { blogPosts } from '../db/schema';
import { computeContentMetrics, slugifyTitle } from '../../../shared/cmsContracts';
import {
  analyzeArticleSeo,
  buildArticleJsonLd,
  extractEmbeddedSvgIds,
  hybridWidgetShortcode,
  listHybridWidgetShortcodes,
  markdownOrHtmlToArticleHtml,
  type McpKeyScope,
  type SvgVisualControlSpec,
} from '../../../shared/cmsPluginContracts';
import {
  auditRobotsTxtSafety,
  normalizeSeoSuiteSettings,
} from '../../../shared/seoSuiteContracts';
import type { PromptCatalogItemInput } from '../../../shared/mediaAndCatalogContracts';
import {
  buildEquationWidgetMarkup,
  buildExperimentWidgetMarkup,
  buildVisualSvgMcqWidgetMarkup,
} from '../../../shared/educationalWidgetsBuilder';
import { sanitizeArticleHtml, serializeBlogRow } from '../utils/htmlSanitizer';
import {
  deleteSvgComponent,
  getSvgComponentById,
  insertSvgVisualIntoBlogPost,
  listPluginsWithCounts,
  listSvgComponents,
  promoteDueScheduledArticles,
  upsertSvgComponent,
  verifyMcpAccessKey,
} from '../services/svgAndMcpService';
import {
  getPluginSettings,
  listAllPluginSettings,
  resetPluginSettings,
  upsertPluginSettings,
} from '../services/pluginSettingsService';
import {
  deleteHybridWidget,
  getHybridWidgetByIdOrSlug,
  insertHybridWidgetIntoBlogPost,
  listHybridWidgets,
  upsertHybridWidget,
} from '../services/hybridWidgetService';
import {
  deleteSeoRedirect,
  generateIndexNowKey,
  getSeoSuiteSettings,
  listIndexNowLogs,
  listSeo404Logs,
  listSeoRedirects,
  maybeAutoPingIndexNowUrls,
  resolve404WithRedirect,
  runFullSitewideSeoAudit,
  submitIndexNowUrls,
  suggestInternalLinks,
  upsertSeoRedirect,
} from '../services/seoSuiteService';
import {
  createMediaCollection,
  deleteGalleryImage,
  deleteMediaCollection,
  insertImageIntoBlogPost,
  listGalleryImages,
  listMediaCollections,
  scanAndCleanAllMediaAssets,
  scanAndCleanMediaAsset,
  updateGalleryImageMeta,
  updateMediaCollection,
  uploadGalleryImageWithReport,
} from '../services/mediaGalleryService';
import {
  createCatalogPrompt,
  createPromptCategory,
  createPromptPack,
  deleteCatalogPrompt,
  deletePromptCategory,
  deletePromptPack,
  getCatalogPromptByIdOrSlug,
  getCatalogSeoAudit,
  getPromptCategoryByIdOrSlug,
  getPromptPackByIdOrSlug,
  listCatalogPrompts,
  listPromptCategories,
  listPromptPacks,
  seedInitialPromptCatalogMockup,
  updateCatalogPrompt,
  updatePromptCategory,
  updatePromptPack,
} from '../services/promptCatalogService';
import { PROMPT_TYPE_VALUES } from '../../../shared/catalogFacets';
import {
  listAllCatalogTools,
  listCatalogFacetHubEntries,
} from '../../../shared/catalogRouting';
import { recordSecurityAuditEvent } from '../security/auditLogger';

const MCP_PROTOCOL_VERSION = '2025-03-26';
const MCP_SERVER_INFO = {
  name: 'gptxvip-cms-mcp',
  version: '1.0.0',
};

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

interface McpToolDefinition {
  name: string;
  description: string;
  requiredScope: McpKeyScope;
  inputSchema: Record<string, unknown>;
}

function hasRequiredMcpScope(
  granted: readonly McpKeyScope[],
  required: McpKeyScope
): boolean {
  if (granted.includes(required)) return true;
  switch (required) {
    case 'seo:read':
      return granted.includes('seo:write') || granted.includes('articles:read');
    case 'plugins:read':
      return granted.includes('plugins:write') || granted.includes('plugins:svg:read');
    case 'plugins:write':
      return granted.includes('plugins:svg:write');
    case 'widgets:read':
      return (
        granted.includes('widgets:write') ||
        granted.includes('plugins:svg:read') ||
        granted.includes('articles:read')
      );
    case 'widgets:write':
      return (
        granted.includes('plugins:svg:write') || granted.includes('articles:write')
      );
    case 'media:read':
      return granted.includes('media:write') || granted.includes('articles:read');
    case 'catalog:read':
      return granted.includes('catalog:write');
    default:
      return false;
  }
}

const MCP_PROMPT_V2_PROPERTIES = {
  prompt_type: { type: 'string', enum: [...PROMPT_TYPE_VALUES] },
  difficulty: {
    type: 'string',
    enum: ['beginner', 'intermediate', 'advanced'],
  },
  requires_upload: { type: 'boolean' },
  tested_at: { type: 'string' },
  tested_model_version: { type: 'string' },
  author_name: { type: 'string' },
  input_requirements: { type: 'string' },
  faq: {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        question: { type: 'string' },
        answer: { type: 'string' },
      },
      required: ['question', 'answer'],
    },
  },
  model_variants: {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        model_slug: { type: 'string' },
        model_name: { type: 'string' },
        prompt_text: { type: 'string' },
        negative_prompt: { type: 'string' },
        aspect_ratio: { type: 'string' },
        notes: { type: 'string' },
      },
      required: ['model_slug', 'prompt_text'],
    },
  },
  use_case_tags: { type: 'array', items: { type: 'string' } },
  style_tags: { type: 'array', items: { type: 'string' } },
  subject_tags: { type: 'array', items: { type: 'string' } },
  occasion_tags: { type: 'array', items: { type: 'string' } },
} as const;

const MCP_TOOLS: readonly McpToolDefinition[] = [
  {
    name: 'list_articles',
    description:
      'List GPTX.VIP blog articles with optional status or search filters. Automatically promotes due scheduled articles.',
    requiredScope: 'articles:read',
    inputSchema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['all', 'draft', 'scheduled', 'published', 'archived'],
          default: 'all',
        },
        category: { type: 'string' },
        tag: { type: 'string' },
        search: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 100, default: 25 },
      },
    },
  },
  {
    name: 'get_article',
    description:
      'Retrieve a single GPTX.VIP blog article by ID or slug, including its HTML, SEO audit score, and embedded SVG/Widget IDs.',
    requiredScope: 'articles:read',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: {
        id_or_slug: { type: 'string' },
      },
    },
  },
  {
    name: 'create_article',
    description:
      'Create a new GPTX.VIP blog article with HTML or Markdown, embedded {{svg:id}} / {{widget:id}} shortcodes, SEO metadata, and optional schedule time.',
    requiredScope: 'articles:write',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string' },
        slug: { type: 'string' },
        subtitle: { type: 'string' },
        excerpt: { type: 'string' },
        content_html: { type: 'string' },
        content_markdown: { type: 'string' },
        cover_image_url: { type: 'string' },
        cover_image_alt: { type: 'string' },
        category: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        author_name: { type: 'string' },
        author_bio: { type: 'string' },
        featured: { type: 'boolean' },
        status: {
          type: 'string',
          enum: ['draft', 'scheduled', 'published', 'archived'],
          default: 'draft',
        },
        scheduled_at: { type: 'string' },
        seo_title: { type: 'string' },
        seo_description: { type: 'string' },
        focus_keyword: { type: 'string' },
        seo_tags: { type: 'array', items: { type: 'string' } },
        canonical_url: { type: 'string' },
        og_title: { type: 'string' },
        og_description: { type: 'string' },
        og_image_url: { type: 'string' },
        twitter_card: { type: 'string', enum: ['summary', 'summary_large_image'] },
        robots: { type: 'string' },
        schema_type: {
          type: 'string',
          enum: ['Article', 'TechArticle', 'BlogPosting', 'NewsArticle'],
        },
      },
    },
  },
  {
    name: 'update_article',
    description:
      'Update an existing GPTX.VIP blog article body, slug (with auto 301 redirect when published), cover image, status, or SEO metadata.',
    requiredScope: 'articles:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: {
        id_or_slug: { type: 'string' },
        title: { type: 'string' },
        slug: { type: 'string' },
        subtitle: { type: 'string' },
        excerpt: { type: 'string' },
        content_html: { type: 'string' },
        content_markdown: { type: 'string' },
        cover_image_url: { type: 'string' },
        cover_image_alt: { type: 'string' },
        category: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        author_name: { type: 'string' },
        author_bio: { type: 'string' },
        featured: { type: 'boolean' },
        status: {
          type: 'string',
          enum: ['draft', 'scheduled', 'published', 'archived'],
        },
        scheduled_at: { type: 'string' },
        seo_title: { type: 'string' },
        seo_description: { type: 'string' },
        focus_keyword: { type: 'string' },
        seo_tags: { type: 'array', items: { type: 'string' } },
        canonical_url: { type: 'string' },
        og_title: { type: 'string' },
        og_description: { type: 'string' },
        og_image_url: { type: 'string' },
        twitter_card: { type: 'string', enum: ['summary', 'summary_large_image'] },
        robots: { type: 'string' },
        schema_type: {
          type: 'string',
          enum: ['Article', 'TechArticle', 'BlogPosting', 'NewsArticle'],
        },
      },
    },
  },
  {
    name: 'delete_article',
    description: 'Permanently delete a GPTX.VIP blog article by ID or slug.',
    requiredScope: 'articles:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: { id_or_slug: { type: 'string' } },
    },
  },
  {
    name: 'insert_image_into_article',
    description: 'Insert an R2 gallery asset or image URL into a blog article body or set it as the cover image.',
    requiredScope: 'articles:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: {
        id_or_slug: { type: 'string' },
        image_id_or_key: { type: 'string' },
        image_url: { type: 'string' },
        placement: { type: 'string', enum: ['body', 'cover'], default: 'body' },
        position: {
          type: 'string',
          enum: ['append', 'prepend', 'after_first_paragraph', 'after_heading', 'before_heading'],
          default: 'append',
        },
        heading_match: { type: 'string' },
        alt_text: { type: 'string' },
        caption: { type: 'string' },
      },
    },
  },
  {
    name: 'schedule_article',
    description: 'Schedule a GPTX.VIP article for automatic publication at scheduled_at (ISO-8601 UTC).',
    requiredScope: 'articles:schedule',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug', 'scheduled_at'],
      properties: {
        id_or_slug: { type: 'string' },
        scheduled_at: { type: 'string' },
      },
    },
  },
  {
    name: 'publish_article',
    description: 'Immediately publish a draft or scheduled article to /blog/:slug.',
    requiredScope: 'articles:schedule',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: { id_or_slug: { type: 'string' } },
    },
  },
  {
    name: 'publish_due_scheduled_articles',
    description: 'Promote all due scheduled blog articles immediately.',
    requiredScope: 'articles:schedule',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'update_article_seo',
    description: 'Update SEO title, meta description, focus keyword, tags, canonical URL, robots, and Schema type, returning 0–100 SEO audit score.',
    requiredScope: 'seo:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: {
        id_or_slug: { type: 'string' },
        seo_title: { type: 'string' },
        seo_description: { type: 'string' },
        focus_keyword: { type: 'string' },
        seo_tags: { type: 'array', items: { type: 'string' } },
        canonical_url: { type: 'string' },
        og_title: { type: 'string' },
        og_description: { type: 'string' },
        og_image_url: { type: 'string' },
        twitter_card: { type: 'string', enum: ['summary', 'summary_large_image'] },
        robots: { type: 'string' },
        schema_type: {
          type: 'string',
          enum: ['Article', 'TechArticle', 'BlogPosting', 'NewsArticle'],
        },
      },
    },
  },
  {
    name: 'list_svg_visual_components',
    description: 'List all interactive SVG visual components across /plugins/[name]/resources.',
    requiredScope: 'plugins:svg:read',
    inputSchema: {
      type: 'object',
      properties: {
        plugin_name: { type: 'string' },
        category: { type: 'string' },
        search: { type: 'string' },
      },
    },
  },
  {
    name: 'get_svg_visual_component',
    description: 'Get a specific SVG visual component spec and shortcode by component_id.',
    requiredScope: 'plugins:svg:read',
    inputSchema: {
      type: 'object',
      required: ['component_id'],
      properties: { component_id: { type: 'string' } },
    },
  },
  {
    name: 'create_svg_visual_component',
    description: 'Create or update an interactive parameter-driven SVG visual component embeddable via {{svg:component_id}}.',
    requiredScope: 'plugins:svg:write',
    inputSchema: {
      type: 'object',
      required: ['component_id', 'title', 'svg_template'],
      properties: {
        plugin_name: { type: 'string', default: 'interactive-svg-visuals' },
        component_id: { type: 'string' },
        title: { type: 'string' },
        description: { type: 'string' },
        category: { type: 'string' },
        view_box: { type: 'string' },
        svg_template: { type: 'string' },
        controls: { type: 'array', items: { type: 'object' } },
        caption: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'update_svg_visual_component',
    description: 'Update fields on an existing interactive SVG visual component by component_id.',
    requiredScope: 'plugins:svg:write',
    inputSchema: {
      type: 'object',
      required: ['component_id'],
      properties: {
        plugin_name: { type: 'string' },
        component_id: { type: 'string' },
        title: { type: 'string' },
        description: { type: 'string' },
        category: { type: 'string' },
        view_box: { type: 'string' },
        svg_template: { type: 'string' },
        controls: { type: 'array', items: { type: 'object' } },
        caption: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'delete_svg_visual_component',
    description: 'Delete a custom SVG visual component from D1.',
    requiredScope: 'plugins:svg:write',
    inputSchema: {
      type: 'object',
      required: ['component_id'],
      properties: { component_id: { type: 'string' } },
    },
  },
  {
    name: 'insert_svg_visual_into_article',
    description: 'Embed an interactive SVG visual component shortcode into a blog article.',
    requiredScope: 'articles:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug', 'component_id'],
      properties: {
        id_or_slug: { type: 'string' },
        component_id: { type: 'string' },
        position: {
          type: 'string',
          enum: ['append', 'prepend', 'after_first_paragraph', 'after_heading', 'before_heading'],
        },
        after_heading_text: { type: 'string' },
      },
    },
  },
  {
    name: 'list_plugins',
    description: 'List all GPTX.VIP CMS plugins and their active settings.',
    requiredScope: 'plugins:read',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_plugin_settings',
    description: 'Read configuration and schema for a specific plugin.',
    requiredScope: 'plugins:read',
    inputSchema: {
      type: 'object',
      required: ['plugin_name'],
      properties: { plugin_name: { type: 'string' } },
    },
  },
  {
    name: 'update_plugin_settings',
    description: 'Update plugin activation or settings JSON in Cloudflare D1.',
    requiredScope: 'plugins:write',
    inputSchema: {
      type: 'object',
      required: ['plugin_name'],
      properties: {
        plugin_name: { type: 'string' },
        enabled: { type: 'boolean' },
        settings: { type: 'object' },
      },
    },
  },
  {
    name: 'reset_plugin_settings',
    description: 'Reset plugin settings back to built-in defaults.',
    requiredScope: 'plugins:write',
    inputSchema: {
      type: 'object',
      required: ['plugin_name'],
      properties: { plugin_name: { type: 'string' } },
    },
  },
  {
    name: 'get_seo_suite_settings',
    description: 'Read global GPTX.VIP SEO Suite settings and robots.txt warnings.',
    requiredScope: 'seo:read',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'update_seo_suite_settings',
    description:
      'Update global SEO Suite templates, verification tags, sitemap flags, robots.txt, redirects/404/schema flags, or IndexNow settings (supports snake_case or camelCase).',
    requiredScope: 'seo:write',
    inputSchema: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        site_name: { type: 'string' },
        title_separator: { type: 'string' },
        home_title: { type: 'string' },
        home_description: { type: 'string' },
        articles_title_template: { type: 'string' },
        default_og_image_url: { type: 'string' },
        twitter_handle: { type: 'string' },
        default_robots: { type: 'string' },
        google_site_verification: { type: 'string' },
        bing_site_verification: { type: 'string' },
        yandex_verification: { type: 'string' },
        pinterest_verification: { type: 'string' },
        robots_txt: { type: 'string' },
        sitemap_enabled: { type: 'boolean' },
        sitemap_include_images: { type: 'boolean' },
        sitemap_exclude_noindex: { type: 'boolean' },
        sitemap_include_legal_pages: { type: 'boolean' },
        sitemap_include_catalog: { type: 'boolean' },
        catalog_title_template: { type: 'string' },
        catalog_default_description: { type: 'string' },
        auto_redirect_on_slug_change: { type: 'boolean' },
        monitor_404_enabled: { type: 'boolean' },
        schema_breadcrumbs_enabled: { type: 'boolean' },
        schema_faq_auto_extract: { type: 'boolean' },
        indexnow_enabled: { type: 'boolean' },
        indexnow_key: { type: 'string' },
        indexnow_auto_ping_on_publish: { type: 'boolean' },
        indexnow_endpoint: { type: 'string' },
        generate_indexnow_key: { type: 'boolean' },
      },
    },
  },
  {
    name: 'update_robots_txt',
    description: 'Update /robots.txt in D1 and return safety audit warnings.',
    requiredScope: 'seo:write',
    inputSchema: {
      type: 'object',
      required: ['robots_txt'],
      properties: { robots_txt: { type: 'string' } },
    },
  },
  {
    name: 'list_seo_redirects',
    description: 'List edge redirect rules (301/302/307/410).',
    requiredScope: 'seo:read',
    inputSchema: { type: 'object', properties: { search: { type: 'string' } } },
  },
  {
    name: 'upsert_seo_redirect',
    description: 'Create or update an edge redirect rule.',
    requiredScope: 'seo:write',
    inputSchema: {
      type: 'object',
      required: ['source_path'],
      properties: {
        source_path: { type: 'string' },
        target_url: { type: 'string' },
        status_code: { type: 'integer', default: 301 },
        match_type: { type: 'string', enum: ['exact', 'prefix'], default: 'exact' },
        enabled: { type: 'boolean', default: true },
        note: { type: 'string' },
      },
    },
  },
  {
    name: 'delete_seo_redirect',
    description: 'Delete an edge redirect rule by ID or source_path.',
    requiredScope: 'seo:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_source_path'],
      properties: { id_or_source_path: { type: 'string' } },
    },
  },
  {
    name: 'list_seo_404_logs',
    description: 'List captured 404 URLs from the 404 monitor.',
    requiredScope: 'seo:read',
    inputSchema: {
      type: 'object',
      properties: { include_resolved: { type: 'boolean', default: false } },
    },
  },
  {
    name: 'resolve_404_with_redirect',
    description: 'Convert a 404 log entry into an active 301/302 redirect rule.',
    requiredScope: 'seo:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_path', 'target_url'],
      properties: {
        id_or_path: { type: 'string' },
        target_url: { type: 'string' },
        status_code: { type: 'integer', default: 301 },
      },
    },
  },
  {
    name: 'run_sitewide_seo_audit',
    description: 'Run sitewide SEO audit (orphans, cannibalization, duplicate titles/descriptions, missing alt, thin content) plus prompt catalog SEO audit.',
    requiredScope: 'seo:read',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'suggest_internal_links',
    description: 'Suggest internal link anchor texts & targets for a blog article.',
    requiredScope: 'seo:read',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: { id_or_slug: { type: 'string' } },
    },
  },
  {
    name: 'submit_indexnow_urls',
    description: 'Submit URLs to IndexNow (supports dry_run).',
    requiredScope: 'seo:write',
    inputSchema: {
      type: 'object',
      required: ['urls'],
      properties: {
        urls: { type: 'array', items: { type: 'string' } },
        dry_run: { type: 'boolean', default: false },
        force: { type: 'boolean', default: false },
      },
    },
  },
  {
    name: 'list_indexnow_logs',
    description: 'List recent IndexNow submission logs.',
    requiredScope: 'seo:read',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'list_hybrid_widgets',
    description: 'List all Hybrid Widgets in the Warehouse.',
    requiredScope: 'widgets:read',
    inputSchema: {
      type: 'object',
      properties: { category: { type: 'string' }, search: { type: 'string' } },
    },
  },
  {
    name: 'get_hybrid_widget',
    description: 'Get a Hybrid Widget definition by ID or widget_id.',
    requiredScope: 'widgets:read',
    inputSchema: {
      type: 'object',
      required: ['widget_id'],
      properties: { widget_id: { type: 'string' } },
    },
  },
  {
    name: 'create_hybrid_widget',
    description: 'Create or update a custom Hybrid Widget (inline SVG + HTML + tokens).',
    requiredScope: 'widgets:write',
    inputSchema: {
      type: 'object',
      required: ['widget_id', 'name', 'html_markup'],
      properties: {
        widget_id: { type: 'string' },
        name: { type: 'string' },
        description: { type: 'string' },
        category: { type: 'string' },
        html_markup: { type: 'string' },
        default_values: { type: 'object' },
        tags: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'update_hybrid_widget',
    description: 'Update an existing Hybrid Widget in the Warehouse by widget_id.',
    requiredScope: 'widgets:write',
    inputSchema: {
      type: 'object',
      required: ['widget_id'],
      properties: {
        widget_id: { type: 'string' },
        name: { type: 'string' },
        description: { type: 'string' },
        category: { type: 'string' },
        html_markup: { type: 'string' },
        default_values: { type: 'object' },
        tags: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'delete_hybrid_widget',
    description: 'Delete a custom Hybrid Widget from D1.',
    requiredScope: 'widgets:write',
    inputSchema: {
      type: 'object',
      required: ['widget_id'],
      properties: { widget_id: { type: 'string' } },
    },
  },
  {
    name: 'insert_hybrid_widget_into_article',
    description: 'Embed {{widget:widget_id}} into an existing blog article.',
    requiredScope: 'widgets:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug', 'widget_id'],
      properties: {
        id_or_slug: { type: 'string' },
        widget_id: { type: 'string' },
        position: {
          type: 'string',
          enum: ['append', 'prepend', 'after_first_paragraph', 'after_heading', 'before_heading'],
        },
        after_heading_text: { type: 'string' },
      },
    },
  },
  {
    name: 'create_equation_widget',
    description: 'Create a KaTeX mathematical Equation Card Hybrid Widget.',
    requiredScope: 'widgets:write',
    inputSchema: {
      type: 'object',
      required: ['widget_id', 'name', 'title', 'latex'],
      properties: {
        widget_id: { type: 'string' },
        name: { type: 'string' },
        domain: { type: 'string' },
        title: { type: 'string' },
        latex: { type: 'string' },
        intuition: { type: 'string' },
        variables: { type: 'array', items: { type: 'object' } },
        derivation_steps: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'create_experiment_widget',
    description: 'Create an interactive Engineering/Lab Protocol Hybrid Widget.',
    requiredScope: 'widgets:write',
    inputSchema: {
      type: 'object',
      required: ['widget_id', 'name', 'title', 'objective'],
      properties: {
        widget_id: { type: 'string' },
        name: { type: 'string' },
        level: { type: 'string' },
        title: { type: 'string' },
        objective: { type: 'string' },
        governing_latex: { type: 'string' },
        apparatus: { type: 'array', items: { type: 'string' } },
        procedure_steps: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'create_svg_mcq_quiz_widget',
    description: 'Create a Visual SVG Multiple-Choice Quiz Hybrid Widget.',
    requiredScope: 'widgets:write',
    inputSchema: {
      type: 'object',
      required: ['widget_id', 'name', 'question_prompt', 'options', 'correct_index'],
      properties: {
        widget_id: { type: 'string' },
        name: { type: 'string' },
        topic_badge: { type: 'string' },
        question_prompt: { type: 'string' },
        question_latex: { type: 'string' },
        options: { type: 'array', items: { type: 'object' } },
        correct_index: { type: 'integer' },
      },
    },
  },
  // --- Cloudflare R2 Media Gallery Tools ---
  {
    name: 'list_media_collections',
    description: 'List Cloudflare R2 media collections and asset counts.',
    requiredScope: 'media:read',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'create_media_collection',
    description: 'Create a media gallery folder/collection for R2 assets.',
    requiredScope: 'media:write',
    inputSchema: {
      type: 'object',
      required: ['name'],
      properties: {
        name: { type: 'string' },
        slug: { type: 'string' },
        description: { type: 'string' },
        color: { type: 'string' },
      },
    },
  },
  {
    name: 'update_media_collection',
    description: 'Update a media gallery collection/folder name, slug, description, or accent color.',
    requiredScope: 'media:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: {
        id_or_slug: { type: 'string' },
        name: { type: 'string' },
        slug: { type: 'string' },
        description: { type: 'string' },
        color: { type: 'string' },
      },
    },
  },
  {
    name: 'delete_media_collection',
    description: 'Delete a media gallery collection/folder (keeps R2 images, unassigns collectionId).',
    requiredScope: 'media:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: { id_or_slug: { type: 'string' } },
    },
  },
  {
    name: 'list_media_images',
    description: 'List R2-stored images from D1 media gallery.',
    requiredScope: 'media:read',
    inputSchema: {
      type: 'object',
      properties: {
        search: { type: 'string' },
        collection_id: { type: 'string' },
        limit: { type: 'integer' },
      },
    },
  },
  {
    name: 'upload_media_image',
    description: 'Upload a base64 image or fetch from source_url into Cloudflare R2.',
    requiredScope: 'media:write',
    inputSchema: {
      type: 'object',
      required: ['filename'],
      properties: {
        filename: { type: 'string' },
        base64_data: { type: 'string' },
        source_url: { type: 'string' },
        mime_type: { type: 'string' },
        alt_text: { type: 'string' },
        caption: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        collection_id: { type: 'string' },
        skip_watermark_check: { type: 'boolean' },
      },
    },
  },
  {
    name: 'scan_and_clean_media_watermarks',
    description:
      'Scan one or all R2 gallery images for visible Gemini watermarks & AI provenance metadata and automatically replace watermarked files in-place.',
    requiredScope: 'media:write',
    inputSchema: {
      type: 'object',
      properties: {
        id_or_key: { type: 'string' },
        dry_run: { type: 'boolean' },
        limit: { type: 'integer' },
        remove_visible_watermark: { type: 'boolean' },
        strip_ai_metadata: { type: 'boolean' },
        disrupt_hidden_watermark: { type: 'boolean' },
      },
    },
  },
  {
    name: 'update_media_image',
    description: 'Update alt text, caption, tags, or collection of an R2 media asset.',
    requiredScope: 'media:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_key'],
      properties: {
        id_or_key: { type: 'string' },
        alt_text: { type: 'string' },
        caption: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        collection_id: { type: 'string' },
      },
    },
  },
  {
    name: 'delete_media_image',
    description: 'Delete a media image from both Cloudflare R2 and D1.',
    requiredScope: 'media:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_key'],
      properties: { id_or_key: { type: 'string' } },
    },
  },
  // --- Prompt Catalog (/catalog) & SEO Tools ---
  {
    name: 'list_prompt_categories',
    description: 'List GPTX.VIP /catalog prompt categories and counts.',
    requiredScope: 'catalog:read',
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['all', 'draft', 'published', 'archived'] },
        search: { type: 'string' },
      },
    },
  },
  {
    name: 'get_prompt_category',
    description: 'Get a single prompt category by ID or slug along with its prompts.',
    requiredScope: 'catalog:read',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: { id_or_slug: { type: 'string' } },
    },
  },
  {
    name: 'create_prompt_category',
    description: 'Create a new category in /catalog with SEO metadata.',
    requiredScope: 'catalog:write',
    inputSchema: {
      type: 'object',
      required: ['name'],
      properties: {
        name: { type: 'string' },
        slug: { type: 'string' },
        description: { type: 'string' },
        badge_text: { type: 'string' },
        accent_color: { type: 'string' },
        cover_image_url: { type: 'string' },
        cover_image_alt: { type: 'string' },
        status: { type: 'string' },
        featured: { type: 'boolean' },
        seo_title: { type: 'string' },
        seo_description: { type: 'string' },
        seo_keywords: { type: 'array', items: { type: 'string' } },
        canonical_url: { type: 'string' },
        og_image_url: { type: 'string' },
        robots: { type: 'string' },
      },
    },
  },
  {
    name: 'update_prompt_category',
    description: 'Update an existing /catalog prompt category (including color, sort order, featured, and full SEO metadata).',
    requiredScope: 'catalog:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: {
        id_or_slug: { type: 'string' },
        name: { type: 'string' },
        slug: { type: 'string' },
        description: { type: 'string' },
        badge_text: { type: 'string' },
        accent_color: { type: 'string' },
        cover_image_url: { type: 'string' },
        cover_image_alt: { type: 'string' },
        sort_order: { type: 'integer' },
        featured: { type: 'boolean' },
        status: { type: 'string', enum: ['draft', 'published', 'archived'] },
        seo_title: { type: 'string' },
        seo_description: { type: 'string' },
        seo_keywords: { type: 'array', items: { type: 'string' } },
        canonical_url: { type: 'string' },
        og_image_url: { type: 'string' },
        robots: { type: 'string' },
      },
    },
  },
  {
    name: 'delete_prompt_category',
    description: 'Delete a prompt category and its child prompts from /catalog.',
    requiredScope: 'catalog:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: { id_or_slug: { type: 'string' } },
    },
  },
  {
    name: 'list_catalog_prompts',
    description: 'List prompts in /catalog optionally filtered by category, status, model, or search.',
    requiredScope: 'catalog:read',
    inputSchema: {
      type: 'object',
      properties: {
        category_id_or_slug: { type: 'string' },
        status: { type: 'string', enum: ['all', 'draft', 'published', 'archived'] },
        model: { type: 'string' },
        search: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 500 },
      },
    },
  },
  {
    name: 'get_catalog_prompt',
    description: 'Retrieve a single /catalog prompt item by ID or slug along with its parent category.',
    requiredScope: 'catalog:read',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: { id_or_slug: { type: 'string' } },
    },
  },
  {
    name: 'seed_prompt_catalog_mockup',
    description: 'Seed the starter PromptPlum-style mockup categories and prompts into /catalog if not already present.',
    requiredScope: 'catalog:write',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_catalog_seo_audit',
    description: 'Inspect SEO coverage, missing meta/alt tags, and noindex flags across /catalog categories and prompts.',
    requiredScope: 'catalog:read',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'create_catalog_prompt',
    description: 'Create a copyable AI prompt inside a /catalog category with preview/before media & full SEO.',
    requiredScope: 'catalog:write',
    inputSchema: {
      type: 'object',
      required: ['category_id', 'title', 'prompt_text'],
      properties: {
        category_id: { type: 'string' },
        slug: { type: 'string' },
        title: { type: 'string' },
        summary: { type: 'string' },
        prompt_text: { type: 'string' },
        negative_prompt: { type: 'string' },
        model_tags: { type: 'array', items: { type: 'string' } },
        aspect_ratio: { type: 'string' },
        preview_image_url: { type: 'string' },
        preview_image_alt: { type: 'string' },
        before_image_url: { type: 'string' },
        usage_notes: { type: 'string' },
        ...MCP_PROMPT_V2_PROPERTIES,
        featured: { type: 'boolean' },
        status: { type: 'string', enum: ['draft', 'published', 'archived'] },
        seo_title: { type: 'string' },
        seo_description: { type: 'string' },
        seo_keywords: { type: 'array', items: { type: 'string' } },
        canonical_url: { type: 'string' },
        og_image_url: { type: 'string' },
        robots: { type: 'string' },
      },
    },
  },
  {
    name: 'update_catalog_prompt',
    description: 'Update an existing prompt item in /catalog with full media, tagging, and SEO metadata support.',
    requiredScope: 'catalog:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: {
        id_or_slug: { type: 'string' },
        category_id: { type: 'string' },
        slug: { type: 'string' },
        title: { type: 'string' },
        summary: { type: 'string' },
        prompt_text: { type: 'string' },
        negative_prompt: { type: 'string' },
        model_tags: { type: 'array', items: { type: 'string' } },
        aspect_ratio: { type: 'string' },
        preview_image_url: { type: 'string' },
        preview_image_alt: { type: 'string' },
        before_image_url: { type: 'string' },
        usage_notes: { type: 'string' },
        ...MCP_PROMPT_V2_PROPERTIES,
        featured: { type: 'boolean' },
        status: { type: 'string', enum: ['draft', 'published', 'archived'] },
        seo_title: { type: 'string' },
        seo_description: { type: 'string' },
        seo_keywords: { type: 'array', items: { type: 'string' } },
        canonical_url: { type: 'string' },
        og_image_url: { type: 'string' },
        robots: { type: 'string' },
      },
    },
  },
  {
    name: 'delete_catalog_prompt',
    description: 'Delete a prompt item from /catalog.',
    requiredScope: 'catalog:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: { id_or_slug: { type: 'string' } },
    },
  },
  {
    name: 'list_catalog_facets',
    description:
      'List catalog facet hubs (use-case, style, subject, occasion) with matched prompt counts and indexability.',
    requiredScope: 'catalog:read',
    inputSchema: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: ['use-case', 'style', 'subject', 'occasion'],
        },
      },
    },
  },
  {
    name: 'list_catalog_tools',
    description: 'List the free prompt tools published at /tools.',
    requiredScope: 'catalog:read',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'list_catalog_packs',
    description: 'List curated prompt packs at /catalog/packs.',
    requiredScope: 'catalog:read',
    inputSchema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['all', 'draft', 'published', 'archived'],
        },
        search: { type: 'string' },
      },
    },
  },
  {
    name: 'get_catalog_pack',
    description: 'Get a prompt pack by ID or slug with its ordered prompts.',
    requiredScope: 'catalog:read',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: { id_or_slug: { type: 'string' } },
    },
  },
  {
    name: 'create_catalog_pack',
    description:
      'Create a curated prompt pack with SEO metadata and ordered prompt slugs.',
    requiredScope: 'catalog:write',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string' },
        slug: { type: 'string' },
        summary: { type: 'string' },
        description: { type: 'string' },
        cover_image_url: { type: 'string' },
        cover_image_alt: { type: 'string' },
        badge_text: { type: 'string' },
        accent_color: { type: 'string' },
        status: { type: 'string', enum: ['draft', 'published', 'archived'] },
        featured: { type: 'boolean' },
        sort_order: { type: 'integer' },
        prompt_slugs: { type: 'array', items: { type: 'string' } },
        seo_title: { type: 'string' },
        seo_description: { type: 'string' },
        seo_keywords: { type: 'array', items: { type: 'string' } },
        canonical_url: { type: 'string' },
        og_image_url: { type: 'string' },
        robots: { type: 'string' },
      },
    },
  },
  {
    name: 'update_catalog_pack',
    description: 'Update a prompt pack, its ordered prompt list, and SEO metadata.',
    requiredScope: 'catalog:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: {
        id_or_slug: { type: 'string' },
        title: { type: 'string' },
        slug: { type: 'string' },
        summary: { type: 'string' },
        description: { type: 'string' },
        cover_image_url: { type: 'string' },
        cover_image_alt: { type: 'string' },
        badge_text: { type: 'string' },
        accent_color: { type: 'string' },
        status: { type: 'string', enum: ['draft', 'published', 'archived'] },
        featured: { type: 'boolean' },
        sort_order: { type: 'integer' },
        prompt_slugs: { type: 'array', items: { type: 'string' } },
        seo_title: { type: 'string' },
        seo_description: { type: 'string' },
        seo_keywords: { type: 'array', items: { type: 'string' } },
        canonical_url: { type: 'string' },
        og_image_url: { type: 'string' },
        robots: { type: 'string' },
      },
    },
  },
  {
    name: 'delete_catalog_pack',
    description: 'Delete a prompt pack and its prompt links.',
    requiredScope: 'catalog:write',
    inputSchema: {
      type: 'object',
      required: ['id_or_slug'],
      properties: { id_or_slug: { type: 'string' } },
    },
  },
  {
    name: 'update_catalog_seo',
    description: 'Update SEO metadata on a catalog category/prompt or inspect catalog SEO audit.',
    requiredScope: 'catalog:write',
    inputSchema: {
      type: 'object',
      properties: {
        target_type: { type: 'string', enum: ['category', 'prompt', 'audit'] },
        id_or_slug: { type: 'string' },
        seo_title: { type: 'string' },
        seo_description: { type: 'string' },
        seo_keywords: { type: 'array', items: { type: 'string' } },
        canonical_url: { type: 'string' },
        og_image_url: { type: 'string' },
        robots: { type: 'string' },
      },
    },
  },
];

const MCP_PROMPTS = [
  {
    name: 'write_seo_agent_article',
    description:
      'Draft a technical GPTX.VIP /blog essay with interactive SVG visual & Hybrid Widget embeds.',
    arguments: [
      { name: 'topic', description: 'Technical or AI topic', required: true },
      { name: 'focus_keyword', description: 'Primary SEO keyword', required: true },
      { name: 'scheduled_at', description: 'Optional ISO-8601 UTC publish time', required: false },
    ],
  },
  {
    name: 'author_interactive_svg_visual',
    description:
      'Create a reactive interactive SVG visual component embeddable via {{svg:component_id}}.',
    arguments: [
      { name: 'component_id', description: 'Unique string ID', required: true },
      { name: 'concept', description: 'Concept to visualize', required: true },
    ],
  },
  {
    name: 'curate_prompt_catalog_library',
    description:
      'Create or enrich a /catalog prompt category with SEO-optimized copyable prompts and R2 preview images.',
    arguments: [
      { name: 'category_name', description: 'Category title', required: true },
      { name: 'style_theme', description: 'Visual / editing theme', required: true },
    ],
  },
];

function setMcpCorsHeaders(
  c: Context<{ Bindings: CmsWorkerEnv; Variables: CmsWorkerVariables }>
) {
  c.header('Access-Control-Allow-Origin', '*');
  c.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  c.header(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-GPTXVIP-MCP-Key, Mcp-Session-Id, Accept'
  );
  c.header('Cache-Control', 'no-store');
  c.header('X-Robots-Tag', 'noindex, nofollow');
}

function extractBearerOrHeaderKey(
  c: Context<{ Bindings: CmsWorkerEnv; Variables: CmsWorkerVariables }>,
  rpcBody?: JsonRpcRequest
): string | null {
  const auth = c.req.header('authorization')?.trim();
  if (auth && /^Bearer\s+/i.test(auth)) {
    return auth.replace(/^Bearer\s+/i, '').trim();
  }
  const custom = c.req.header('x-gptxvip-mcp-key')?.trim();
  if (custom) return custom;
  const meta = rpcBody?.params?._meta as Record<string, unknown> | undefined;
  if (meta && typeof meta.secureStringId === 'string' && meta.secureStringId.trim()) {
    return meta.secureStringId.trim();
  }
  const queryKey = c.req.query('key')?.trim();
  return queryKey || null;
}

function jsonRpcResult(id: string | number | null | undefined, result: unknown) {
  return { jsonrpc: '2.0', id: id ?? null, result };
}

function jsonRpcError(
  id: string | number | null | undefined,
  code: number,
  message: string
) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

function toolOk(data: unknown) {
  return {
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
  };
}

async function getBlogPostByIdOrSlug(d1: D1Database, idOrSlug: string) {
  const rows = await drizzle(d1)
    .select()
    .from(blogPosts)
    .where(or(eq(blogPosts.id, idOrSlug), eq(blogPosts.slug, idOrSlug)))
    .limit(1);
  return rows[0] ?? null;
}

function buildPromptV2Patch(
  args: Record<string, unknown>
): Partial<PromptCatalogItemInput> {
  const str = (key: string) =>
    args[key] !== undefined ? String(args[key]) : undefined;
  return {
    promptType:
      args.prompt_type !== undefined
        ? (String(args.prompt_type) as PromptCatalogItemInput['promptType'])
        : undefined,
    difficulty:
      args.difficulty !== undefined
        ? (String(args.difficulty) as PromptCatalogItemInput['difficulty'])
        : undefined,
    requiresUpload:
      typeof args.requires_upload === 'boolean'
        ? args.requires_upload
        : undefined,
    testedAt:
      args.tested_at !== undefined ? String(args.tested_at) || null : undefined,
    testedModelVersion: str('tested_model_version'),
    authorName: str('author_name'),
    inputRequirements: str('input_requirements'),
    faq: Array.isArray(args.faq)
      ? (args.faq as Array<Record<string, unknown>>).map((item) => ({
          question: String(item.question ?? ''),
          answer: String(item.answer ?? ''),
        }))
      : undefined,
    modelVariants: Array.isArray(args.model_variants)
      ? (args.model_variants as Array<Record<string, unknown>>).map((item) => ({
          modelSlug: String(item.model_slug ?? ''),
          modelName: item.model_name ? String(item.model_name) : undefined,
          promptText: String(item.prompt_text ?? ''),
          negativePrompt: item.negative_prompt
            ? String(item.negative_prompt)
            : undefined,
          aspectRatio: item.aspect_ratio
            ? String(item.aspect_ratio)
            : undefined,
          notes: item.notes ? String(item.notes) : undefined,
        }))
      : undefined,
    useCaseTags: Array.isArray(args.use_case_tags)
      ? args.use_case_tags.map(String)
      : undefined,
    styleTags: Array.isArray(args.style_tags)
      ? args.style_tags.map(String)
      : undefined,
    subjectTags: Array.isArray(args.subject_tags)
      ? args.subject_tags.map(String)
      : undefined,
    occasionTags: Array.isArray(args.occasion_tags)
      ? args.occasion_tags.map(String)
      : undefined,
  };
}

async function executeMcpToolCall(
  toolName: string,
  args: Record<string, unknown>,
  env: CmsWorkerEnv,
  origin: string,
  actorId: string
) {
  const d1 = env.DB;
  const db = drizzle(d1);

  switch (toolName) {
    case 'list_articles': {
      await promoteDueScheduledArticles(d1);
      const status = String(args.status ?? 'all').toLowerCase();
      const category = String(args.category ?? '').trim().toLowerCase();
      const tag = String(args.tag ?? '').trim().toLowerCase();
      const search = String(args.search ?? '').trim().toLowerCase();
      const limit = Math.min(100, Math.max(1, Number(args.limit ?? 25) || 25));
      const rows = await db
        .select()
        .from(blogPosts)
        .orderBy(desc(blogPosts.updatedAt))
        .limit(250);
      let items = rows.map(serializeBlogRow);
      if (status !== 'all') items = items.filter((a) => a.status === status);
      if (category) {
        items = items.filter((a) => a.category.toLowerCase() === category);
      }
      if (tag) {
        items = items.filter((a) =>
          a.tags.some((t) => t.toLowerCase() === tag)
        );
      }
      if (search) {
        items = items.filter((a) =>
          [a.title, a.subtitle, a.slug, a.category, ...a.tags]
            .join(' ')
            .toLowerCase()
            .includes(search)
        );
      }
      const sliced = items.slice(0, limit);
      return toolOk({ count: sliced.length, totalMatched: items.length, articles: sliced });
    }

    case 'get_article': {
      await promoteDueScheduledArticles(d1);
      const row = await getBlogPostByIdOrSlug(d1, String(args.id_or_slug || ''));
      if (!row) throw new Error('Article not found.');
      const article = serializeBlogRow(row);
      return toolOk({
        article,
        seoAudit: analyzeArticleSeo(article),
        jsonLd: buildArticleJsonLd(article, origin),
      });
    }

    case 'create_article': {
      const title = String(args.title || '').trim();
      if (!title) throw new Error('title is required');
      const nowIso = new Date().toISOString();
      const id = crypto.randomUUID();
      const baseSlug = slugifyTitle(String(args.slug || title));
      let slug = baseSlug;
      const existing = await db
        .select({ id: blogPosts.id })
        .from(blogPosts)
        .where(eq(blogPosts.slug, slug))
        .limit(1);
      if (existing[0]) slug = `${baseSlug}-${id.slice(0, 6)}`;

      const rawHtml = args.content_html
        ? sanitizeArticleHtml(String(args.content_html))
        : markdownOrHtmlToArticleHtml(String(args.content_markdown ?? ''));
      const metrics = computeContentMetrics(rawHtml);
      const tags = Array.isArray(args.tags) ? args.tags.map(String) : [];
      const seoTags = Array.isArray(args.seo_tags)
        ? args.seo_tags.map(String)
        : tags;
      const status = String(args.status || 'draft');
      const scheduledAt = args.scheduled_at
        ? new Date(String(args.scheduled_at)).toISOString()
        : null;
      const publishedAt = status === 'published' ? nowIso : null;
      const cleanOrigin = origin.replace(/\/+$/, '');
      const coverImageUrl = args.cover_image_url
        ? String(args.cover_image_url).trim()
        : null;
      const coverImageAlt = args.cover_image_alt
        ? String(args.cover_image_alt).trim()
        : null;
      const excerpt =
        args.excerpt !== undefined && String(args.excerpt).trim()
          ? String(args.excerpt).trim()
          : metrics.autoExcerpt;
      const seoTitle = args.seo_title ? String(args.seo_title) : title;
      const seoDescription = args.seo_description
        ? String(args.seo_description)
        : excerpt;
      const seoFocusKeyword = args.focus_keyword
        ? String(args.focus_keyword)
        : '';
      const canonicalUrl = args.canonical_url
        ? String(args.canonical_url).trim()
        : `${cleanOrigin}/blog/${slug}`;
      const ogTitle = args.og_title ? String(args.og_title) : seoTitle;
      const ogDescription = args.og_description
        ? String(args.og_description)
        : seoDescription;
      const ogImageUrl = args.og_image_url
        ? String(args.og_image_url).trim()
        : coverImageUrl;
      const twitterCard =
        args.twitter_card === 'summary' ? 'summary' : 'summary_large_image';
      const robots = args.robots ? String(args.robots).trim() : 'index, follow';
      const schemaType =
        args.schema_type === 'Article' ||
        args.schema_type === 'BlogPosting' ||
        args.schema_type === 'NewsArticle'
          ? args.schema_type
          : 'TechArticle';

      const audit = analyzeArticleSeo({
        title,
        slug,
        contentHtml: rawHtml,
        coverImageUrl,
        coverImageAlt,
        seoTitle,
        seoDescription,
        seoFocusKeyword,
        seoTags,
        canonicalUrl,
        ogTitle,
      });

      const record = {
        id,
        slug,
        title,
        subtitle: String(args.subtitle ?? ''),
        excerpt,
        contentHtml: rawHtml,
        contentJson: null,
        coverImageUrl,
        coverImageAlt,
        category: String(args.category ?? 'Engineering'),
        tagsJson: JSON.stringify(tags),
        authorName: args.author_name
          ? String(args.author_name).trim()
          : 'GPTX.VIP MCP Agent',
        authorAvatarUrl: null,
        authorBio: args.author_bio ? String(args.author_bio).trim() : null,
        status,
        featured: args.featured ? 1 : 0,
        readingTimeMinutes: metrics.readingTimeMinutes,
        wordCount: metrics.wordCount,
        seoTitle,
        seoDescription,
        canonicalUrl,
        scheduledAt,
        seoFocusKeyword,
        seoTagsJson: JSON.stringify(seoTags),
        ogTitle,
        ogDescription,
        ogImageUrl,
        twitterCard,
        robots,
        schemaType,
        seoScore: audit.score,
        embeddedSvgIdsJson: JSON.stringify(extractEmbeddedSvgIds(rawHtml)),
        embeddedWidgetIdsJson: JSON.stringify(
          listHybridWidgetShortcodes(rawHtml)
        ),
        publishedAt,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await db.insert(blogPosts).values(record);
      if (status === 'published') {
        await maybeAutoPingIndexNowUrls(
          d1,
          [`${cleanOrigin}/blog/${slug}`],
          cleanOrigin,
          actorId,
          'auto_publish'
        );
      }
      return toolOk({
        created: true,
        article: serializeBlogRow(record),
        seoAudit: audit,
        url: `${cleanOrigin}/blog/${slug}`,
      });
    }

    case 'update_article': {
      const existing = await getBlogPostByIdOrSlug(
        d1,
        String(args.id_or_slug || '')
      );
      if (!existing) throw new Error('Article not found.');
      const cleanOrigin = origin.replace(/\/+$/, '');
      const nextHtml =
        args.content_html !== undefined
          ? sanitizeArticleHtml(String(args.content_html))
          : args.content_markdown !== undefined
            ? markdownOrHtmlToArticleHtml(String(args.content_markdown))
            : existing.contentHtml;
      const metrics = computeContentMetrics(nextHtml);
      const nextTitle = args.title ? String(args.title).trim() : existing.title;
      let nextSlug = existing.slug;
      if (args.slug !== undefined && String(args.slug).trim()) {
        const candidate = slugifyTitle(String(args.slug).trim());
        if (candidate && candidate !== existing.slug) {
          const collision = await db
            .select({ id: blogPosts.id })
            .from(blogPosts)
            .where(and(eq(blogPosts.slug, candidate), ne(blogPosts.id, existing.id)))
            .limit(1);
          if (collision[0]) {
            throw new Error(`Slug "${candidate}" is already used by another article.`);
          }
          nextSlug = candidate;
        }
      }
      const nextStatus = args.status ? String(args.status) : existing.status;
      const nowIso = new Date().toISOString();
      const nextTags = Array.isArray(args.tags)
        ? args.tags.map(String)
        : (JSON.parse(existing.tagsJson || '[]') as string[]);
      const nextSeoTags = Array.isArray(args.seo_tags)
        ? args.seo_tags.map(String)
        : (JSON.parse(existing.seoTagsJson || '[]') as string[]);
      const nextCoverUrl =
        args.cover_image_url !== undefined
          ? String(args.cover_image_url).trim() || null
          : existing.coverImageUrl;
      const nextCoverAlt =
        args.cover_image_alt !== undefined
          ? String(args.cover_image_alt).trim() || null
          : existing.coverImageAlt;
      const nextExcerpt =
        args.excerpt !== undefined
          ? String(args.excerpt).trim() || metrics.autoExcerpt
          : existing.excerpt || metrics.autoExcerpt;
      const nextSeoTitle =
        args.seo_title !== undefined
          ? String(args.seo_title)
          : existing.seoTitle;
      const nextSeoDesc =
        args.seo_description !== undefined
          ? String(args.seo_description)
          : existing.seoDescription;
      const nextFocusKw =
        args.focus_keyword !== undefined
          ? String(args.focus_keyword)
          : existing.seoFocusKeyword;
      const nextCanonical =
        args.canonical_url !== undefined
          ? String(args.canonical_url).trim() || `${cleanOrigin}/blog/${nextSlug}`
          : existing.canonicalUrl || `${cleanOrigin}/blog/${nextSlug}`;
      const nextOgTitle =
        args.og_title !== undefined ? String(args.og_title) : existing.ogTitle;
      const nextOgDesc =
        args.og_description !== undefined
          ? String(args.og_description)
          : existing.ogDescription;
      const nextOgImage =
        args.og_image_url !== undefined
          ? String(args.og_image_url).trim() || null
          : existing.ogImageUrl;
      const nextTwitter =
        args.twitter_card === 'summary' || args.twitter_card === 'summary_large_image'
          ? args.twitter_card
          : existing.twitterCard;
      const nextRobots =
        args.robots !== undefined ? String(args.robots).trim() : existing.robots;
      const nextSchema =
        args.schema_type === 'Article' ||
        args.schema_type === 'TechArticle' ||
        args.schema_type === 'BlogPosting' ||
        args.schema_type === 'NewsArticle'
          ? args.schema_type
          : existing.schemaType;

      const audit = analyzeArticleSeo({
        title: nextTitle,
        slug: nextSlug,
        contentHtml: nextHtml,
        coverImageUrl: nextCoverUrl,
        coverImageAlt: nextCoverAlt,
        seoTitle: nextSeoTitle || nextTitle,
        seoDescription: nextSeoDesc || nextExcerpt,
        seoFocusKeyword: nextFocusKw,
        seoTags: nextSeoTags,
        canonicalUrl: nextCanonical,
        ogTitle: nextOgTitle || nextSeoTitle || nextTitle,
      });

      const updated = {
        ...existing,
        title: nextTitle,
        slug: nextSlug,
        subtitle:
          args.subtitle !== undefined ? String(args.subtitle) : existing.subtitle,
        excerpt: nextExcerpt,
        contentHtml: nextHtml,
        coverImageUrl: nextCoverUrl,
        coverImageAlt: nextCoverAlt,
        category:
          args.category !== undefined
            ? String(args.category).trim() || existing.category
            : existing.category,
        tagsJson: JSON.stringify(nextTags),
        authorName:
          args.author_name !== undefined
            ? String(args.author_name).trim() || existing.authorName
            : existing.authorName,
        authorBio:
          args.author_bio !== undefined
            ? String(args.author_bio).trim() || null
            : existing.authorBio,
        featured:
          typeof args.featured === 'boolean'
            ? args.featured
              ? 1
              : 0
            : existing.featured,
        status: nextStatus,
        scheduledAt:
          args.scheduled_at !== undefined
            ? new Date(String(args.scheduled_at)).toISOString()
            : existing.scheduledAt,
        publishedAt:
          nextStatus === 'published'
            ? existing.publishedAt ?? nowIso
            : existing.publishedAt,
        readingTimeMinutes: metrics.readingTimeMinutes,
        wordCount: metrics.wordCount,
        seoTitle: nextSeoTitle,
        seoDescription: nextSeoDesc,
        canonicalUrl: nextCanonical,
        seoFocusKeyword: nextFocusKw,
        seoTagsJson: JSON.stringify(nextSeoTags),
        ogTitle: nextOgTitle,
        ogDescription: nextOgDesc,
        ogImageUrl: nextOgImage,
        twitterCard: nextTwitter,
        robots: nextRobots,
        schemaType: nextSchema,
        seoScore: audit.score,
        embeddedSvgIdsJson: JSON.stringify(extractEmbeddedSvgIds(nextHtml)),
        embeddedWidgetIdsJson: JSON.stringify(
          listHybridWidgetShortcodes(nextHtml)
        ),
        updatedAt: nowIso,
      };
      await db
        .update(blogPosts)
        .set(updated)
        .where(eq(blogPosts.id, existing.id));

      let autoRedirectCreated = false;
      if (nextSlug !== existing.slug && existing.status === 'published') {
        const seoSettings = await getSeoSuiteSettings(d1);
        if (seoSettings.autoRedirectOnSlugChange) {
          await upsertSeoRedirect(
            d1,
            {
              sourcePath: `/blog/${existing.slug}`,
              targetUrl: `/blog/${nextSlug}`,
              statusCode: 301,
              note: 'Auto slug-change redirect via MCP',
            },
            actorId,
            'auto_slug'
          ).catch(() => {});
          autoRedirectCreated = true;
        }
      }

      if (nextStatus === 'published' && existing.status !== 'published') {
        await maybeAutoPingIndexNowUrls(
          d1,
          [`${cleanOrigin}/blog/${nextSlug}`],
          cleanOrigin,
          actorId,
          'auto_publish'
        );
      }

      return toolOk({
        updated: true,
        autoRedirectCreated,
        article: serializeBlogRow(updated),
        seoAudit: audit,
      });
    }

    case 'delete_article': {
      const existing = await getBlogPostByIdOrSlug(
        d1,
        String(args.id_or_slug || '')
      );
      if (!existing) return toolOk({ deleted: false });
      await db.delete(blogPosts).where(eq(blogPosts.id, existing.id));
      return toolOk({ deleted: true, id: existing.id, slug: existing.slug });
    }

    case 'insert_image_into_article': {
      const res = await insertImageIntoBlogPost(
        d1,
        String(args.id_or_slug || ''),
        {
          imageIdOrKey: args.image_id_or_key
            ? String(args.image_id_or_key)
            : undefined,
          imageUrl: args.image_url ? String(args.image_url) : undefined,
          placement: args.placement === 'cover' ? 'cover' : 'body',
          position: args.position as
            | 'append'
            | 'prepend'
            | 'after_first_paragraph'
            | 'after_heading'
            | 'before_heading'
            | undefined,
          headingMatch: args.heading_match
            ? String(args.heading_match)
            : undefined,
          altText: args.alt_text !== undefined ? String(args.alt_text) : undefined,
          caption: args.caption !== undefined ? String(args.caption) : undefined,
        }
      );
      return toolOk(res);
    }

    case 'schedule_article': {
      const existing = await getBlogPostByIdOrSlug(
        d1,
        String(args.id_or_slug || '')
      );
      if (!existing) throw new Error('Article not found.');
      const sched = new Date(String(args.scheduled_at || ''));
      if (Number.isNaN(sched.getTime())) {
        throw new Error('Invalid scheduled_at timestamp.');
      }
      const updated = {
        ...existing,
        status: 'scheduled',
        scheduledAt: sched.toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await db
        .update(blogPosts)
        .set(updated)
        .where(eq(blogPosts.id, existing.id));
      return toolOk({ scheduled: true, article: serializeBlogRow(updated) });
    }

    case 'publish_article': {
      const existing = await getBlogPostByIdOrSlug(
        d1,
        String(args.id_or_slug || '')
      );
      if (!existing) throw new Error('Article not found.');
      const nowIso = new Date().toISOString();
      const updated = {
        ...existing,
        status: 'published',
        publishedAt: existing.publishedAt ?? nowIso,
        updatedAt: nowIso,
      };
      await db
        .update(blogPosts)
        .set(updated)
        .where(eq(blogPosts.id, existing.id));
      const cleanOrigin = origin.replace(/\/+$/, '');
      await maybeAutoPingIndexNowUrls(
        d1,
        [`${cleanOrigin}/blog/${updated.slug}`],
        cleanOrigin,
        actorId,
        'auto_publish'
      );
      return toolOk({
        published: true,
        article: serializeBlogRow(updated),
        url: `${cleanOrigin}/blog/${updated.slug}`,
      });
    }

    case 'publish_due_scheduled_articles': {
      const result = await promoteDueScheduledArticles(d1);
      return toolOk(result);
    }

    case 'update_article_seo': {
      const existing = await getBlogPostByIdOrSlug(
        d1,
        String(args.id_or_slug || '')
      );
      if (!existing) throw new Error('Article not found.');
      const nextSeoTitle =
        args.seo_title !== undefined
          ? String(args.seo_title)
          : existing.seoTitle;
      const nextSeoDesc =
        args.seo_description !== undefined
          ? String(args.seo_description)
          : existing.seoDescription;
      const nextFocusKw =
        args.focus_keyword !== undefined
          ? String(args.focus_keyword)
          : existing.seoFocusKeyword;
      const nextSeoTags = Array.isArray(args.seo_tags)
        ? args.seo_tags.map(String)
        : (JSON.parse(existing.seoTagsJson || '[]') as string[]);
      const nextCanonical =
        args.canonical_url !== undefined
          ? String(args.canonical_url)
          : existing.canonicalUrl;
      const nextOgTitle =
        args.og_title !== undefined ? String(args.og_title) : existing.ogTitle;
      const nextOgDesc =
        args.og_description !== undefined
          ? String(args.og_description)
          : existing.ogDescription;
      const nextOgImage =
        args.og_image_url !== undefined
          ? String(args.og_image_url).trim() || null
          : existing.ogImageUrl;
      const nextTwitter =
        args.twitter_card === 'summary' || args.twitter_card === 'summary_large_image'
          ? args.twitter_card
          : existing.twitterCard;
      const nextRobots =
        args.robots !== undefined ? String(args.robots) : existing.robots;
      const nextSchema =
        args.schema_type !== undefined
          ? String(args.schema_type)
          : existing.schemaType;

      const cleanOrigin = origin.replace(/\/+$/, '');
      const audit = analyzeArticleSeo({
        title: existing.title,
        slug: existing.slug,
        contentHtml: existing.contentHtml,
        coverImageUrl: existing.coverImageUrl,
        coverImageAlt: existing.coverImageAlt,
        seoTitle: nextSeoTitle || existing.title,
        seoDescription: nextSeoDesc || existing.excerpt,
        seoFocusKeyword: nextFocusKw,
        seoTags: nextSeoTags,
        canonicalUrl: nextCanonical || `${cleanOrigin}/blog/${existing.slug}`,
        ogTitle: nextOgTitle || nextSeoTitle || existing.title,
      });

      const updated = {
        ...existing,
        seoTitle: nextSeoTitle,
        seoDescription: nextSeoDesc,
        seoFocusKeyword: nextFocusKw,
        seoTagsJson: JSON.stringify(nextSeoTags),
        canonicalUrl: nextCanonical,
        ogTitle: nextOgTitle,
        ogDescription: nextOgDesc,
        ogImageUrl: nextOgImage,
        twitterCard: nextTwitter,
        robots: nextRobots,
        schemaType: nextSchema,
        seoScore: audit.score,
        updatedAt: new Date().toISOString(),
      };
      await db
        .update(blogPosts)
        .set(updated)
        .where(eq(blogPosts.id, existing.id));
      return toolOk({
        updated: true,
        article: serializeBlogRow(updated),
        seoAudit: audit,
      });
    }

    case 'list_svg_visual_components': {
      const [plugins, components] = await Promise.all([
        listPluginsWithCounts(d1),
        listSvgComponents(d1, {
          pluginName: args.plugin_name ? String(args.plugin_name) : undefined,
          category: args.category ? String(args.category) : undefined,
          search: args.search ? String(args.search) : undefined,
        }),
      ]);
      return toolOk({ plugins, count: components.length, components });
    }

    case 'get_svg_visual_component': {
      const component = await getSvgComponentById(
        d1,
        String(args.component_id || '')
      );
      if (!component) throw new Error('SVG component not found.');
      return toolOk({
        component,
        shortcode: `{{svg:${component.componentId}}}`,
      });
    }

    case 'create_svg_visual_component': {
      const component = await upsertSvgComponent(
        d1,
        {
          pluginName: args.plugin_name ? String(args.plugin_name) : undefined,
          componentId: String(args.component_id || ''),
          title: String(args.title || ''),
          description: args.description ? String(args.description) : undefined,
          category: args.category ? String(args.category) : undefined,
          viewBox: args.view_box ? String(args.view_box) : undefined,
          svgTemplate: String(args.svg_template || ''),
          controls: Array.isArray(args.controls)
            ? (args.controls as SvgVisualControlSpec[])
            : [],
          caption: args.caption ? String(args.caption) : undefined,
          tags: Array.isArray(args.tags) ? args.tags.map(String) : undefined,
          sourceType: 'mcp_agent',
        },
        actorId
      );
      return toolOk({
        created: true,
        component,
        shortcode: `{{svg:${component.componentId}}}`,
      });
    }

    case 'update_svg_visual_component': {
      const existing = await getSvgComponentById(
        d1,
        String(args.component_id || '')
      );
      if (!existing) throw new Error('SVG component not found.');
      const component = await upsertSvgComponent(
        d1,
        {
          pluginName: args.plugin_name ? String(args.plugin_name) : existing.pluginName,
          componentId: existing.componentId,
          title: args.title !== undefined ? String(args.title) : existing.title,
          description:
            args.description !== undefined
              ? String(args.description)
              : existing.description,
          category:
            args.category !== undefined ? String(args.category) : existing.category,
          viewBox:
            args.view_box !== undefined ? String(args.view_box) : existing.viewBox,
          svgTemplate:
            args.svg_template !== undefined
              ? String(args.svg_template)
              : existing.svgTemplate,
          controls: Array.isArray(args.controls)
            ? (args.controls as SvgVisualControlSpec[])
            : existing.controls,
          caption:
            args.caption !== undefined ? String(args.caption) : existing.caption,
          tags: Array.isArray(args.tags) ? args.tags.map(String) : existing.tags,
          sourceType: existing.sourceType,
        },
        actorId
      );
      return toolOk({
        updated: true,
        component,
        shortcode: `{{svg:${component.componentId}}}`,
      });
    }

    case 'delete_svg_visual_component': {
      const deleted = await deleteSvgComponent(
        d1,
        String(args.component_id || '')
      );
      return toolOk({ deleted });
    }

    case 'insert_svg_visual_into_article': {
      const res = await insertSvgVisualIntoBlogPost(
        d1,
        String(args.id_or_slug || ''),
        String(args.component_id || ''),
        {
          position: args.position as
            | 'append'
            | 'prepend'
            | 'after_first_paragraph'
            | 'after_heading'
            | 'before_heading'
            | undefined,
          afterHeadingText: args.after_heading_text
            ? String(args.after_heading_text)
            : undefined,
        }
      );
      return toolOk(res);
    }

    case 'list_plugins': {
      const plugins = await listAllPluginSettings(d1);
      return toolOk({ count: plugins.length, plugins });
    }

    case 'get_plugin_settings': {
      const plugin = await getPluginSettings(d1, String(args.plugin_name || ''));
      if (!plugin) throw new Error('Plugin not found.');
      return toolOk({ plugin });
    }

    case 'update_plugin_settings': {
      const plugin = await upsertPluginSettings(
        d1,
        String(args.plugin_name || ''),
        {
          enabled:
            typeof args.enabled === 'boolean' ? args.enabled : undefined,
          settings:
            args.settings && typeof args.settings === 'object'
              ? (args.settings as Record<string, unknown>)
              : undefined,
          merge: true,
        },
        actorId
      );
      return toolOk({ updated: true, plugin });
    }

    case 'reset_plugin_settings': {
      const result = await resetPluginSettings(
        d1,
        String(args.plugin_name || '')
      );
      return toolOk(result);
    }

    case 'get_seo_suite_settings': {
      const settings = await getSeoSuiteSettings(d1);
      return toolOk({
        settings,
        robotsWarnings: auditRobotsTxtSafety(settings.robotsTxt, origin),
      });
    }

    case 'update_seo_suite_settings': {
      const current = await getSeoSuiteSettings(d1);
      const patch: Record<string, unknown> = { ...current };
      const pick = (snake: string, camel: string) =>
        args[snake] !== undefined ? args[snake] : args[camel];

      const setStr = (snake: string, camel: string, target: string) => {
        const val = pick(snake, camel);
        if (val !== undefined) patch[target] = String(val);
      };
      const setBool = (snake: string, camel: string, target: string) => {
        const val = pick(snake, camel);
        if (typeof val === 'boolean') patch[target] = val;
      };

      setBool('enabled', 'enabled', 'enabled');
      setStr('site_name', 'siteName', 'siteName');
      setStr('title_separator', 'titleSeparator', 'titleSeparator');
      setStr('home_title', 'homeTitle', 'homeTitle');
      setStr('home_description', 'homeDescription', 'homeDescription');
      setStr('articles_title_template', 'articlesTitleTemplate', 'articlesTitleTemplate');
      setStr('default_og_image_url', 'defaultOgImageUrl', 'defaultOgImageUrl');
      setStr('twitter_handle', 'twitterHandle', 'twitterHandle');
      setStr('default_robots', 'defaultRobots', 'defaultRobots');
      setStr('google_site_verification', 'googleSiteVerification', 'googleSiteVerification');
      setStr('bing_site_verification', 'bingSiteVerification', 'bingSiteVerification');
      setStr('yandex_verification', 'yandexVerification', 'yandexVerification');
      setStr('pinterest_verification', 'pinterestVerification', 'pinterestVerification');
      setStr('robots_txt', 'robotsTxt', 'robotsTxt');
      setBool('sitemap_enabled', 'sitemapEnabled', 'sitemapEnabled');
      setBool('sitemap_include_images', 'sitemapIncludeImages', 'sitemapIncludeImages');
      setBool('sitemap_exclude_noindex', 'sitemapExcludeNoindex', 'sitemapExcludeNoindex');
      setBool('sitemap_include_legal_pages', 'sitemapIncludeLegalPages', 'sitemapIncludeLegalPages');
      setBool('sitemap_include_catalog', 'sitemapIncludeCatalog', 'sitemapIncludeCatalog');
      setStr('catalog_title_template', 'catalogTitleTemplate', 'catalogTitleTemplate');
      setStr('catalog_default_description', 'catalogDefaultDescription', 'catalogDefaultDescription');
      setBool('auto_redirect_on_slug_change', 'autoRedirectOnSlugChange', 'autoRedirectOnSlugChange');
      setBool('monitor_404_enabled', 'monitor404Enabled', 'monitor404Enabled');
      setBool('schema_breadcrumbs_enabled', 'schemaBreadcrumbsEnabled', 'schemaBreadcrumbsEnabled');
      setBool('schema_faq_auto_extract', 'schemaFaqAutoExtract', 'schemaFaqAutoExtract');
      setBool('indexnow_enabled', 'indexNowEnabled', 'indexNowEnabled');
      setStr('indexnow_key', 'indexNowKey', 'indexNowKey');
      setBool('indexnow_auto_ping_on_publish', 'indexNowAutoPingOnPublish', 'indexNowAutoPingOnPublish');
      setStr('indexnow_endpoint', 'indexNowEndpoint', 'indexNowEndpoint');
      if (pick('generate_indexnow_key', 'generateIndexNowKey') === true) {
        patch.indexNowKey = generateIndexNowKey();
      }

      const next = normalizeSeoSuiteSettings(patch, Boolean(patch.enabled));
      await upsertPluginSettings(
        d1,
        'seo-suite',
        {
          enabled: next.enabled,
          settings: next as unknown as Record<string, unknown>,
          merge: false,
        },
        actorId
      );
      return toolOk({
        updated: true,
        settings: next,
        robotsWarnings: auditRobotsTxtSafety(next.robotsTxt, origin),
      });
    }

    case 'update_robots_txt': {
      const current = await getSeoSuiteSettings(d1);
      const next = normalizeSeoSuiteSettings(
        { ...current, robotsTxt: String(args.robots_txt || '') },
        current.enabled
      );
      await upsertPluginSettings(
        d1,
        'seo-suite',
        {
          enabled: next.enabled,
          settings: next as unknown as Record<string, unknown>,
          merge: false,
        },
        actorId
      );
      return toolOk({
        updated: true,
        robotsTxt: next.robotsTxt,
        warnings: auditRobotsTxtSafety(next.robotsTxt, origin),
      });
    }

    case 'list_seo_redirects': {
      const redirects = await listSeoRedirects(d1, {
        search: args.search ? String(args.search) : undefined,
      });
      return toolOk({ count: redirects.length, redirects });
    }

    case 'upsert_seo_redirect': {
      const redirect = await upsertSeoRedirect(
        d1,
        {
          sourcePath: String(args.source_path || ''),
          targetUrl: args.target_url ? String(args.target_url) : undefined,
          statusCode:
            args.status_code !== undefined ? Number(args.status_code) : 301,
          matchType: args.match_type ? String(args.match_type) : 'exact',
          enabled: typeof args.enabled === 'boolean' ? args.enabled : true,
          note: args.note ? String(args.note) : '',
        },
        actorId,
        'mcp_agent'
      );
      return toolOk({ upserted: true, redirect });
    }

    case 'delete_seo_redirect': {
      const deleted = await deleteSeoRedirect(
        d1,
        String(args.id_or_source_path || '')
      );
      return toolOk({ deleted });
    }

    case 'list_seo_404_logs': {
      const logs = await listSeo404Logs(d1, {
        includeResolved: Boolean(args.include_resolved),
      });
      return toolOk({ count: logs.length, logs });
    }

    case 'resolve_404_with_redirect': {
      const res = await resolve404WithRedirect(
        d1,
        String(args.id_or_path || ''),
        String(args.target_url || ''),
        Number(args.status_code ?? 301),
        actorId,
        'mcp_agent'
      );
      return toolOk(res);
    }

    case 'run_sitewide_seo_audit': {
      const [report, catalogSeoAudit] = await Promise.all([
        runFullSitewideSeoAudit(d1),
        getCatalogSeoAudit(d1),
      ]);
      return toolOk({ ...report, catalogSeoAudit });
    }

    case 'suggest_internal_links': {
      const suggestions = await suggestInternalLinks(
        d1,
        String(args.id_or_slug || '')
      );
      return toolOk({ count: suggestions.length, suggestions });
    }

    case 'submit_indexnow_urls': {
      const res = await submitIndexNowUrls(
        d1,
        Array.isArray(args.urls) ? args.urls.map(String) : [],
        origin,
        {
          triggerSource: 'mcp_agent',
          actorId,
          dryRun: Boolean(args.dry_run),
          force: Boolean(args.force),
        }
      );
      return toolOk(res);
    }

    case 'list_indexnow_logs': {
      const logs = await listIndexNowLogs(d1);
      return toolOk({ count: logs.length, logs });
    }

    case 'list_hybrid_widgets': {
      const widgets = await listHybridWidgets(d1, {
        category: args.category ? String(args.category) : undefined,
        search: args.search ? String(args.search) : undefined,
      });
      return toolOk({ count: widgets.length, widgets });
    }

    case 'get_hybrid_widget': {
      const widget = await getHybridWidgetByIdOrSlug(
        d1,
        String(args.widget_id || '')
      );
      if (!widget) throw new Error('Hybrid widget not found.');
      return toolOk({
        widget,
        shortcode: hybridWidgetShortcode(widget.widgetId),
      });
    }

    case 'create_hybrid_widget': {
      const widget = await upsertHybridWidget(
        d1,
        {
          widgetId: String(args.widget_id || ''),
          name: String(args.name || ''),
          description: args.description ? String(args.description) : undefined,
          category: args.category ? String(args.category) : 'panel',
          htmlMarkup: String(args.html_markup || ''),
          defaultValues:
            args.default_values && typeof args.default_values === 'object'
              ? (args.default_values as Record<string, string>)
              : undefined,
          tags: Array.isArray(args.tags) ? args.tags.map(String) : undefined,
        },
        actorId,
        'mcp_agent'
      );
      return toolOk({
        created: true,
        widget,
        shortcode: hybridWidgetShortcode(widget.widgetId),
      });
    }

    case 'update_hybrid_widget': {
      const existing = await getHybridWidgetByIdOrSlug(
        d1,
        String(args.widget_id || '')
      );
      if (!existing) throw new Error('Hybrid widget not found.');
      const widget = await upsertHybridWidget(
        d1,
        {
          widgetId: existing.widgetId,
          name: args.name !== undefined ? String(args.name) : existing.name,
          description:
            args.description !== undefined
              ? String(args.description)
              : existing.description,
          category:
            args.category !== undefined ? String(args.category) : existing.category,
          htmlMarkup:
            args.html_markup !== undefined
              ? String(args.html_markup)
              : existing.htmlMarkup,
          defaultValues:
            args.default_values && typeof args.default_values === 'object'
              ? (args.default_values as Record<string, string>)
              : existing.defaultValues,
          tags: Array.isArray(args.tags) ? args.tags.map(String) : existing.tags,
        },
        actorId,
        existing.sourceType === 'admin_ui' ? 'admin_ui' : 'mcp_agent'
      );
      return toolOk({
        updated: true,
        widget,
        shortcode: hybridWidgetShortcode(widget.widgetId),
      });
    }

    case 'delete_hybrid_widget': {
      const deleted = await deleteHybridWidget(d1, String(args.widget_id || ''));
      return toolOk({ deleted });
    }

    case 'insert_hybrid_widget_into_article': {
      const res = await insertHybridWidgetIntoBlogPost(
        d1,
        String(args.id_or_slug || ''),
        String(args.widget_id || ''),
        {
          position: args.position as
            | 'append'
            | 'prepend'
            | 'after_first_paragraph'
            | 'after_heading'
            | 'before_heading'
            | undefined,
          afterHeadingText: args.after_heading_text
            ? String(args.after_heading_text)
            : undefined,
        }
      );
      return toolOk(res);
    }

    case 'create_equation_widget': {
      const built = buildEquationWidgetMarkup({
        widgetId: String(args.widget_id || ''),
        name: String(args.name || ''),
        domain: args.domain ? String(args.domain) : undefined,
        title: String(args.title || ''),
        latex: String(args.latex || ''),
        intuition: args.intuition ? String(args.intuition) : undefined,
        variables: Array.isArray(args.variables)
          ? (args.variables as Array<{
              symbol: string;
              meaning: string;
              unit: string;
            }>)
          : undefined,
        derivationSteps: Array.isArray(args.derivation_steps)
          ? args.derivation_steps.map(String)
          : undefined,
      });
      const widget = await upsertHybridWidget(d1, built, actorId, 'mcp_agent');
      return toolOk({
        created: true,
        widget,
        shortcode: hybridWidgetShortcode(widget.widgetId),
      });
    }

    case 'create_experiment_widget': {
      const built = buildExperimentWidgetMarkup({
        widgetId: String(args.widget_id || ''),
        name: String(args.name || ''),
        level: args.level ? String(args.level) : undefined,
        title: String(args.title || ''),
        objective: String(args.objective || ''),
        governingLatex: args.governing_latex
          ? String(args.governing_latex)
          : undefined,
        apparatus: Array.isArray(args.apparatus)
          ? args.apparatus.map(String)
          : undefined,
        procedureSteps: Array.isArray(args.procedure_steps)
          ? args.procedure_steps.map(String)
          : undefined,
      });
      const widget = await upsertHybridWidget(d1, built, actorId, 'mcp_agent');
      return toolOk({
        created: true,
        widget,
        shortcode: hybridWidgetShortcode(widget.widgetId),
      });
    }

    case 'create_svg_mcq_quiz_widget': {
      const built = buildVisualSvgMcqWidgetMarkup({
        widgetId: String(args.widget_id || ''),
        name: String(args.name || ''),
        topicBadge: args.topic_badge ? String(args.topic_badge) : undefined,
        questionPrompt: String(args.question_prompt || ''),
        questionLatex: args.question_latex
          ? String(args.question_latex)
          : undefined,
        options: Array.isArray(args.options)
          ? (args.options as Array<{
              label: string;
              svgMarkup: string;
              explanation?: string;
            }>)
          : [],
        correctIndex: Number(args.correct_index ?? 0),
      });
      const widget = await upsertHybridWidget(d1, built, actorId, 'mcp_agent');
      return toolOk({
        created: true,
        widget,
        shortcode: hybridWidgetShortcode(widget.widgetId),
      });
    }

    // --- Media Gallery Tools ---
    case 'list_media_collections': {
      const data = await listMediaCollections(d1);
      return toolOk(data);
    }

    case 'create_media_collection': {
      const collection = await createMediaCollection(
        d1,
        {
          name: String(args.name || ''),
          slug: args.slug ? String(args.slug) : undefined,
          description: args.description ? String(args.description) : undefined,
          color: args.color ? String(args.color) : undefined,
        },
        actorId,
        'mcp_agent'
      );
      return toolOk({ created: true, collection });
    }

    case 'update_media_collection': {
      const collection = await updateMediaCollection(
        d1,
        String(args.id_or_slug || ''),
        {
          name: args.name !== undefined ? String(args.name) : undefined,
          slug: args.slug !== undefined ? String(args.slug) : undefined,
          description:
            args.description !== undefined ? String(args.description) : undefined,
          color: args.color !== undefined ? String(args.color) : undefined,
        }
      );
      if (!collection) throw new Error('Media collection not found.');
      return toolOk({ updated: true, collection });
    }

    case 'delete_media_collection': {
      const deleted = await deleteMediaCollection(
        d1,
        String(args.id_or_slug || '')
      );
      return toolOk({ deleted });
    }

    case 'list_media_images': {
      const assets = await listGalleryImages(d1, {
        search: args.search ? String(args.search) : undefined,
        collectionId: args.collection_id
          ? String(args.collection_id)
          : undefined,
        limit: args.limit ? Number(args.limit) : undefined,
      });
      return toolOk({ count: assets.length, assets });
    }

    case 'upload_media_image': {
      const { asset, watermarkReport } = await uploadGalleryImageWithReport(
        d1,
        env.BUCKET,
        {
          filename: String(args.filename || 'mcp-image'),
          base64Data: args.base64_data ? String(args.base64_data) : undefined,
          sourceUrl: args.source_url ? String(args.source_url) : undefined,
          mimeType: args.mime_type ? String(args.mime_type) : undefined,
          altText: args.alt_text ? String(args.alt_text) : '',
          caption: args.caption ? String(args.caption) : '',
          tags: Array.isArray(args.tags) ? args.tags.map(String) : [],
          collectionId: args.collection_id
            ? String(args.collection_id)
            : undefined,
          skipWatermarkCheck: args.skip_watermark_check === true,
          sourceType: 'mcp_agent',
        },
        actorId
      );
      return toolOk({ uploaded: true, asset, watermarkReport });
    }

    case 'scan_and_clean_media_watermarks': {
      const wmOpts = {
        dryRun: args.dry_run === true,
        removeVisibleWatermark:
          args.remove_visible_watermark !== undefined
            ? Boolean(args.remove_visible_watermark)
            : true,
        stripAiMetadata:
          args.strip_ai_metadata !== undefined
            ? Boolean(args.strip_ai_metadata)
            : true,
        disruptHiddenWatermark:
          args.disrupt_hidden_watermark !== undefined
            ? Boolean(args.disrupt_hidden_watermark)
            : true,
      };
      if (args.id_or_key) {
        const { asset, report } = await scanAndCleanMediaAsset(
          d1,
          env.BUCKET,
          String(args.id_or_key),
          wmOpts
        );
        return toolOk({ asset, report });
      }
      const summary = await scanAndCleanAllMediaAssets(d1, env.BUCKET, {
        ...wmOpts,
        limit: args.limit ? Number(args.limit) : undefined,
      });
      return toolOk(summary);
    }

    case 'update_media_image': {
      const asset = await updateGalleryImageMeta(
        d1,
        String(args.id_or_key || ''),
        {
          altText: args.alt_text !== undefined ? String(args.alt_text) : undefined,
          caption: args.caption !== undefined ? String(args.caption) : undefined,
          tags: Array.isArray(args.tags) ? args.tags.map(String) : undefined,
          collectionId:
            args.collection_id !== undefined
              ? String(args.collection_id) || null
              : undefined,
        }
      );
      if (!asset) throw new Error('Media image not found.');
      return toolOk({ updated: true, asset });
    }

    case 'delete_media_image': {
      const deleted = await deleteGalleryImage(
        d1,
        env.BUCKET,
        String(args.id_or_key || '')
      );
      return toolOk({ deleted });
    }

    // --- Prompt Catalog Tools ---
    case 'list_prompt_categories': {
      const categories = await listPromptCategories(d1, {
        status: args.status ? String(args.status) : undefined,
        search: args.search ? String(args.search) : undefined,
      });
      return toolOk({ count: categories.length, categories });
    }

    case 'get_prompt_category': {
      const category = await getPromptCategoryByIdOrSlug(
        d1,
        String(args.id_or_slug || '')
      );
      if (!category) throw new Error('Prompt category not found.');
      const prompts = await listCatalogPrompts(d1, {
        categoryIdOrSlug: category.id,
      });
      return toolOk({ category, prompts });
    }

    case 'create_prompt_category': {
      const category = await createPromptCategory(
        d1,
        {
          name: String(args.name || ''),
          slug: args.slug ? String(args.slug) : undefined,
          description: args.description ? String(args.description) : undefined,
          badgeText: args.badge_text ? String(args.badge_text) : undefined,
          accentColor: args.accent_color ? String(args.accent_color) : undefined,
          coverImageUrl: args.cover_image_url
            ? String(args.cover_image_url)
            : undefined,
          coverImageAlt: args.cover_image_alt
            ? String(args.cover_image_alt)
            : undefined,
          status: args.status as 'draft' | 'published' | 'archived' | undefined,
          featured:
            args.featured !== undefined ? Boolean(args.featured) : undefined,
          seoTitle: args.seo_title ? String(args.seo_title) : undefined,
          seoDescription: args.seo_description
            ? String(args.seo_description)
            : undefined,
          seoKeywords: Array.isArray(args.seo_keywords)
            ? args.seo_keywords.map(String)
            : undefined,
          canonicalUrl: args.canonical_url
            ? String(args.canonical_url)
            : undefined,
          ogImageUrl: args.og_image_url ? String(args.og_image_url) : undefined,
          robots: args.robots ? String(args.robots) : undefined,
        },
        actorId,
        'mcp_agent'
      );
      const cleanOrigin = origin.replace(/\/+$/, '');
      if (category.status === 'published') {
        await maybeAutoPingIndexNowUrls(
          d1,
          [`${cleanOrigin}/catalog/${category.slug}`],
          cleanOrigin,
          actorId,
          'auto_publish'
        );
      }
      return toolOk({
        created: true,
        category,
        url: `${cleanOrigin}/catalog/${category.slug}`,
      });
    }

    case 'update_prompt_category': {
      const updated = await updatePromptCategory(
        d1,
        String(args.id_or_slug || ''),
        {
          name: args.name !== undefined ? String(args.name) : undefined,
          slug: args.slug !== undefined ? String(args.slug) : undefined,
          description:
            args.description !== undefined ? String(args.description) : undefined,
          badgeText:
            args.badge_text !== undefined ? String(args.badge_text) : undefined,
          accentColor:
            args.accent_color !== undefined
              ? String(args.accent_color)
              : undefined,
          coverImageUrl:
            args.cover_image_url !== undefined
              ? String(args.cover_image_url) || null
              : undefined,
          coverImageAlt:
            args.cover_image_alt !== undefined
              ? String(args.cover_image_alt) || null
              : undefined,
          sortOrder:
            args.sort_order !== undefined ? Number(args.sort_order) : undefined,
          featured:
            typeof args.featured === 'boolean' ? args.featured : undefined,
          status: args.status as 'draft' | 'published' | 'archived' | undefined,
          seoTitle:
            args.seo_title !== undefined
              ? String(args.seo_title) || null
              : undefined,
          seoDescription:
            args.seo_description !== undefined
              ? String(args.seo_description) || null
              : undefined,
          seoKeywords: Array.isArray(args.seo_keywords)
            ? args.seo_keywords.map(String)
            : undefined,
          canonicalUrl:
            args.canonical_url !== undefined
              ? String(args.canonical_url) || null
              : undefined,
          ogImageUrl:
            args.og_image_url !== undefined
              ? String(args.og_image_url) || null
              : undefined,
          robots: args.robots !== undefined ? String(args.robots) : undefined,
        }
      );
      if (!updated) throw new Error('Prompt category not found.');
      const cleanOrigin = origin.replace(/\/+$/, '');
      if (updated.status === 'published') {
        await maybeAutoPingIndexNowUrls(
          d1,
          [`${cleanOrigin}/catalog/${updated.slug}`],
          cleanOrigin,
          actorId,
          'auto_publish'
        );
      }
      return toolOk({
        updated: true,
        category: updated,
        url: `${cleanOrigin}/catalog/${updated.slug}`,
      });
    }

    case 'delete_prompt_category': {
      const deleted = await deletePromptCategory(
        d1,
        String(args.id_or_slug || '')
      );
      return toolOk({ deleted });
    }

    case 'list_catalog_prompts': {
      const prompts = await listCatalogPrompts(d1, {
        categoryIdOrSlug: args.category_id_or_slug
          ? String(args.category_id_or_slug)
          : undefined,
        status: args.status ? String(args.status) : undefined,
        model: args.model ? String(args.model) : undefined,
        search: args.search ? String(args.search) : undefined,
        limit: args.limit ? Number(args.limit) : undefined,
      });
      return toolOk({ count: prompts.length, prompts });
    }

    case 'get_catalog_prompt': {
      const res = await getCatalogPromptByIdOrSlug(
        d1,
        String(args.id_or_slug || '')
      );
      if (!res) throw new Error('Catalog prompt not found.');
      const cleanOrigin = origin.replace(/\/+$/, '');
      return toolOk({
        ...res,
        url: res.category
          ? `${cleanOrigin}/catalog/${res.category.slug}/${res.prompt.slug}`
          : `${cleanOrigin}/catalog`,
      });
    }

    case 'seed_prompt_catalog_mockup': {
      const result = await seedInitialPromptCatalogMockup(d1, actorId);
      return toolOk({ ok: true, ...result });
    }

    case 'get_catalog_seo_audit': {
      const audit = await getCatalogSeoAudit(d1);
      return toolOk({ audit });
    }

    case 'create_catalog_prompt': {
      const prompt = await createCatalogPrompt(
        d1,
        {
          categoryId: String(args.category_id || ''),
          slug: args.slug ? String(args.slug) : undefined,
          title: String(args.title || ''),
          summary: args.summary ? String(args.summary) : undefined,
          promptText: String(args.prompt_text || ''),
          negativePrompt: args.negative_prompt
            ? String(args.negative_prompt)
            : undefined,
          modelTags: Array.isArray(args.model_tags)
            ? args.model_tags.map(String)
            : undefined,
          aspectRatio: args.aspect_ratio ? String(args.aspect_ratio) : undefined,
          previewImageUrl: args.preview_image_url
            ? String(args.preview_image_url)
            : undefined,
          previewImageAlt: args.preview_image_alt
            ? String(args.preview_image_alt)
            : undefined,
          beforeImageUrl: args.before_image_url
            ? String(args.before_image_url)
            : undefined,
          usageNotes: args.usage_notes ? String(args.usage_notes) : undefined,
          ...buildPromptV2Patch(args),
          featured:
            args.featured !== undefined ? Boolean(args.featured) : undefined,
          status: args.status as 'draft' | 'published' | 'archived' | undefined,
          seoTitle: args.seo_title ? String(args.seo_title) : undefined,
          seoDescription: args.seo_description
            ? String(args.seo_description)
            : undefined,
          seoKeywords: Array.isArray(args.seo_keywords)
            ? args.seo_keywords.map(String)
            : undefined,
          canonicalUrl: args.canonical_url
            ? String(args.canonical_url)
            : undefined,
          ogImageUrl: args.og_image_url ? String(args.og_image_url) : undefined,
          robots: args.robots ? String(args.robots) : undefined,
        },
        actorId,
        'mcp_agent'
      );
      const cleanOrigin = origin.replace(/\/+$/, '');
      const url = prompt.categorySlug
        ? `${cleanOrigin}/catalog/${prompt.categorySlug}/${prompt.slug}`
        : `${cleanOrigin}/catalog`;
      if (prompt.status === 'published' && prompt.categorySlug) {
        await maybeAutoPingIndexNowUrls(
          d1,
          [url],
          cleanOrigin,
          actorId,
          'auto_publish'
        );
      }
      return toolOk({ created: true, prompt, url });
    }

    case 'update_catalog_prompt': {
      const updated = await updateCatalogPrompt(
        d1,
        String(args.id_or_slug || ''),
        {
          categoryId:
            args.category_id !== undefined ? String(args.category_id) : undefined,
          slug: args.slug !== undefined ? String(args.slug) : undefined,
          title: args.title !== undefined ? String(args.title) : undefined,
          summary: args.summary !== undefined ? String(args.summary) : undefined,
          promptText:
            args.prompt_text !== undefined ? String(args.prompt_text) : undefined,
          negativePrompt:
            args.negative_prompt !== undefined
              ? String(args.negative_prompt)
              : undefined,
          modelTags: Array.isArray(args.model_tags)
            ? args.model_tags.map(String)
            : undefined,
          aspectRatio:
            args.aspect_ratio !== undefined
              ? String(args.aspect_ratio)
              : undefined,
          previewImageUrl:
            args.preview_image_url !== undefined
              ? String(args.preview_image_url) || null
              : undefined,
          previewImageAlt:
            args.preview_image_alt !== undefined
              ? String(args.preview_image_alt) || null
              : undefined,
          beforeImageUrl:
            args.before_image_url !== undefined
              ? String(args.before_image_url) || null
              : undefined,
          usageNotes:
            args.usage_notes !== undefined ? String(args.usage_notes) : undefined,
          ...buildPromptV2Patch(args),
          featured:
            typeof args.featured === 'boolean' ? args.featured : undefined,
          status: args.status as 'draft' | 'published' | 'archived' | undefined,
          seoTitle:
            args.seo_title !== undefined
              ? String(args.seo_title) || null
              : undefined,
          seoDescription:
            args.seo_description !== undefined
              ? String(args.seo_description) || null
              : undefined,
          seoKeywords: Array.isArray(args.seo_keywords)
            ? args.seo_keywords.map(String)
            : undefined,
          canonicalUrl:
            args.canonical_url !== undefined
              ? String(args.canonical_url) || null
              : undefined,
          ogImageUrl:
            args.og_image_url !== undefined
              ? String(args.og_image_url) || null
              : undefined,
          robots: args.robots !== undefined ? String(args.robots) : undefined,
        }
      );
      if (!updated) throw new Error('Catalog prompt not found.');
      const cleanOrigin = origin.replace(/\/+$/, '');
      const url = updated.categorySlug
        ? `${cleanOrigin}/catalog/${updated.categorySlug}/${updated.slug}`
        : `${cleanOrigin}/catalog`;
      if (updated.status === 'published' && updated.categorySlug) {
        await maybeAutoPingIndexNowUrls(
          d1,
          [url],
          cleanOrigin,
          actorId,
          'auto_publish'
        );
      }
      return toolOk({ updated: true, prompt: updated, url });
    }

    case 'delete_catalog_prompt': {
      const deleted = await deleteCatalogPrompt(
        d1,
        String(args.id_or_slug || '')
      );
      return toolOk({ deleted });
    }

    case 'update_catalog_seo': {
      const targetType = String(args.target_type || 'audit');
      if (targetType === 'audit' || !args.id_or_slug) {
        const audit = await getCatalogSeoAudit(d1);
        return toolOk({ audit });
      }
      const seoPatch = {
        seoTitle:
          args.seo_title !== undefined ? String(args.seo_title) || null : undefined,
        seoDescription:
          args.seo_description !== undefined
            ? String(args.seo_description) || null
            : undefined,
        seoKeywords: Array.isArray(args.seo_keywords)
          ? args.seo_keywords.map(String)
          : undefined,
        canonicalUrl:
          args.canonical_url !== undefined
            ? String(args.canonical_url) || null
            : undefined,
        ogImageUrl:
          args.og_image_url !== undefined
            ? String(args.og_image_url) || null
            : undefined,
        robots: args.robots !== undefined ? String(args.robots) : undefined,
      };
      if (targetType === 'category') {
        const updated = await updatePromptCategory(
          d1,
          String(args.id_or_slug),
          seoPatch
        );
        if (!updated) throw new Error('Prompt category not found.');
        return toolOk({ updated: true, category: updated });
      }
      const existing = await getCatalogPromptByIdOrSlug(
        d1,
        String(args.id_or_slug)
      );
      if (!existing) throw new Error('Catalog prompt not found.');
      const updated = await updateCatalogPrompt(
        d1,
        existing.prompt.id,
        seoPatch
      );
      return toolOk({ updated: true, prompt: updated });
    }

    default:
      throw new Error(`Unknown MCP tool "${toolName}"`);
  }
}

export function createMcpServerRoutes() {
  const mcp = new Hono<{
    Bindings: CmsWorkerEnv;
    Variables: CmsWorkerVariables;
  }>();

  mcp.options('*', (c) => {
    setMcpCorsHeaders(c);
    return c.body(null, 204);
  });

  mcp.get('/', (c) => {
    setMcpCorsHeaders(c);
    return c.json({
      ok: true,
      server: MCP_SERVER_INFO,
      protocolVersion: MCP_PROTOCOL_VERSION,
      transport: 'streamable-http',
      auth: 'Bearer <gptx_mcp_...> or X-GPTXVIP-MCP-Key header',
      toolsCount: MCP_TOOLS.length,
    });
  });

  mcp.post('/', async (c) => {
    setMcpCorsHeaders(c);
    if (!c.env?.DB) {
      return c.json(jsonRpcError(null, -32603, 'Database unavailable'), 503);
    }

    const body = (await c.req.json().catch(() => null)) as JsonRpcRequest | null;
    if (!body || typeof body !== 'object' || !body.method) {
      return c.json(jsonRpcError(null, -32600, 'Invalid JSON-RPC 2.0 request'), 400);
    }

    const { id, method, params } = body;

    if (method === 'initialize') {
      return c.json(
        jsonRpcResult(id, {
          protocolVersion: MCP_PROTOCOL_VERSION,
          serverInfo: MCP_SERVER_INFO,
          capabilities: {
            tools: { listChanged: false },
            resources: { listChanged: false },
            prompts: { listChanged: false },
          },
        })
      );
    }

    if (method === 'notifications/initialized') {
      if (id === undefined) return c.body(null, 202);
      return c.json(jsonRpcResult(id, {}));
    }

    if (method === 'ping') {
      return c.json(jsonRpcResult(id, { ok: true }));
    }

    const rawKey = extractBearerOrHeaderKey(c, body);
    const auth = await verifyMcpAccessKey(c.env.DB, rawKey);
    if (!auth.ok) {
      await recordSecurityAuditEvent(c, {
        eventType: 'mcp.auth_rejected',
        severity: 'warn',
        statusCode: auth.status,
        details: { method },
      });
      return c.json(jsonRpcError(id, -32001, auth.error), auth.status);
    }

    if (method === 'tools/list') {
      const allowedTools = MCP_TOOLS.filter((t) =>
        hasRequiredMcpScope(auth.key.scopes, t.requiredScope)
      ).map(({ name, description, inputSchema }) => ({
        name,
        description,
        inputSchema,
      }));
      return c.json(jsonRpcResult(id, { tools: allowedTools }));
    }

    if (method === 'resources/list') {
      const [svgResources, widgets, articleRows, categories] = await Promise.all([
        listSvgComponents(c.env.DB),
        listHybridWidgets(c.env.DB),
        drizzle(c.env.DB)
          .select()
          .from(blogPosts)
          .orderBy(desc(blogPosts.updatedAt))
          .limit(50),
        listPromptCategories(c.env.DB),
      ]);
      return c.json(
        jsonRpcResult(id, {
          resources: [
            ...svgResources.map((r) => ({
              uri: `gptxvip://${r.resourcePath}`,
              name: r.title,
              mimeType: 'application/json',
            })),
            ...widgets.map((w) => ({
              uri: `gptxvip://hybrid-widgets/${w.widgetId}.json`,
              name: `[Hybrid Widget] ${w.name}`,
              description: w.description || hybridWidgetShortcode(w.widgetId),
              mimeType: 'application/json',
            })),
            ...articleRows.map((a) => ({
              uri: `gptxvip://articles/${a.slug}`,
              name: a.title,
              description: `[${a.status}] ${a.subtitle || a.excerpt}`,
              mimeType: 'application/json',
            })),
            ...categories.map((cat) => ({
              uri: `gptxvip://catalog/${cat.slug}`,
              name: `[Catalog] ${cat.name}`,
              description: `[${cat.status}] ${cat.promptCount ?? 0} prompt(s)`,
              mimeType: 'application/json',
            })),
          ],
        })
      );
    }

    if (method === 'resources/read') {
      const uri = String(params?.uri ?? '');
      const pluginMatch = uri.match(
        /^gptxvip:\/\/plugins\/([^/]+)\/resources\/([^/]+?)(?:\.json)?$/
      );
      if (pluginMatch) {
        const comp = await getSvgComponentById(c.env.DB, pluginMatch[2]);
        if (!comp) {
          return c.json(jsonRpcError(id, -32002, `Resource not found: ${uri}`), 404);
        }
        return c.json(
          jsonRpcResult(id, {
            contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(comp, null, 2) }],
          })
        );
      }

      const widgetMatch = uri.match(
        /^gptxvip:\/\/hybrid-widgets\/([^/]+?)(?:\.json)?$/
      );
      if (widgetMatch) {
        const widget = await getHybridWidgetByIdOrSlug(c.env.DB, widgetMatch[1]);
        if (!widget) {
          return c.json(jsonRpcError(id, -32002, `Hybrid widget not found: ${uri}`), 404);
        }
        return c.json(
          jsonRpcResult(id, {
            contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(widget, null, 2) }],
          })
        );
      }

      const articleMatch = uri.match(/^gptxvip:\/\/articles\/([^/]+)$/);
      if (articleMatch) {
        const row = await getBlogPostByIdOrSlug(c.env.DB, articleMatch[1]);
        if (!row) {
          return c.json(jsonRpcError(id, -32002, `Article not found: ${uri}`), 404);
        }
        return c.json(
          jsonRpcResult(id, {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify(serializeBlogRow(row), null, 2),
              },
            ],
          })
        );
      }

      const catalogMatch = uri.match(/^gptxvip:\/\/catalog\/([^/]+)$/);
      if (catalogMatch) {
        const category = await getPromptCategoryByIdOrSlug(c.env.DB, catalogMatch[1]);
        if (!category) {
          return c.json(jsonRpcError(id, -32002, `Catalog category not found: ${uri}`), 404);
        }
        const prompts = await listCatalogPrompts(c.env.DB, {
          categoryIdOrSlug: category.id,
        });
        return c.json(
          jsonRpcResult(id, {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify({ category, prompts }, null, 2),
              },
            ],
          })
        );
      }

      return c.json(jsonRpcError(id, -32602, `Unsupported resource URI: ${uri}`), 400);
    }

    if (method === 'prompts/list') {
      return c.json(jsonRpcResult(id, { prompts: MCP_PROMPTS }));
    }

    if (method === 'prompts/get') {
      const promptName = String(params?.name ?? '');
      const promptArgs = (params?.arguments ?? {}) as Record<string, string>;
      if (promptName === 'write_seo_agent_article') {
        return c.json(
          jsonRpcResult(id, {
            description: 'Draft and publish an SEO-optimized GPTX.VIP /blog article.',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Write a technical GPTX.VIP article on "${promptArgs.topic || 'AI Agents'}" targeting focus keyword "${promptArgs.focus_keyword || promptArgs.topic || 'ai agents'}". Create or select an SVG visual (create_svg_visual_component / list_svg_visual_components) and Hybrid Widget, create the article via create_article, insert imagery via insert_image_into_article if available, run update_article_seo, and ${promptArgs.scheduled_at ? `schedule it for ${promptArgs.scheduled_at} via schedule_article` : 'publish or schedule it via publish_article / schedule_article'}.`,
                },
              },
            ],
          })
        );
      }
      if (promptName === 'author_interactive_svg_visual') {
        return c.json(
          jsonRpcResult(id, {
            description: 'Create an interactive parameter-driven SVG visual component.',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Design and save an interactive SVG visual with component_id "${promptArgs.component_id || 'custom-visual'}" visualizing "${promptArgs.concept || 'the concept'}" using create_svg_visual_component with clean dark-canvas styling and interactive controls bound via {{param}} and {{expr:...}}.`,
                },
              },
            ],
          })
        );
      }
      if (promptName === 'curate_prompt_catalog_library') {
        return c.json(
          jsonRpcResult(id, {
            description: 'Build an SEO-optimized /catalog prompt library.',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Create or update the "${promptArgs.category_name || 'AI Editing'}" category in /catalog with theme "${promptArgs.style_theme || 'editorial portrait'}" via create_prompt_category, upload preview imagery via upload_media_image, add copyable prompts via create_catalog_prompt, and verify coverage with get_catalog_seo_audit.`,
                },
              },
            ],
          })
        );
      }
      return c.json(jsonRpcError(id, -32602, `Unknown prompt "${promptName}"`), 400);
    }

    if (method === 'tools/call') {
      const toolName = String(params?.name ?? '');
      const toolDef = MCP_TOOLS.find((t) => t.name === toolName);
      if (!toolDef) {
        return c.json(
          jsonRpcError(id, -32601, `Unknown tool "${toolName}"`),
          404
        );
      }

      if (!hasRequiredMcpScope(auth.key.scopes, toolDef.requiredScope)) {
        await recordSecurityAuditEvent(c, {
          eventType: 'mcp.scope_denied',
          severity: 'warn',
          statusCode: 403,
          details: { toolName, requiredScope: toolDef.requiredScope },
        });
        return c.json(
          jsonRpcError(
            id,
            -32003,
            `Key "${auth.key.label}" lacks required scope "${toolDef.requiredScope}" for tool "${toolName}".`
          ),
          403
        );
      }

      const args =
        params?.arguments && typeof params.arguments === 'object'
          ? (params.arguments as Record<string, unknown>)
          : {};
      const origin = c.env.APP_ORIGIN || new URL(c.req.url).origin;

      try {
        const result = await executeMcpToolCall(
          toolName,
          args,
          c.env,
          origin,
          `mcp:${auth.key.id}`
        );
        return c.json(jsonRpcResult(id, result));
      } catch (err) {
        return c.json(
          jsonRpcResult(id, {
            isError: true,
            content: [
              {
                type: 'text',
                text: err instanceof Error ? err.message : 'Tool execution failed',
              },
            ],
          })
        );
      }
    }

    return c.json(jsonRpcError(id, -32601, `Method "${method}" not found`), 404);
  });

  return mcp;
}
