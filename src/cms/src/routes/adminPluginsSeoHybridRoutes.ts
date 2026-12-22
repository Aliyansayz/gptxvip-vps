import { Hono } from 'hono';
import { drizzle } from 'drizzle-orm/d1';
import { and, desc, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import type { CmsWorkerEnv, CmsWorkerVariables } from '../env';
import {
  adminAuditLogs,
  adminSessions,
  blogPosts,
  complianceNdaRequests,
  contactLeads,
  gdprConsentRecords,
  gdprDsarRequests,
  securityAuditLogs,
} from '../db/schema';
import {
  ALL_MCP_KEY_SCOPES,
  analyzeArticleSeo,
  type McpKeyScope,
} from '../../../shared/cmsPluginContracts';
import {
  DEFAULT_SEO_SUITE_SETTINGS,
  auditRobotsTxtSafety,
  normalizeSeoSuiteSettings,
} from '../../../shared/seoSuiteContracts';
import {
  buildEquationWidgetMarkup,
  buildExperimentWidgetMarkup,
  buildVisualSvgMcqWidgetMarkup,
} from '../../../shared/educationalWidgetsBuilder';
import {
  deleteMcpAccessKey,
  deleteSvgComponent,
  generateMcpAccessKey,
  getSvgComponentById,
  listMcpAccessKeys,
  listPluginsWithCounts,
  listSvgComponents,
  setMcpKeyActive,
  upsertSvgComponent,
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
  listHybridWidgets,
  upsertHybridWidget,
} from '../services/hybridWidgetService';
import {
  clearSeo404Logs,
  deleteSeoRedirect,
  generateIndexNowKey,
  getSeoSuiteSettings,
  listIndexNowLogs,
  listSeo404Logs,
  listSeoRedirects,
  resolve404WithRedirect,
  runFullSitewideSeoAudit,
  submitIndexNowUrls,
  suggestInternalLinks,
  upsertSeoRedirect,
} from '../services/seoSuiteService';
import { serializeBlogRow } from '../utils/htmlSanitizer';
import {
  createMediaCollection,
  deleteGalleryImage,
  deleteMediaCollection,
  getR2StorageStats,
  listGalleryImages,
  listMediaCollections,
  replaceMediaAssetBytes,
  scanAndCleanAllMediaAssets,
  scanAndCleanMediaAsset,
  updateGalleryImageMeta,
  updateMediaCollection,
  uploadGalleryImageWithReport,
} from '../services/mediaGalleryService';
import type { WatermarkCheckReport } from '../../../utils/cms-watermark';
import {
  createCatalogPrompt,
  createPromptCategory,
  createPromptPack,
  deleteCatalogPrompt,
  deletePromptCategory,
  deletePromptPack,
  getCatalogSeoAudit,
  listCatalogPrompts,
  listPromptCategories,
  listPromptPacks,
  seedInitialPromptCatalogMockup,
  updateCatalogPrompt,
  updatePromptCategory,
  updatePromptPack,
} from '../services/promptCatalogService';
import { PROMPT_TYPE_VALUES } from '../../../shared/catalogFacets';
import { recordSecurityAuditEvent } from '../security/auditLogger';
import { sha256Base64Url, serializeCookie } from '../auth/cryptoUtils';
import { ADMIN_SESSION_COOKIE_NAME } from '../auth/adminAuth';

const svgControlSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().min(1).max(80),
  type: z.enum(['slider', 'toggle']).default('slider'),
  min: z.number(),
  max: z.number(),
  step: z.number().positive(),
  defaultValue: z.number(),
  unit: z.string().max(24).optional(),
});

const upsertSvgSchema = z.object({
  pluginName: z.string().min(2).max(48).default('interactive-svg-visuals'),
  componentId: z.string().min(2).max(64),
  title: z.string().min(1).max(160),
  description: z.string().max(500).optional(),
  category: z.string().max(64).optional(),
  viewBox: z.string().max(48).optional(),
  svgTemplate: z.string().min(10).max(120_000),
  controls: z.array(svgControlSchema).max(10).optional(),
  caption: z.string().max(400).optional(),
  tags: z.array(z.string().max(48)).max(20).optional(),
});

const createMcpKeySchema = z.object({
  label: z.string().min(1).max(120),
  scopes: z
    .array(z.enum(ALL_MCP_KEY_SCOPES as [McpKeyScope, ...McpKeyScope[]]))
    .min(1)
    .optional(),
  expiresAt: z.string().nullable().optional(),
});

const pluginSettingsPutSchema = z.object({
  enabled: z.boolean().optional(),
  settings: z.record(z.unknown()).optional(),
  merge: z.boolean().optional(),
  displayName: z.string().max(120).optional(),
  description: z.string().max(500).optional(),
  version: z.string().max(32).optional(),
});

const redirectSchema = z.object({
  id: z.string().optional(),
  sourcePath: z.string().min(1).max(300),
  targetUrl: z.string().max(500).optional(),
  statusCode: z.number().int().optional(),
  matchType: z.enum(['exact', 'prefix']).optional(),
  enabled: z.boolean().optional(),
  note: z.string().max(300).optional(),
});

const resolve404Schema = z.object({
  targetUrl: z.string().min(1).max(500),
  statusCode: z.number().int().optional(),
});

const robotsUpdateSchema = z.object({
  robotsTxt: z.string().max(12000),
});

const indexNowSubmitSchema = z.object({
  urls: z.array(z.string().min(1)).min(1).max(100),
  dryRun: z.boolean().optional(),
  force: z.boolean().optional(),
});

const hybridWidgetSchema = z.object({
  widgetId: z.string().min(2).max(64),
  name: z.string().min(1).max(120),
  description: z.string().max(400).optional(),
  category: z
    .enum([
      'panel',
      'banner',
      'checklist',
      'callout',
      'stat',
      'ornament',
      'equation',
      'experiment',
      'quiz-svg',
    ])
    .optional(),
  htmlMarkup: z.string().min(1).max(80000),
  defaultValues: z.record(z.string()).optional(),
  usageContext: z.string().max(300).optional(),
  tags: z.array(z.string().max(48)).max(20).optional(),
});

const educationalWidgetSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('equation'),
    widgetId: z.string().min(2).max(64),
    name: z.string().min(1).max(120),
    domain: z.string().max(120).optional(),
    title: z.string().min(1).max(160),
    latex: z.string().min(1).max(2000),
    intuition: z.string().max(800).optional(),
    variables: z
      .array(
        z.object({
          symbol: z.string().min(1).max(40),
          meaning: z.string().min(1).max(200),
          unit: z.string().max(60),
        })
      )
      .max(20)
      .optional(),
    derivationSteps: z.array(z.string().max(600)).max(15).optional(),
    accentColor: z.string().max(16).optional(),
    tags: z.array(z.string().max(48)).max(20).optional(),
  }),
  z.object({
    kind: z.literal('experiment'),
    widgetId: z.string().min(2).max(64),
    name: z.string().min(1).max(120),
    level: z.string().max(120).optional(),
    title: z.string().min(1).max(160),
    objective: z.string().min(1).max(800),
    governingLatex: z.string().max(1500).optional(),
    apparatus: z.array(z.string().max(120)).max(20).optional(),
    schematicSvg: z.string().max(30000).optional(),
    procedureSteps: z.array(z.string().max(600)).max(15).optional(),
    errorAnalysisNote: z.string().max(1000).optional(),
    tags: z.array(z.string().max(48)).max(20).optional(),
  }),
  z.object({
    kind: z.literal('quiz-svg'),
    widgetId: z.string().min(2).max(64),
    name: z.string().min(1).max(120),
    topicBadge: z.string().max(120).optional(),
    questionPrompt: z.string().min(1).max(600),
    questionLatex: z.string().max(1000).optional(),
    options: z
      .array(
        z.object({
          label: z.string().min(1).max(120),
          svgMarkup: z.string().min(1).max(25000),
          explanation: z.string().max(600).optional(),
        })
      )
      .min(2)
      .max(4),
    correctIndex: z.number().int().min(0).max(3),
    tags: z.array(z.string().max(48)).max(20).optional(),
  }),
]);

const updateNdaStatusSchema = z.object({
  status: z.enum(['pending', 'nda_sent', 'approved', 'declined']),
});

const updateDsarStatusSchema = z.object({
  status: z.enum(['pending', 'in_review', 'completed', 'rejected']),
  resolutionNotes: z.string().max(1000).optional(),
});

const eraseSubjectSchema = z.object({
  email: z.string().trim().email().max(254),
  confirmPhrase: z.literal('ERASE SUBJECT DATA'),
});

const mediaCollectionSchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().max(80).optional(),
  description: z.string().trim().max(300).optional(),
  color: z.string().trim().max(16).optional(),
});

const watermarkOptionsSchema = z.object({
  dryRun: z.boolean().optional(),
  limit: z.number().int().min(1).max(200).optional(),
  removeVisibleWatermark: z.boolean().optional(),
  stripAiMetadata: z.boolean().optional(),
  disruptHiddenWatermark: z.boolean().optional(),
});

const mediaMetaPatchSchema = z.object({
  altText: z.string().max(280).optional(),
  caption: z.string().max(400).optional(),
  tags: z.array(z.string().max(48)).max(20).optional(),
  collectionId: z.string().nullable().optional(),
});

const promptCategorySchema = z.object({
  slug: z.string().trim().max(80).optional(),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(600).optional(),
  badgeText: z.string().trim().max(60).optional(),
  accentColor: z.string().trim().max(16).optional(),
  coverImageUrl: z.string().trim().max(1000).nullable().optional(),
  coverImageAlt: z.string().trim().max(300).nullable().optional(),
  sortOrder: z.number().int().optional(),
  featured: z.boolean().optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  seoTitle: z.string().trim().max(160).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
  seoKeywords: z.array(z.string().max(64)).max(20).optional(),
  canonicalUrl: z.string().trim().max(500).nullable().optional(),
  ogImageUrl: z.string().trim().max(600).nullable().optional(),
  robots: z.string().trim().max(80).optional(),
});

const catalogPromptSchema = z.object({
  categoryId: z.string().trim().min(1),
  slug: z.string().trim().max(100).optional(),
  title: z.string().trim().min(1).max(140),
  summary: z.string().trim().max(320).optional(),
  promptText: z.string().trim().min(1).max(8000),
  negativePrompt: z.string().trim().max(2000).optional(),
  modelTags: z.array(z.string().max(48)).max(12).optional(),
  aspectRatio: z.string().trim().max(24).optional(),
  previewImageUrl: z.string().trim().max(1000).nullable().optional(),
  previewImageAlt: z.string().trim().max(300).nullable().optional(),
  beforeImageUrl: z.string().trim().max(1000).nullable().optional(),
  usageNotes: z.string().trim().max(800).optional(),
  promptType: z.enum(PROMPT_TYPE_VALUES).optional(),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  requiresUpload: z.boolean().optional(),
  testedAt: z.string().trim().max(40).nullable().optional(),
  testedModelVersion: z.string().trim().max(120).optional(),
  authorName: z.string().trim().max(120).optional(),
  inputRequirements: z.string().trim().max(600).optional(),
  faq: z
    .array(
      z.object({
        question: z.string().trim().min(1).max(240),
        answer: z.string().trim().min(1).max(1200),
      })
    )
    .max(12)
    .optional(),
  modelVariants: z
    .array(
      z.object({
        modelSlug: z.string().trim().min(1).max(60),
        modelName: z.string().trim().max(80).optional(),
        promptText: z.string().trim().min(1).max(4000),
        negativePrompt: z.string().trim().max(2000).optional(),
        aspectRatio: z.string().trim().max(24).optional(),
        notes: z.string().trim().max(400).optional(),
      })
    )
    .max(12)
    .optional(),
  useCaseTags: z.array(z.string().max(48)).max(24).optional(),
  styleTags: z.array(z.string().max(48)).max(24).optional(),
  subjectTags: z.array(z.string().max(48)).max(24).optional(),
  occasionTags: z.array(z.string().max(48)).max(24).optional(),
  featured: z.boolean().optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  seoTitle: z.string().trim().max(160).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
  seoKeywords: z.array(z.string().max(64)).max(20).optional(),
  canonicalUrl: z.string().trim().max(500).nullable().optional(),
  ogImageUrl: z.string().trim().max(600).nullable().optional(),
  robots: z.string().trim().max(80).optional(),
});

const promptPackSchema = z.object({
  slug: z.string().trim().max(80).optional(),
  title: z.string().trim().min(1).max(140),
  summary: z.string().trim().max(320).optional(),
  description: z.string().trim().max(4000).optional(),
  coverImageUrl: z.string().trim().max(1000).nullable().optional(),
  coverImageAlt: z.string().trim().max(300).nullable().optional(),
  badgeText: z.string().trim().max(60).optional(),
  accentColor: z.string().trim().max(16).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  featured: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  promptSlugs: z.array(z.string().max(100)).max(24).optional(),
  seoTitle: z.string().trim().max(160).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
  seoKeywords: z.array(z.string().max(64)).max(20).optional(),
  canonicalUrl: z.string().trim().max(500).nullable().optional(),
  ogImageUrl: z.string().trim().max(600).nullable().optional(),
  robots: z.string().trim().max(80).optional(),
});

async function writeAudit(
  d1: D1Database,
  adminEmail: string,
  action: string,
  resourceType: string,
  resourceId: string | null,
  details: Record<string, unknown> = {}
) {
  await drizzle(d1)
    .insert(adminAuditLogs)
    .values({
      id: crypto.randomUUID(),
      adminEmail,
      action,
      resourceType,
      resourceId,
      detailsJson: JSON.stringify(details),
      createdAt: new Date().toISOString(),
    })
    .catch(() => {});
}

export function createAdminPluginsSeoHybridRoutes() {
  const routes = new Hono<{
    Bindings: CmsWorkerEnv;
    Variables: CmsWorkerVariables;
  }>();

  // ==========================================================================
  // Interactive SVG Visuals Plugin Resources
  // ==========================================================================

  routes.get('/plugins/svg-components', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const pluginName = c.req.query('plugin') || '';
    const category = c.req.query('category') || '';
    const search = c.req.query('search') || '';
    const [plugins, components] = await Promise.all([
      listPluginsWithCounts(c.env.DB),
      listSvgComponents(c.env.DB, { pluginName, category, search }),
    ]);
    return c.json({ ok: true, plugins, components });
  });

  routes.get('/plugins/svg-components/:componentId', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const component = await getSvgComponentById(
      c.env.DB,
      decodeURIComponent(c.req.param('componentId'))
    );
    if (!component) {
      return c.json({ ok: false, error: 'SVG visual component not found' }, 404);
    }
    return c.json({ ok: true, component });
  });

  routes.post('/plugins/svg-components', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = upsertSvgSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Invalid SVG component payload',
        },
        400
      );
    }
    try {
      const component = await upsertSvgComponent(
        c.env.DB,
        { ...parsed.data, sourceType: 'admin_ui' },
        user.id
      );
      await writeAudit(
        c.env.DB,
        user.email,
        'svg.upsert',
        'svg_component',
        component.componentId,
        { pluginName: component.pluginName, title: component.title }
      );
      return c.json({ ok: true, component }, 201);
    } catch (err) {
      return c.json(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to save SVG component',
        },
        400
      );
    }
  });

  routes.delete('/plugins/svg-components/:componentId', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const componentId = decodeURIComponent(c.req.param('componentId'));
    const deleted = await deleteSvgComponent(c.env.DB, componentId);
    if (!deleted) {
      return c.json(
        {
          ok: false,
          error:
            'Custom SVG component not found in D1 (built-in plugin resources cannot be deleted).',
        },
        404
      );
    }
    await writeAudit(
      c.env.DB,
      user.email,
      'svg.delete',
      'svg_component',
      componentId,
      {}
    );
    return c.json({ ok: true });
  });

  // ==========================================================================
  // Universal Plugin Settings
  // ==========================================================================

  routes.get('/plugins/settings', async (c) => {
    const plugins = await listAllPluginSettings(c.env?.DB);
    return c.json({ ok: true, plugins });
  });

  routes.get('/plugins/:pluginName/settings', async (c) => {
    const pluginName = decodeURIComponent(c.req.param('pluginName'));
    const plugin = await getPluginSettings(c.env?.DB, pluginName);
    if (!plugin) {
      return c.json({ ok: false, error: `Plugin "${pluginName}" not found` }, 404);
    }
    return c.json({ ok: true, plugin });
  });

  routes.put('/plugins/:pluginName/settings', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const pluginName = decodeURIComponent(c.req.param('pluginName'));
    const body = await c.req.json().catch(() => null);
    const parsed = pluginSettingsPutSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid plugin settings payload' }, 400);
    }
    const plugin = await upsertPluginSettings(
      c.env.DB,
      pluginName,
      parsed.data,
      user.id
    );
    await writeAudit(
      c.env.DB,
      user.email,
      'plugin.settings_updated',
      'plugin',
      plugin.pluginName,
      { enabled: plugin.enabled }
    );
    return c.json({ ok: true, plugin });
  });

  routes.delete('/plugins/:pluginName/settings', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const pluginName = decodeURIComponent(c.req.param('pluginName'));
    const result = await resetPluginSettings(c.env.DB, pluginName);
    await writeAudit(
      c.env.DB,
      user.email,
      'plugin.settings_reset',
      'plugin',
      pluginName,
      {}
    );
    return c.json({ ok: true, ...result });
  });

  // ==========================================================================
  // MCP Secure String ID Access Keys
  // ==========================================================================

  routes.get('/mcp-keys', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const keys = await listMcpAccessKeys(c.env.DB);
    return c.json({ ok: true, keys });
  });

  routes.post('/mcp-keys', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = createMcpKeySchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Invalid MCP key request',
        },
        400
      );
    }
    const result = await generateMcpAccessKey(c.env.DB, parsed.data, user.id);
    await writeAudit(
      c.env.DB,
      user.email,
      'mcp.key_created',
      'mcp_key',
      result.key.id,
      { label: result.key.label, scopes: result.key.scopes }
    );
    await recordSecurityAuditEvent(c, {
      eventType: 'mcp.key_created',
      severity: 'info',
      statusCode: 201,
      details: { keyId: result.key.id, label: result.key.label },
    });
    return c.json(
      { ok: true, secureStringId: result.secureStringId, key: result.key },
      201
    );
  });

  routes.patch('/mcp-keys/:keyId', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const keyId = decodeURIComponent(c.req.param('keyId'));
    const body = (await c.req.json().catch(() => null)) as {
      isActive?: boolean;
    } | null;
    if (typeof body?.isActive !== 'boolean') {
      return c.json({ ok: false, error: 'Boolean isActive is required' }, 400);
    }
    const updated = await setMcpKeyActive(c.env.DB, keyId, body.isActive);
    if (!updated) return c.json({ ok: false, error: 'MCP key not found' }, 404);
    await writeAudit(
      c.env.DB,
      user.email,
      body.isActive ? 'mcp.key_reactivated' : 'mcp.key_revoked',
      'mcp_key',
      keyId,
      { label: updated.label }
    );
    await recordSecurityAuditEvent(c, {
      eventType: body.isActive ? 'mcp.key_reactivated' : 'mcp.key_revoked',
      severity: 'info',
      statusCode: 200,
      details: { keyId, label: updated.label },
    });
    return c.json({ ok: true, key: updated });
  });

  routes.delete('/mcp-keys/:keyId', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const keyId = decodeURIComponent(c.req.param('keyId'));
    const deleted = await deleteMcpAccessKey(c.env.DB, keyId);
    if (!deleted) return c.json({ ok: false, error: 'MCP key not found' }, 404);
    await writeAudit(c.env.DB, user.email, 'mcp.key_deleted', 'mcp_key', keyId, {});
    return c.json({ ok: true });
  });

  // ==========================================================================
  // Hybrid Widget Warehouse
  // ==========================================================================

  routes.get('/hybrid-widgets', async (c) => {
    const category = c.req.query('category') || '';
    const search = c.req.query('search') || '';
    const widgets = await listHybridWidgets(c.env?.DB, { category, search });
    return c.json({ ok: true, widgets });
  });

  routes.get('/hybrid-widgets/:idOrWidgetId', async (c) => {
    const widget = await getHybridWidgetByIdOrSlug(
      c.env?.DB,
      decodeURIComponent(c.req.param('idOrWidgetId'))
    );
    if (!widget) {
      return c.json({ ok: false, error: 'Hybrid widget not found' }, 404);
    }
    return c.json({ ok: true, widget });
  });

  routes.post('/hybrid-widgets', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = hybridWidgetSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid hybrid widget payload' }, 400);
    }
    try {
      const widget = await upsertHybridWidget(
        c.env.DB,
        parsed.data,
        user.id,
        'admin_ui'
      );
      await writeAudit(
        c.env.DB,
        user.email,
        'widget.upsert',
        'hybrid_widget',
        widget.widgetId,
        { name: widget.name, category: widget.category }
      );
      return c.json({ ok: true, widget }, 201);
    } catch (err) {
      return c.json(
        { ok: false, error: err instanceof Error ? err.message : 'Save failed' },
        400
      );
    }
  });

  routes.post('/hybrid-widgets/educational', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = educationalWidgetSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ??
            'Invalid educational widget payload',
        },
        400
      );
    }
    try {
      const built =
        parsed.data.kind === 'equation'
          ? buildEquationWidgetMarkup(parsed.data)
          : parsed.data.kind === 'experiment'
            ? buildExperimentWidgetMarkup(parsed.data)
            : buildVisualSvgMcqWidgetMarkup(parsed.data);

      const widget = await upsertHybridWidget(
        c.env.DB,
        built,
        user.id,
        'admin_ui'
      );
      await writeAudit(
        c.env.DB,
        user.email,
        'widget.educational_create',
        'hybrid_widget',
        widget.widgetId,
        { kind: parsed.data.kind, name: widget.name }
      );
      return c.json({ ok: true, widget }, 201);
    } catch (err) {
      return c.json(
        { ok: false, error: err instanceof Error ? err.message : 'Save failed' },
        400
      );
    }
  });

  routes.delete('/hybrid-widgets/:idOrWidgetId', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const target = decodeURIComponent(c.req.param('idOrWidgetId'));
    try {
      const deleted = await deleteHybridWidget(c.env.DB, target);
      if (!deleted) {
        return c.json({ ok: false, error: 'Hybrid widget not found' }, 404);
      }
      await writeAudit(
        c.env.DB,
        user.email,
        'widget.delete',
        'hybrid_widget',
        target,
        {}
      );
      return c.json({ ok: true });
    } catch (err) {
      return c.json(
        { ok: false, error: err instanceof Error ? err.message : 'Delete failed' },
        400
      );
    }
  });

  // ==========================================================================
  // GPTX.VIP SEO Suite
  // ==========================================================================

  routes.get('/seo/suite', async (c) => {
    const settings = await getSeoSuiteSettings(c.env?.DB);
    const origin = c.env?.APP_ORIGIN || new URL(c.req.url).origin;
    const robotsWarnings = auditRobotsTxtSafety(settings.robotsTxt, origin);
    return c.json({ ok: true, settings, robotsWarnings });
  });

  routes.put('/seo/suite', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = (await c.req.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body !== 'object') {
      return c.json({ ok: false, error: 'Invalid SEO suite settings payload' }, 400);
    }
    const current = await getSeoSuiteSettings(c.env.DB);
    const merged = normalizeSeoSuiteSettings(
      { ...current, ...body },
      typeof body.enabled === 'boolean' ? body.enabled : current.enabled
    );
    await upsertPluginSettings(
      c.env.DB,
      'seo-suite',
      {
        enabled: merged.enabled,
        settings: merged as unknown as Record<string, unknown>,
        merge: false,
      },
      user.id
    );
    const origin = c.env.APP_ORIGIN || new URL(c.req.url).origin;
    const robotsWarnings = auditRobotsTxtSafety(merged.robotsTxt, origin);
    await writeAudit(
      c.env.DB,
      user.email,
      'seo.suite_updated',
      'plugin',
      'seo-suite',
      { enabled: merged.enabled }
    );
    return c.json({ ok: true, settings: merged, robotsWarnings });
  });

  routes.put('/seo/robots', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = robotsUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid robots.txt payload' }, 400);
    }
    const current = await getSeoSuiteSettings(c.env.DB);
    const next = normalizeSeoSuiteSettings(
      {
        ...current,
        robotsTxt:
          parsed.data.robotsTxt.trim() || DEFAULT_SEO_SUITE_SETTINGS.robotsTxt,
      },
      current.enabled
    );
    await upsertPluginSettings(
      c.env.DB,
      'seo-suite',
      {
        enabled: next.enabled,
        settings: next as unknown as Record<string, unknown>,
        merge: false,
      },
      user.id
    );
    const origin = c.env.APP_ORIGIN || new URL(c.req.url).origin;
    const warnings = auditRobotsTxtSafety(next.robotsTxt, origin);
    await writeAudit(c.env.DB, user.email, 'seo.robots_updated', 'robots', null, {
      warningsCount: warnings.length,
    });
    return c.json({ ok: true, robotsTxt: next.robotsTxt, warnings });
  });

  routes.get('/seo/redirects', async (c) => {
    const search = c.req.query('search') || '';
    const redirects = await listSeoRedirects(c.env?.DB, { search });
    return c.json({ ok: true, redirects });
  });

  routes.post('/seo/redirects', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = redirectSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid redirect payload' }, 400);
    }
    try {
      const redirect = await upsertSeoRedirect(
        c.env.DB,
        parsed.data,
        user.id,
        'admin_ui'
      );
      await writeAudit(
        c.env.DB,
        user.email,
        'seo.redirect_upserted',
        'seo_redirect',
        redirect.id,
        {
          sourcePath: redirect.sourcePath,
          targetUrl: redirect.targetUrl,
          statusCode: redirect.statusCode,
        }
      );
      return c.json({ ok: true, redirect }, 201);
    } catch (err) {
      return c.json(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'Redirect save failed',
        },
        400
      );
    }
  });

  routes.put('/seo/redirects/:id', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const id = decodeURIComponent(c.req.param('id'));
    const body = await c.req.json().catch(() => null);
    const parsed = redirectSchema.safeParse({ ...(body ?? {}), id });
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid redirect payload' }, 400);
    }
    try {
      const redirect = await upsertSeoRedirect(
        c.env.DB,
        parsed.data,
        user.id,
        'admin_ui'
      );
      return c.json({ ok: true, redirect });
    } catch (err) {
      return c.json(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'Redirect update failed',
        },
        400
      );
    }
  });

  routes.delete('/seo/redirects/:id', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const id = decodeURIComponent(c.req.param('id'));
    const deleted = await deleteSeoRedirect(c.env.DB, id);
    if (!deleted) return c.json({ ok: false, error: 'Redirect not found' }, 404);
    return c.json({ ok: true });
  });

  routes.get('/seo/404-logs', async (c) => {
    const includeResolved = c.req.query('includeResolved') === 'true';
    const logs = await listSeo404Logs(c.env?.DB, { includeResolved });
    return c.json({ ok: true, logs });
  });

  routes.post('/seo/404-logs/:id/resolve', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const id = decodeURIComponent(c.req.param('id'));
    const body = await c.req.json().catch(() => null);
    const parsed = resolve404Schema.safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Valid targetUrl is required' }, 400);
    }
    try {
      const result = await resolve404WithRedirect(
        c.env.DB,
        id,
        parsed.data.targetUrl,
        parsed.data.statusCode ?? 301,
        user.id,
        'admin_ui'
      );
      return c.json({ ok: true, ...result });
    } catch (err) {
      return c.json(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'Resolve failed',
        },
        400
      );
    }
  });

  routes.delete('/seo/404-logs', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const cleared = await clearSeo404Logs(c.env.DB);
    return c.json({ ok: true, cleared });
  });

  routes.delete('/seo/404-logs/:id', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const id = decodeURIComponent(c.req.param('id'));
    const cleared = await clearSeo404Logs(c.env.DB, id);
    return c.json({ ok: true, cleared });
  });

  routes.get('/seo/audit', async (c) => {
    if (!c.env?.DB) return c.json({ ok: true, articles: [] });
    const rows = await drizzle(c.env.DB)
      .select()
      .from(blogPosts)
      .orderBy(desc(blogPosts.updatedAt));
    const articles = rows.map(serializeBlogRow);
    return c.json({
      ok: true,
      articles: articles.map((a) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        status: a.status,
        seoTitle: a.seoTitle,
        seoDescription: a.seoDescription,
        seoFocusKeyword: a.seoFocusKeyword,
        seoTags: a.seoTags,
        canonicalUrl: a.canonicalUrl,
        robots: a.robots,
        seoScore: a.seoScore ?? 0,
        seoAudit: analyzeArticleSeo(a),
        updatedAt: a.updatedAt,
      })),
    });
  });

  routes.get('/seo/sitewide-audit', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const report = await runFullSitewideSeoAudit(c.env.DB);
    return c.json({ ok: true, report });
  });

  routes.get('/seo/internal-links/:idOrSlug', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    try {
      const suggestions = await suggestInternalLinks(
        c.env.DB,
        decodeURIComponent(c.req.param('idOrSlug'))
      );
      return c.json({ ok: true, suggestions });
    } catch (err) {
      return c.json(
        { ok: false, error: err instanceof Error ? err.message : 'Not found' },
        404
      );
    }
  });

  routes.post('/seo/indexnow/generate-key', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const current = await getSeoSuiteSettings(c.env.DB);
    const key = generateIndexNowKey();
    const next = normalizeSeoSuiteSettings(
      { ...current, indexNowKey: key, indexNowEnabled: true },
      current.enabled
    );
    await upsertPluginSettings(
      c.env.DB,
      'seo-suite',
      {
        enabled: next.enabled,
        settings: next as unknown as Record<string, unknown>,
        merge: false,
      },
      user.id
    );
    return c.json({ ok: true, indexNowKey: key, settings: next });
  });

  routes.post('/seo/indexnow/submit', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = indexNowSubmitSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Provide 1–100 valid URLs' }, 400);
    }
    const origin = c.env.APP_ORIGIN || new URL(c.req.url).origin;
    const result = await submitIndexNowUrls(c.env.DB, parsed.data.urls, origin, {
      triggerSource: 'admin_manual',
      actorId: user.id,
      dryRun: parsed.data.dryRun,
      force: parsed.data.force,
    });
    return c.json(result, result.ok ? 200 : 400);
  });

  routes.get('/seo/indexnow/logs', async (c) => {
    const logs = await listIndexNowLogs(c.env?.DB);
    return c.json({ ok: true, logs });
  });

  // ==========================================================================
  // SOC 2 Trust Services Criteria & GDPR EU Compliance Admin Center
  // ==========================================================================

  routes.get('/security-events', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const db = drizzle(c.env.DB);
    try {
      const events = await db
        .select()
        .from(securityAuditLogs)
        .orderBy(desc(securityAuditLogs.createdAt))
        .limit(150);
      return c.json({ ok: true, events });
    } catch {
      return c.json({ ok: true, events: [] });
    }
  });

  routes.get('/nda-requests', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const db = drizzle(c.env.DB);
    try {
      const requests = await db
        .select()
        .from(complianceNdaRequests)
        .orderBy(desc(complianceNdaRequests.createdAt))
        .limit(100);
      return c.json({ ok: true, requests });
    } catch {
      return c.json({ ok: true, requests: [] });
    }
  });

  routes.patch('/nda-requests/:requestId', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const requestId = decodeURIComponent(c.req.param('requestId'));
    const body = await c.req.json().catch(() => null);
    const parsed = updateNdaStatusSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid NDA request status' }, 400);
    }
    const db = drizzle(c.env.DB);
    const nowIso = new Date().toISOString();
    await db
      .update(complianceNdaRequests)
      .set({ status: parsed.data.status, updatedAt: nowIso })
      .where(eq(complianceNdaRequests.id, requestId));
    await writeAudit(
      c.env.DB,
      user.email,
      'compliance.nda_status_update',
      'nda_request',
      requestId,
      { status: parsed.data.status }
    );
    return c.json({ ok: true, status: parsed.data.status });
  });

  routes.get('/compliance/dsar-requests', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    try {
      const requests = await drizzle(c.env.DB)
        .select()
        .from(gdprDsarRequests)
        .orderBy(desc(gdprDsarRequests.createdAt))
        .limit(100);
      return c.json({ ok: true, requests });
    } catch {
      return c.json({ ok: true, requests: [] });
    }
  });

  routes.patch('/compliance/dsar-requests/:requestId', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const requestId = decodeURIComponent(c.req.param('requestId'));
    const body = await c.req.json().catch(() => null);
    const parsed = updateDsarStatusSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid DSAR status payload' }, 400);
    }
    const nowIso = new Date().toISOString();
    await drizzle(c.env.DB)
      .update(gdprDsarRequests)
      .set({
        status: parsed.data.status,
        resolutionNotes: parsed.data.resolutionNotes ?? '',
        completedAt: parsed.data.status === 'completed' ? nowIso : null,
        updatedAt: nowIso,
      })
      .where(eq(gdprDsarRequests.id, requestId));
    await writeAudit(
      c.env.DB,
      user.email,
      'gdpr.dsar_status_update',
      'dsar_request',
      requestId,
      { status: parsed.data.status }
    );
    return c.json({ ok: true, status: parsed.data.status });
  });

  routes.get('/compliance/summary', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const db = drizzle(c.env.DB);
    const dayAgoIso = new Date(Date.now() - 86_400_000).toISOString();

    const [
      secEvents,
      ndaRows,
      dsarRows,
      consentRows,
      sessionRows,
      mcpKeysRows,
    ] = await Promise.all([
      db.select().from(securityAuditLogs).catch(() => []),
      db.select().from(complianceNdaRequests).catch(() => []),
      db.select().from(gdprDsarRequests).catch(() => []),
      db.select().from(gdprConsentRecords).catch(() => []),
      db.select().from(adminSessions).catch(() => []),
      listMcpAccessKeys(c.env.DB),
    ]);

    return c.json({
      ok: true,
      summary: {
        securityEventsTotal: secEvents.length,
        securityEventsLast24h: secEvents.filter((e) => e.createdAt >= dayAgoIso)
          .length,
        highSeverityEventsLast24h: secEvents.filter(
          (e) =>
            e.createdAt >= dayAgoIso &&
            (e.severity === 'high' || e.severity === 'critical')
        ).length,
        pendingNdaRequests: ndaRows.filter((r) => r.status === 'pending').length,
        totalNdaRequests: ndaRows.length,
        pendingDsarRequests: dsarRows.filter(
          (r) => r.status === 'pending' || r.status === 'in_review'
        ).length,
        totalDsarRequests: dsarRows.length,
        consentRecordsCount: consentRows.length,
        analyticsOptInCount: consentRows.filter((r) => r.analytics === 1).length,
        activeAdminSessions: sessionRows.filter(
          (s) => s.expiresAt > new Date().toISOString()
        ).length,
        activeMcpKeys: mcpKeysRows.filter((k) => k.isActive).length,
        controls: [
          {
            id: 'soc2-cc6',
            framework: 'SOC 2 CC6',
            title: 'Access Control, HttpOnly Sessions & CSRF Origin Guard',
            status: 'enforced',
            detail:
              'Constant-time passkey check, SHA-256 hashed session tokens, SameSite=Lax + Origin/Referer guard.',
          },
          {
            id: 'soc2-cc7',
            framework: 'SOC 2 CC7',
            title: 'Security Telemetry, Correlation IDs & Rate Limiting',
            status: 'enforced',
            detail:
              'X-Request-Id correlation, distributed D1 sliding rate limits (5/15m adminLogin), structured audit log.',
          },
          {
            id: 'gdpr-art25',
            framework: 'GDPR Art. 25 / 32',
            title: 'Privacy by Default & Salted IP Pseudonymization',
            status: 'enforced',
            detail:
              'Analytics telemetry defaults to OFF; client IPs stored exclusively as salted SHA-256 hashes.',
          },
          {
            id: 'gdpr-art15-17',
            framework: 'GDPR Art. 15–20',
            title: 'DSAR Intake, JSON Portability Export & Permanent Erasure',
            status: 'enforced',
            detail:
              'Self-service DSAR intake at /data plus 1-click JSON export and verifiable Art. 17 erasure.',
          },
        ],
      },
    });
  });

  routes.get('/compliance/lead-export', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const email = (c.req.query('email') ?? '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return c.json({ ok: false, error: 'Valid email query parameter required' }, 400);
    }

    const user = c.get('user')!;
    const db = drizzle(c.env.DB);
    const [leads, ndas, dsars] = await Promise.all([
      db.select().from(contactLeads).where(eq(contactLeads.email, email)).catch(() => []),
      db
        .select()
        .from(complianceNdaRequests)
        .where(eq(complianceNdaRequests.workEmail, email))
        .catch(() => []),
      db.select().from(gdprDsarRequests).where(eq(gdprDsarRequests.email, email)).catch(() => []),
    ]);

    const exportedAt = new Date().toISOString();
    await recordSecurityAuditEvent(c, {
      eventType: 'gdpr.subject_data_export',
      severity: 'info',
      statusCode: 200,
      details: {
        leadsCount: leads.length,
        ndaCount: ndas.length,
        dsarCount: dsars.length,
      },
    });
    await writeAudit(
      c.env.DB,
      user.email,
      'gdpr.subject_export',
      'data_subject',
      null,
      { leadsCount: leads.length, ndaCount: ndas.length, dsarCount: dsars.length }
    );

    const bundle = {
      schemaVersion: '1.0.0',
      regulation: 'GDPR (EU) 2016/679 — Articles 15 & 20 Data Portability Export',
      controller: 'GPTX.VIP (https://gptx.vip)',
      exportedAt,
      subjectEmail: email,
      contactLeads: leads,
      soc2NdaRequests: ndas,
      dsarRequests: dsars,
    };

    c.header(
      'Content-Disposition',
      `attachment; filename="gptxvip-gdpr-export-${exportedAt.slice(0, 10)}.json"`
    );
    return c.json(bundle);
  });

  routes.post('/compliance/lead-erase', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = eraseSubjectSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          ok: false,
          error:
            'Valid email and confirmation phrase "ERASE SUBJECT DATA" are required.',
        },
        400
      );
    }

    const email = parsed.data.email.toLowerCase();
    const db = drizzle(c.env.DB);
    const [leads, ndas] = await Promise.all([
      db.select({ id: contactLeads.id }).from(contactLeads).where(eq(contactLeads.email, email)),
      db
        .select({ id: complianceNdaRequests.id })
        .from(complianceNdaRequests)
        .where(eq(complianceNdaRequests.workEmail, email))
        .catch(() => []),
    ]);

    await db.delete(contactLeads).where(eq(contactLeads.email, email));
    await db
      .delete(complianceNdaRequests)
      .where(eq(complianceNdaRequests.workEmail, email))
      .catch(() => {});

    const nowIso = new Date().toISOString();
    await db
      .update(gdprDsarRequests)
      .set({
        status: 'completed',
        resolutionNotes: 'Erased via Admin GDPR Art. 17 console',
        completedAt: nowIso,
        updatedAt: nowIso,
      })
      .where(
        and(
          eq(gdprDsarRequests.email, email),
          eq(gdprDsarRequests.requestType, 'erasure')
        )
      )
      .catch(() => {});

    const receiptHash = (await sha256Base64Url(`erased::${email}`)).slice(0, 24);

    // Log zero-PII proof-of-erasure receipt
    await recordSecurityAuditEvent(c, {
      eventType: 'gdpr.subject_erased',
      severity: 'warn',
      statusCode: 200,
      details: {
        erasedSubjectHash: receiptHash,
        erasedLeadsCount: leads.length,
        erasedNdaCount: ndas.length,
      },
    });
    await writeAudit(
      c.env.DB,
      user.email,
      'gdpr.subject_erased',
      'data_subject',
      receiptHash,
      { erasedLeadsCount: leads.length, erasedNdaCount: ndas.length }
    );

    return c.json({
      ok: true,
      erased: true,
      erasedAt: nowIso,
      receiptHash,
      erasedLeadsCount: leads.length,
      erasedNdaCount: ndas.length,
    });
  });

  // ==========================================================================
  // SOC 2 CC6: Active Admin Session Visibility & Revocation
  // ==========================================================================

  routes.get('/sessions', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const currentSessionId = c.get('sessionId');
    const rows = await drizzle(c.env.DB)
      .select({
        id: adminSessions.id,
        createdAt: adminSessions.createdAt,
        expiresAt: adminSessions.expiresAt,
      })
      .from(adminSessions)
      .where(eq(adminSessions.userId, user.id))
      .orderBy(desc(adminSessions.createdAt));

    return c.json({
      ok: true,
      sessions: rows.map((r) => ({
        ...r,
        isCurrent: r.id === currentSessionId,
      })),
    });
  });

  routes.post('/sessions/revoke-all', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const currentSessionId = c.get('sessionId');
    const body = (await c.req.json().catch(() => ({}))) as {
      includeCurrent?: boolean;
    };
    const includeCurrent = Boolean(body?.includeCurrent);
    const db = drizzle(c.env.DB);

    if (includeCurrent || !currentSessionId) {
      await db.delete(adminSessions).where(eq(adminSessions.userId, user.id));
      const secure = (c.env.APP_ORIGIN ?? c.req.url).startsWith('https://');
      c.header(
        'Set-Cookie',
        serializeCookie(ADMIN_SESSION_COOKIE_NAME, '', {
          httpOnly: true,
          secure,
          sameSite: 'Lax',
          path: '/',
          maxAgeSeconds: 0,
        })
      );
    } else {
      await db
        .delete(adminSessions)
        .where(
          and(
            eq(adminSessions.userId, user.id),
            ne(adminSessions.id, currentSessionId)
          )
        );
    }

    await recordSecurityAuditEvent(c, {
      eventType: 'auth.sessions_revoked',
      severity: 'info',
      statusCode: 200,
      details: { includeCurrent },
    });

    return c.json({ ok: true, revokedCurrent: includeCurrent });
  });

  // ==========================================================================
  // Cloudflare R2 Media Gallery & Collections
  // ==========================================================================

  routes.get('/media-collections', async (c) => {
    const res = await listMediaCollections(c.env?.DB);
    return c.json({ ok: true, ...res });
  });

  routes.post('/media-collections', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = mediaCollectionSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Invalid media collection',
        },
        400
      );
    }
    try {
      const collection = await createMediaCollection(
        c.env.DB,
        parsed.data,
        user.id,
        'admin_ui'
      );
      await writeAudit(
        c.env.DB,
        user.email,
        'media.collection_created',
        'media_collection',
        collection.id,
        { slug: collection.slug }
      );
      return c.json({ ok: true, collection }, 201);
    } catch (err) {
      return c.json(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'Collection create failed',
        },
        400
      );
    }
  });

  routes.patch('/media-collections/:id', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const body = await c.req.json().catch(() => null);
    const parsed = mediaCollectionSchema.partial().safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid collection update' }, 400);
    }
    const updated = await updateMediaCollection(
      c.env.DB,
      decodeURIComponent(c.req.param('id')),
      parsed.data
    );
    if (!updated) {
      return c.json({ ok: false, error: 'Collection not found' }, 404);
    }
    return c.json({ ok: true, collection: updated });
  });

  routes.delete('/media-collections/:id', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const deleted = await deleteMediaCollection(
      c.env.DB,
      decodeURIComponent(c.req.param('id'))
    );
    if (!deleted) {
      return c.json({ ok: false, error: 'Collection not found' }, 404);
    }
    return c.json({ ok: true });
  });

  routes.get('/media-gallery', async (c) => {
    const search = c.req.query('search') || '';
    const collectionId = c.req.query('collectionId') || '';
    const [assets, stats] = await Promise.all([
      listGalleryImages(c.env?.DB, { search, collectionId }),
      getR2StorageStats(c.env?.DB, c.env?.BUCKET),
    ]);
    return c.json({ ok: true, assets, stats });
  });

  routes.post('/media-gallery', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    if (!c.env?.BUCKET) {
      return c.json(
        {
          ok: false,
          error: 'Cloudflare R2 BUCKET binding is not configured on this Worker.',
        },
        503
      );
    }
    const user = c.get('user')!;
    const contentType = (c.req.header('content-type') || '').toLowerCase();

    try {
      if (contentType.includes('multipart/form-data')) {
        const body = await c.req.parseBody();
        const fileVal = body.file;
        if (!(fileVal instanceof File)) {
          return c.json({ ok: false, error: 'Missing file in form upload' }, 400);
        }
        const bytes = new Uint8Array(await fileVal.arrayBuffer());
        const tagsRaw = typeof body.tags === 'string' ? body.tags : '';
        const tags = tagsRaw
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
        const skipWmRaw =
          typeof body.skipWatermarkCheck === 'string'
            ? body.skipWatermarkCheck.trim().toLowerCase()
            : '';
        const skipWatermarkCheck = skipWmRaw === '1' || skipWmRaw === 'true';
        let clientWatermarkReport: WatermarkCheckReport | null = null;
        if (typeof body.watermarkReport === 'string' && body.watermarkReport.trim()) {
          try {
            clientWatermarkReport = JSON.parse(
              body.watermarkReport
            ) as WatermarkCheckReport;
          } catch {
            clientWatermarkReport = null;
          }
        }
        const { asset, watermarkReport } = await uploadGalleryImageWithReport(
          c.env.DB,
          c.env.BUCKET,
          {
            bytes,
            filename:
              typeof body.filename === 'string' && body.filename.trim()
                ? body.filename.trim()
                : fileVal.name,
            originalFilename:
              typeof body.originalFilename === 'string' &&
              body.originalFilename.trim()
                ? body.originalFilename.trim()
                : fileVal.name,
            mimeType:
              typeof body.mimeType === 'string' && body.mimeType.trim()
                ? body.mimeType.trim()
                : fileVal.type || 'image/webp',
            originalMimeType:
              typeof body.originalMimeType === 'string' &&
              body.originalMimeType.trim()
                ? body.originalMimeType.trim()
                : fileVal.type || 'image/webp',
            convertedToWebp: body.convertedToWebp === '1',
            originalByteSize: Number(body.originalByteSize || bytes.byteLength),
            width: body.width ? Number(body.width) : null,
            height: body.height ? Number(body.height) : null,
            altText: typeof body.altText === 'string' ? body.altText : '',
            caption: typeof body.caption === 'string' ? body.caption : '',
            tags,
            collectionId:
              typeof body.collectionId === 'string' ? body.collectionId : null,
            conversionMethod:
              typeof body.conversionMethod === 'string'
                ? body.conversionMethod
                : 'browser_webp',
            sourceType: 'admin_ui',
            skipWatermarkCheck,
            clientWatermarkReport,
          },
          user.id
        );
        await writeAudit(
          c.env.DB,
          user.email,
          'media.uploaded',
          'media_asset',
          asset.id,
          {
            objectKey: asset.objectKey,
            mimeType: asset.mimeType,
            watermarkDetected: watermarkReport?.watermarkDetected ?? false,
            watermarkReplaced: watermarkReport?.replaced ?? false,
          }
        );
        return c.json({ ok: true, asset, watermarkReport }, 201);
      }

      const json = (await c.req.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;
      if (!json) {
        return c.json({ ok: false, error: 'Invalid upload payload' }, 400);
      }
      const tags = Array.isArray(json.tags) ? json.tags.map(String) : [];
      const { asset, watermarkReport } = await uploadGalleryImageWithReport(
        c.env.DB,
        c.env.BUCKET,
        {
          base64Data:
            typeof json.base64Data === 'string' ? json.base64Data : undefined,
          sourceUrl:
            typeof json.sourceUrl === 'string' ? json.sourceUrl : undefined,
          filename:
            typeof json.filename === 'string' ? json.filename : 'gallery-image',
          originalFilename:
            typeof json.originalFilename === 'string'
              ? json.originalFilename
              : undefined,
          mimeType:
            typeof json.mimeType === 'string' ? json.mimeType : undefined,
          altText: typeof json.altText === 'string' ? json.altText : '',
          caption: typeof json.caption === 'string' ? json.caption : '',
          tags,
          collectionId:
            typeof json.collectionId === 'string' ? json.collectionId : null,
          sourceType: 'admin_ui',
          skipWatermarkCheck: json.skipWatermarkCheck === true,
          clientWatermarkReport:
            (json.watermarkReport as WatermarkCheckReport | undefined) ?? null,
        },
        user.id
      );
      await writeAudit(
        c.env.DB,
        user.email,
        'media.uploaded',
        'media_asset',
        asset.id,
        {
          objectKey: asset.objectKey,
          watermarkDetected: watermarkReport?.watermarkDetected ?? false,
          watermarkReplaced: watermarkReport?.replaced ?? false,
        }
      );
      return c.json({ ok: true, asset, watermarkReport }, 201);
    } catch (err) {
      return c.json(
        { ok: false, error: err instanceof Error ? err.message : 'Upload failed' },
        400
      );
    }
  });

  routes.patch('/media-gallery/:id', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const body = await c.req.json().catch(() => null);
    const parsed = mediaMetaPatchSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid metadata update' }, 400);
    }
    const updated = await updateGalleryImageMeta(
      c.env.DB,
      decodeURIComponent(c.req.param('id')),
      parsed.data
    );
    if (!updated) return c.json({ ok: false, error: 'Asset not found' }, 404);
    return c.json({ ok: true, asset: updated });
  });

  routes.delete('/media-gallery/:id', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const targetId = decodeURIComponent(c.req.param('id'));
    const deleted = await deleteGalleryImage(c.env.DB, c.env.BUCKET, targetId);
    if (!deleted) return c.json({ ok: false, error: 'Asset not found' }, 404);
    await writeAudit(
      c.env.DB,
      user.email,
      'media.deleted',
      'media_asset',
      targetId,
      {}
    );
    return c.json({ ok: true });
  });

  // Batch AI Watermark Scan & In-Place Auto-Clean across R2 Gallery
  routes.post('/media-gallery/watermark-scan', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => ({}));
    const parsed = watermarkOptionsSchema.safeParse(body ?? {});
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid watermark scan payload' }, 400);
    }
    try {
      const summary = await scanAndCleanAllMediaAssets(
        c.env.DB,
        c.env.BUCKET,
        parsed.data
      );
      await recordSecurityAuditEvent(c, {
        eventType: 'cms.media_watermark_batch_scan',
        severity: 'info',
        statusCode: 200,
        details: {
          scannedCount: summary.scannedCount,
          watermarkedCount: summary.watermarkedCount,
          replacedCount: summary.replacedCount,
          dryRun: Boolean(parsed.data.dryRun),
        },
      });
      await writeAudit(
        c.env.DB,
        user.email,
        'media.watermark_batch_scan',
        'media_gallery',
        null,
        {
          scannedCount: summary.scannedCount,
          watermarkedCount: summary.watermarkedCount,
          replacedCount: summary.replacedCount,
        }
      );
      return c.json({ ok: true, ...summary });
    } catch (err) {
      return c.json(
        {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Failed to scan gallery for watermarks.',
        },
        400
      );
    }
  });

  // Single-asset AI Watermark Scan & Auto-Clean
  routes.post('/media-gallery/:id/watermark-clean', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const id = decodeURIComponent(c.req.param('id'));
    const body = await c.req.json().catch(() => ({}));
    const parsed = watermarkOptionsSchema.safeParse(body ?? {});
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid watermark clean payload' }, 400);
    }
    try {
      const { asset, report } = await scanAndCleanMediaAsset(
        c.env.DB,
        c.env.BUCKET,
        id,
        parsed.data
      );
      await recordSecurityAuditEvent(c, {
        eventType: report.replaced
          ? 'cms.media_watermark_replaced'
          : 'cms.media_watermark_checked',
        severity: 'info',
        statusCode: 200,
        details: {
          assetId: asset.id,
          watermarkDetected: report.watermarkDetected,
          replaced: report.replaced,
        },
      });
      return c.json({ ok: true, asset, report });
    } catch (err) {
      return c.json(
        {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Failed to scan and clean media watermark.',
        },
        400
      );
    }
  });

  // Replace an existing R2 media asset's bytes in-place (used by browser Canvas cleaner)
  routes.put('/media-gallery/:id/replace-bytes', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const id = decodeURIComponent(c.req.param('id'));
    const contentType = (c.req.header('content-type') || '').toLowerCase();

    try {
      let bytes: Uint8Array;
      let mimeType: string | undefined;
      let watermarkReport: WatermarkCheckReport | null = null;

      if (contentType.includes('multipart/form-data')) {
        const form = await c.req.parseBody();
        const fileVal = form.file;
        if (!(fileVal instanceof File)) {
          return c.json({ ok: false, error: 'Missing replacement file' }, 400);
        }
        bytes = new Uint8Array(await fileVal.arrayBuffer());
        mimeType =
          typeof form.mimeType === 'string' && form.mimeType.trim()
            ? form.mimeType.trim()
            : fileVal.type || undefined;
        if (typeof form.watermarkReport === 'string' && form.watermarkReport.trim()) {
          try {
            watermarkReport = JSON.parse(
              form.watermarkReport
            ) as WatermarkCheckReport;
          } catch {
            watermarkReport = null;
          }
        }
      } else {
        const body = (await c.req.json().catch(() => null)) as {
          base64Data?: string;
          mimeType?: string;
          watermarkReport?: WatermarkCheckReport;
        } | null;
        if (!body?.base64Data) {
          return c.json({ ok: false, error: 'Missing base64Data' }, 400);
        }
        const cleanedB64 = body.base64Data.replace(/^data:[^;]+;base64,/i, '');
        const binary = atob(cleanedB64);
        bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        mimeType = body.mimeType;
        watermarkReport = body.watermarkReport ?? null;
      }

      const asset = await replaceMediaAssetBytes(
        c.env.DB,
        c.env.BUCKET,
        id,
        bytes,
        mimeType
      );
      if (!asset) return c.json({ ok: false, error: 'Asset not found' }, 404);

      await recordSecurityAuditEvent(c, {
        eventType: 'cms.media_watermark_replaced',
        severity: 'info',
        statusCode: 200,
        details: { assetId: asset.id, byteSize: asset.byteSize },
      });
      await writeAudit(
        c.env.DB,
        user.email,
        'media.watermark_replaced',
        'media_asset',
        asset.id,
        { byteSize: asset.byteSize }
      );
      return c.json({ ok: true, asset, watermarkReport });
    } catch (err) {
      return c.json(
        {
          ok: false,
          error:
            err instanceof Error ? err.message : 'Failed to replace R2 bytes',
        },
        400
      );
    }
  });

  // ==========================================================================
  // Prompt Catalog (`/catalog`) Admin CRUD + Mockup Seeding + SEO Audit
  // ==========================================================================

  routes.get('/catalog/categories', async (c) => {
    const search = c.req.query('search') || '';
    const categories = await listPromptCategories(c.env?.DB, { search });
    return c.json({ ok: true, categories });
  });

  routes.post('/catalog/categories', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = promptCategorySchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Invalid prompt category',
        },
        400
      );
    }
    try {
      const category = await createPromptCategory(
        c.env.DB,
        parsed.data,
        user.id,
        'admin_ui'
      );
      await writeAudit(
        c.env.DB,
        user.email,
        'catalog.category_created',
        'prompt_category',
        category.id,
        { slug: category.slug }
      );
      return c.json({ ok: true, category }, 201);
    } catch (err) {
      return c.json(
        { ok: false, error: err instanceof Error ? err.message : 'Save failed' },
        400
      );
    }
  });

  routes.patch('/catalog/categories/:id', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = promptCategorySchema.partial().safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid category update' }, 400);
    }
    try {
      const updated = await updatePromptCategory(
        c.env.DB,
        decodeURIComponent(c.req.param('id')),
        parsed.data
      );
      if (!updated) {
        return c.json({ ok: false, error: 'Category not found' }, 404);
      }
      await writeAudit(
        c.env.DB,
        user.email,
        'catalog.category_updated',
        'prompt_category',
        updated.id,
        { slug: updated.slug }
      );
      return c.json({ ok: true, category: updated });
    } catch (err) {
      return c.json(
        { ok: false, error: err instanceof Error ? err.message : 'Update failed' },
        400
      );
    }
  });

  routes.delete('/catalog/categories/:id', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const idOrSlug = decodeURIComponent(c.req.param('id'));
    const deleted = await deletePromptCategory(c.env.DB, idOrSlug);
    if (!deleted) {
      return c.json({ ok: false, error: 'Category not found' }, 404);
    }
    await writeAudit(
      c.env.DB,
      user.email,
      'catalog.category_deleted',
      'prompt_category',
      idOrSlug,
      {}
    );
    return c.json({ ok: true });
  });

  routes.get('/catalog/prompts', async (c) => {
    const category = c.req.query('category') || '';
    const model = c.req.query('model') || '';
    const search = c.req.query('search') || '';
    const prompts = await listCatalogPrompts(c.env?.DB, {
      categoryIdOrSlug: category || undefined,
      model: model || undefined,
      search: search || undefined,
    });
    return c.json({ ok: true, prompts });
  });

  routes.post('/catalog/prompts', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = catalogPromptSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Invalid prompt payload',
        },
        400
      );
    }
    try {
      const prompt = await createCatalogPrompt(
        c.env.DB,
        parsed.data,
        user.id,
        'admin_ui'
      );
      await writeAudit(
        c.env.DB,
        user.email,
        'catalog.prompt_created',
        'catalog_prompt',
        prompt.id,
        { slug: prompt.slug }
      );
      return c.json({ ok: true, prompt }, 201);
    } catch (err) {
      return c.json(
        { ok: false, error: err instanceof Error ? err.message : 'Save failed' },
        400
      );
    }
  });

  routes.patch('/catalog/prompts/:id', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = catalogPromptSchema.partial().safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid prompt update' }, 400);
    }
    try {
      const updated = await updateCatalogPrompt(
        c.env.DB,
        decodeURIComponent(c.req.param('id')),
        parsed.data
      );
      if (!updated) return c.json({ ok: false, error: 'Prompt not found' }, 404);
      await writeAudit(
        c.env.DB,
        user.email,
        'catalog.prompt_updated',
        'catalog_prompt',
        updated.id,
        { slug: updated.slug }
      );
      return c.json({ ok: true, prompt: updated });
    } catch (err) {
      return c.json(
        { ok: false, error: err instanceof Error ? err.message : 'Update failed' },
        400
      );
    }
  });

  routes.delete('/catalog/prompts/:id', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const idOrSlug = decodeURIComponent(c.req.param('id'));
    const deleted = await deleteCatalogPrompt(c.env.DB, idOrSlug);
    if (!deleted) return c.json({ ok: false, error: 'Prompt not found' }, 404);
    await writeAudit(
      c.env.DB,
      user.email,
      'catalog.prompt_deleted',
      'catalog_prompt',
      idOrSlug,
      {}
    );
    return c.json({ ok: true });
  });

  routes.get('/catalog/packs', async (c) => {
    const search = c.req.query('search') || '';
    const packs = await listPromptPacks(c.env?.DB, { search });
    return c.json({ ok: true, packs });
  });

  routes.post('/catalog/packs', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = promptPackSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Invalid prompt pack',
        },
        400
      );
    }
    try {
      const pack = await createPromptPack(
        c.env.DB,
        parsed.data,
        user.id,
        'admin_ui'
      );
      await writeAudit(
        c.env.DB,
        user.email,
        'catalog.pack_created',
        'prompt_pack',
        pack.id,
        { slug: pack.slug }
      );
      return c.json({ ok: true, pack }, 201);
    } catch (err) {
      return c.json(
        { ok: false, error: err instanceof Error ? err.message : 'Save failed' },
        400
      );
    }
  });

  routes.patch('/catalog/packs/:id', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const body = await c.req.json().catch(() => null);
    const parsed = promptPackSchema.partial().safeParse(body);
    if (!parsed.success) {
      return c.json({ ok: false, error: 'Invalid pack update' }, 400);
    }
    try {
      const updated = await updatePromptPack(
        c.env.DB,
        decodeURIComponent(c.req.param('id')),
        parsed.data
      );
      if (!updated) {
        return c.json({ ok: false, error: 'Prompt pack not found' }, 404);
      }
      await writeAudit(
        c.env.DB,
        user.email,
        'catalog.pack_updated',
        'prompt_pack',
        updated.id,
        { slug: updated.slug }
      );
      return c.json({ ok: true, pack: updated });
    } catch (err) {
      return c.json(
        { ok: false, error: err instanceof Error ? err.message : 'Update failed' },
        400
      );
    }
  });

  routes.delete('/catalog/packs/:id', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const idOrSlug = decodeURIComponent(c.req.param('id'));
    const deleted = await deletePromptPack(c.env.DB, idOrSlug);
    if (!deleted) {
      return c.json({ ok: false, error: 'Prompt pack not found' }, 404);
    }
    await writeAudit(
      c.env.DB,
      user.email,
      'catalog.pack_deleted',
      'prompt_pack',
      idOrSlug,
      {}
    );
    return c.json({ ok: true });
  });

  routes.post('/catalog/seed-mockup', async (c) => {
    if (!c.env?.DB) return c.json({ ok: false, error: 'D1 not bound' }, 503);
    const user = c.get('user')!;
    const result = await seedInitialPromptCatalogMockup(c.env.DB, user.id, {
      onlyIfEmpty: false,
    });
    await writeAudit(
      c.env.DB,
      user.email,
      'catalog.mockup_seeded',
      'catalog',
      null,
      result
    );
    return c.json({ ok: true, ...result });
  });

  routes.get('/catalog/seo-audit', async (c) => {
    const report = await getCatalogSeoAudit(c.env?.DB);
    return c.json({ ok: true, report });
  });

  return routes;
}
