import { and, desc, eq, lte, or } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  blogPosts,
  cmsPluginSvgResources,
  mcpAccessKeys,
} from '../db/schema';
import { randomToken, sha256Base64Url } from '../auth/cryptoUtils';
import { computeContentMetrics } from '../../../shared/cmsContracts';
import {
  ALL_MCP_KEY_SCOPES,
  buildPluginResourcePath,
  extractEmbeddedSvgIds,
  insertSvgComponentIntoHtml,
  isValidPluginName,
  isValidSvgComponentId,
  listHybridWidgetShortcodes,
  normalizePluginName,
  normalizeSvgComponentId,
  sanitizeSvgMarkup,
  type AdminMcpKeyDto,
  type CmsPluginManifest,
  type McpKeyScope,
  type SvgVisualComponentResource,
  type SvgVisualControlSpec,
} from '../../../shared/cmsPluginContracts';
import {
  BUILTIN_CMS_PLUGINS,
  BUILTIN_PLUGIN_SVG_RESOURCES,
} from '../../plugins/registry';
import { serializeBlogRow } from '../utils/htmlSanitizer';

function parseStringArrayJson(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((v) => String(v).trim()).filter(Boolean);
  } catch {
    return [];
  }
}

function parseControlsJson(
  raw: string | null | undefined
): SvgVisualControlSpec[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((c) => c && typeof c === 'object' && typeof c.id === 'string')
      .map((c) => ({
        id: String(c.id).replace(/[^a-zA-Z0-9_]/g, ''),
        label: String(c.label || c.id),
        type: c.type === 'toggle' ? 'toggle' : 'slider',
        min: Number.isFinite(Number(c.min)) ? Number(c.min) : 0,
        max: Number.isFinite(Number(c.max)) ? Number(c.max) : 100,
        step:
          Number.isFinite(Number(c.step)) && Number(c.step) > 0
            ? Number(c.step)
            : 1,
        defaultValue: Number.isFinite(Number(c.defaultValue))
          ? Number(c.defaultValue)
          : 50,
        unit: typeof c.unit === 'string' ? c.unit : '',
      }));
  } catch {
    return [];
  }
}

function rowToSvgResource(
  row: typeof cmsPluginSvgResources.$inferSelect
): SvgVisualComponentResource {
  return {
    id: row.id,
    pluginName: row.pluginName,
    componentId: row.componentId,
    resourcePath: row.resourcePath,
    title: row.title,
    description: row.description,
    category: row.category,
    viewBox: row.viewBox,
    svgTemplate: row.svgTemplate,
    controls: parseControlsJson(row.controlsJson),
    caption: row.caption,
    tags: parseStringArrayJson(row.tagsJson),
    sourceType:
      row.sourceType === 'mcp_agent' || row.sourceType === 'plugin_builtin'
        ? row.sourceType
        : 'admin_ui',
    createdBy: row.createdBy ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Promotes any `scheduled` blog_posts whose `scheduled_at <= nowIso` to `published`.
 */
export async function promoteDueScheduledArticles(
  d1: D1Database,
  nowIso: string = new Date().toISOString()
): Promise<{ promotedCount: number; promotedSlugs: string[] }> {
  try {
    const db = drizzle(d1);
    const dueRows = await db
      .select({
        id: blogPosts.id,
        slug: blogPosts.slug,
        scheduledAt: blogPosts.scheduledAt,
      })
      .from(blogPosts)
      .where(
        and(eq(blogPosts.status, 'scheduled'), lte(blogPosts.scheduledAt, nowIso))
      );

    const promotedSlugs: string[] = [];
    for (const row of dueRows) {
      await db
        .update(blogPosts)
        .set({
          status: 'published',
          publishedAt: row.scheduledAt || nowIso,
          updatedAt: nowIso,
        })
        .where(eq(blogPosts.id, row.id));
      promotedSlugs.push(row.slug);
    }

    return { promotedCount: promotedSlugs.length, promotedSlugs };
  } catch {
    return { promotedCount: 0, promotedSlugs: [] };
  }
}

export async function insertSvgVisualIntoBlogPost(
  d1: D1Database,
  idOrSlug: string,
  componentId: string,
  options: {
    position?:
      | 'append'
      | 'prepend'
      | 'after_first_paragraph'
      | 'after_heading'
      | 'before_heading';
    headingMatch?: string;
    afterHeadingText?: string;
  } = {}
) {
  const comp = await getSvgComponentById(d1, componentId);
  if (!comp) {
    throw new Error(`SVG component "${componentId}" not found.`);
  }
  const db = drizzle(d1);
  const rows = await db
    .select()
    .from(blogPosts)
    .where(or(eq(blogPosts.id, idOrSlug), eq(blogPosts.slug, idOrSlug)))
    .limit(1);
  const existing = rows[0];
  if (!existing) {
    throw new Error(`Article "${idOrSlug}" not found.`);
  }

  const nextHtml = insertSvgComponentIntoHtml(
    existing.contentHtml,
    comp.componentId,
    options
  );
  const metrics = computeContentMetrics(nextHtml);
  const embeddedSvgIds = extractEmbeddedSvgIds(nextHtml);
  const embeddedWidgetIds = listHybridWidgetShortcodes(nextHtml);
  const nowIso = new Date().toISOString();

  const updated = {
    ...existing,
    contentHtml: nextHtml,
    readingTimeMinutes: metrics.readingTimeMinutes,
    wordCount: metrics.wordCount,
    embeddedSvgIdsJson: JSON.stringify(embeddedSvgIds),
    embeddedWidgetIdsJson: JSON.stringify(embeddedWidgetIds),
    updatedAt: nowIso,
  };

  await db
    .update(blogPosts)
    .set({
      contentHtml: nextHtml,
      readingTimeMinutes: metrics.readingTimeMinutes,
      wordCount: metrics.wordCount,
      embeddedSvgIdsJson: updated.embeddedSvgIdsJson,
      embeddedWidgetIdsJson: updated.embeddedWidgetIdsJson,
      updatedAt: nowIso,
    })
    .where(eq(blogPosts.id, existing.id));

  return { article: serializeBlogRow(updated), component: comp };
}

// ============================================================================
// Interactive SVG Visual Components Plugin Registry (`/plugins/[name]/resources`)
// ============================================================================

export async function listSvgComponents(
  d1: D1Database | undefined,
  options: { pluginName?: string; category?: string; search?: string } = {}
): Promise<SvgVisualComponentResource[]> {
  const byId = new Map<string, SvgVisualComponentResource>();
  for (const builtin of BUILTIN_PLUGIN_SVG_RESOURCES) {
    byId.set(builtin.componentId, builtin);
  }

  if (d1) {
    try {
      const db = drizzle(d1);
      const rows = await db
        .select()
        .from(cmsPluginSvgResources)
        .orderBy(desc(cmsPluginSvgResources.updatedAt));
      for (const row of rows) {
        byId.set(row.componentId, rowToSvgResource(row));
      }
    } catch {
      // Allow built-ins to still serve cleanly if migration hasn't run yet
    }
  }

  let list = Array.from(byId.values());
  if (options.pluginName && options.pluginName.trim()) {
    const p = normalizePluginName(options.pluginName);
    list = list.filter((item) => item.pluginName === p);
  }
  if (options.category && options.category.trim() && options.category !== 'all') {
    const c = options.category.trim().toLowerCase();
    list = list.filter((item) => item.category.toLowerCase() === c);
  }
  if (options.search && options.search.trim()) {
    const q = options.search.trim().toLowerCase();
    list = list.filter(
      (item) =>
        item.componentId.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  return list;
}

export async function listPluginsWithCounts(
  d1: D1Database | undefined
): Promise<Array<CmsPluginManifest & { resourceCount: number }>> {
  const allResources = await listSvgComponents(d1);
  const byPlugin = new Map<
    string,
    CmsPluginManifest & { resourceCount: number }
  >();

  for (const manifest of BUILTIN_CMS_PLUGINS) {
    byPlugin.set(manifest.name, { ...manifest, resourceCount: 0 });
  }

  for (const res of allResources) {
    const existing = byPlugin.get(res.pluginName);
    if (existing) {
      existing.resourceCount += 1;
    } else {
      byPlugin.set(res.pluginName, {
        name: res.pluginName,
        displayName: res.pluginName
          .split(/[-_]/)
          .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
          .join(' '),
        version: '1.0.0',
        description: `Custom CMS plugin storing interactive SVG visuals in /plugins/${res.pluginName}/resources.`,
        resourcesDirectory: `/plugins/${res.pluginName}/resources`,
        capabilities: [
          'svg-component-registry',
          'article-shortcode-embed',
          'mcp-bridge-authoring',
        ],
        resourceCount: 1,
      });
    }
  }

  return Array.from(byPlugin.values());
}

export async function getSvgComponentById(
  d1: D1Database | undefined,
  componentId: string
): Promise<SvgVisualComponentResource | null> {
  const normalized = normalizeSvgComponentId(componentId);
  if (!normalized) return null;

  if (d1) {
    try {
      const db = drizzle(d1);
      const rows = await db
        .select()
        .from(cmsPluginSvgResources)
        .where(eq(cmsPluginSvgResources.componentId, normalized))
        .limit(1);
      if (rows[0]) return rowToSvgResource(rows[0]);
    } catch {
      // fall back to built-ins
    }
  }

  return (
    BUILTIN_PLUGIN_SVG_RESOURCES.find((r) => r.componentId === normalized) ??
    null
  );
}

export interface UpsertSvgComponentInput {
  pluginName?: string;
  componentId: string;
  title: string;
  description?: string;
  category?: string;
  viewBox?: string;
  svgTemplate: string;
  controls?: SvgVisualControlSpec[];
  caption?: string;
  tags?: string[];
  sourceType?: 'admin_ui' | 'mcp_agent' | 'plugin_builtin';
}

export async function upsertSvgComponent(
  d1: D1Database,
  input: UpsertSvgComponentInput,
  actorId: string
): Promise<SvgVisualComponentResource> {
  const pluginName = normalizePluginName(
    input.pluginName || 'interactive-svg-visuals'
  );
  const componentId = normalizeSvgComponentId(input.componentId);
  if (!isValidPluginName(pluginName)) {
    throw new Error(
      `Invalid pluginName "${input.pluginName}". Use lowercase letters, numbers, hyphens or underscores (2–48 chars).`
    );
  }
  if (!isValidSvgComponentId(componentId)) {
    throw new Error(
      `Invalid componentId "${input.componentId}". Use lowercase letters, numbers, hyphens or underscores (2–64 chars).`
    );
  }

  const sanitizedSvg = sanitizeSvgMarkup(input.svgTemplate);
  if (!sanitizedSvg) {
    throw new Error('svgTemplate must contain valid SVG markup.');
  }

  const controls = (input.controls ?? []).map((c) => ({
    id: String(c.id).replace(/[^a-zA-Z0-9_]/g, ''),
    label: String(c.label || c.id),
    type: c.type === 'toggle' ? ('toggle' as const) : ('slider' as const),
    min: Number.isFinite(Number(c.min)) ? Number(c.min) : 0,
    max: Number.isFinite(Number(c.max)) ? Number(c.max) : 100,
    step:
      Number.isFinite(Number(c.step)) && Number(c.step) > 0
        ? Number(c.step)
        : 1,
    defaultValue: Number.isFinite(Number(c.defaultValue))
      ? Number(c.defaultValue)
      : 50,
    unit: typeof c.unit === 'string' ? c.unit : '',
  }));

  const resourcePath = buildPluginResourcePath(pluginName, componentId);
  const nowIso = new Date().toISOString();
  const db = drizzle(d1);

  const existing = await db
    .select()
    .from(cmsPluginSvgResources)
    .where(eq(cmsPluginSvgResources.componentId, componentId))
    .limit(1);

  const tags = Array.from(
    new Set((input.tags ?? []).map((t) => String(t).trim()).filter(Boolean))
  );

  if (existing[0]) {
    await db
      .update(cmsPluginSvgResources)
      .set({
        pluginName,
        resourcePath,
        title: input.title.trim(),
        description: (input.description ?? '').trim(),
        category: (input.category ?? 'general').trim(),
        viewBox: (input.viewBox ?? '0 0 600 260').trim() || '0 0 600 260',
        svgTemplate: sanitizedSvg,
        controlsJson: JSON.stringify(controls),
        caption: (input.caption ?? '').trim(),
        tagsJson: JSON.stringify(tags),
        sourceType: input.sourceType ?? existing[0].sourceType,
        updatedAt: nowIso,
      })
      .where(eq(cmsPluginSvgResources.id, existing[0].id));
  } else {
    await db.insert(cmsPluginSvgResources).values({
      id: crypto.randomUUID(),
      pluginName,
      componentId,
      resourcePath,
      title: input.title.trim(),
      description: (input.description ?? '').trim(),
      category: (input.category ?? 'general').trim(),
      viewBox: (input.viewBox ?? '0 0 600 260').trim() || '0 0 600 260',
      svgTemplate: sanitizedSvg,
      controlsJson: JSON.stringify(controls),
      caption: (input.caption ?? '').trim(),
      tagsJson: JSON.stringify(tags),
      sourceType: input.sourceType ?? 'admin_ui',
      createdBy: actorId,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  const saved = await getSvgComponentById(d1, componentId);
  return saved!;
}

export async function deleteSvgComponent(
  d1: D1Database,
  componentId: string
): Promise<boolean> {
  const normalized = normalizeSvgComponentId(componentId);
  const db = drizzle(d1);
  const existing = await db
    .select({ id: cmsPluginSvgResources.id })
    .from(cmsPluginSvgResources)
    .where(eq(cmsPluginSvgResources.componentId, normalized))
    .limit(1);
  if (!existing[0]) return false;
  await db
    .delete(cmsPluginSvgResources)
    .where(eq(cmsPluginSvgResources.id, existing[0].id));
  return true;
}

// ============================================================================
// MCP Secure String ID Access Key Management
// ============================================================================

function rowToMcpKeyDto(row: typeof mcpAccessKeys.$inferSelect): AdminMcpKeyDto {
  const rawScopes = parseStringArrayJson(row.scopesJson);
  const validSet = new Set<string>(ALL_MCP_KEY_SCOPES);
  const scopes = rawScopes.filter((s): s is McpKeyScope => validSet.has(s));
  return {
    id: row.id,
    keyPrefix: row.keyPrefix,
    label: row.label,
    scopes,
    isActive: row.isActive === 1,
    expiresAt: row.expiresAt ?? null,
    lastUsedAt: row.lastUsedAt ?? null,
    requestCount: row.requestCount,
    createdByAdminId: row.createdByAdminId ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function generateMcpAccessKey(
  d1: D1Database,
  input: {
    label: string;
    scopes?: McpKeyScope[];
    expiresAt?: string | null;
  },
  adminUserId: string
): Promise<{ secureStringId: string; key: AdminMcpKeyDto }> {
  const db = drizzle(d1);
  const nowIso = new Date().toISOString();
  const id = crypto.randomUUID();

  const secureStringId = `gptx_mcp_${randomToken(32)}`;
  const keyPrefix = `${secureStringId.slice(0, 16)}…`;
  const keyHash = await sha256Base64Url(secureStringId);

  const scopes: McpKeyScope[] =
    input.scopes && input.scopes.length > 0
      ? Array.from(new Set(input.scopes))
      : [...ALL_MCP_KEY_SCOPES];

  const expiresAt = input.expiresAt
    ? new Date(input.expiresAt).toISOString()
    : null;

  await db.insert(mcpAccessKeys).values({
    id,
    keyPrefix,
    keyHash,
    label: input.label.trim() || 'MCP Agent Key',
    scopesJson: JSON.stringify(scopes),
    isActive: 1,
    expiresAt,
    lastUsedAt: null,
    requestCount: 0,
    createdByAdminId: adminUserId,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const rows = await db
    .select()
    .from(mcpAccessKeys)
    .where(eq(mcpAccessKeys.id, id))
    .limit(1);

  return {
    secureStringId,
    key: rowToMcpKeyDto(rows[0]),
  };
}

export async function listMcpAccessKeys(
  d1: D1Database
): Promise<AdminMcpKeyDto[]> {
  try {
    const db = drizzle(d1);
    const rows = await db
      .select()
      .from(mcpAccessKeys)
      .orderBy(desc(mcpAccessKeys.createdAt));
    return rows.map(rowToMcpKeyDto);
  } catch {
    return [];
  }
}

export async function setMcpKeyActive(
  d1: D1Database,
  keyId: string,
  isActive: boolean
): Promise<AdminMcpKeyDto | null> {
  const db = drizzle(d1);
  const nowIso = new Date().toISOString();
  await db
    .update(mcpAccessKeys)
    .set({ isActive: isActive ? 1 : 0, updatedAt: nowIso })
    .where(eq(mcpAccessKeys.id, keyId));
  const rows = await db
    .select()
    .from(mcpAccessKeys)
    .where(eq(mcpAccessKeys.id, keyId))
    .limit(1);
  return rows[0] ? rowToMcpKeyDto(rows[0]) : null;
}

export async function deleteMcpAccessKey(
  d1: D1Database,
  keyId: string
): Promise<boolean> {
  const db = drizzle(d1);
  const existing = await db
    .select({ id: mcpAccessKeys.id })
    .from(mcpAccessKeys)
    .where(eq(mcpAccessKeys.id, keyId))
    .limit(1);
  if (!existing[0]) return false;
  await db.delete(mcpAccessKeys).where(eq(mcpAccessKeys.id, keyId));
  return true;
}

export interface VerifiedMcpAuth {
  ok: true;
  key: AdminMcpKeyDto;
}

export interface FailedMcpAuth {
  ok: false;
  status: 401 | 403;
  error: string;
}

export async function verifyMcpAccessKey(
  d1: D1Database,
  rawKey: string | null | undefined,
  requiredScope?: McpKeyScope
): Promise<VerifiedMcpAuth | FailedMcpAuth> {
  const token = (rawKey ?? '').trim();
  if (!token) {
    return {
      ok: false,
      status: 401,
      error:
        'Missing secure string ID. Generate a GPTX.VIP MCP key in /admin and pass it via `Authorization: Bearer <secure_string_id>` or `X-GPTXVIP-MCP-Key: <secure_string_id>`.',
    };
  }

  const keyHash = await sha256Base64Url(token);
  const db = drizzle(d1);
  const rows = await db
    .select()
    .from(mcpAccessKeys)
    .where(eq(mcpAccessKeys.keyHash, keyHash))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return {
      ok: false,
      status: 401,
      error:
        'Invalid GPTX.VIP MCP secure string ID. Verify the key generated in your Admin CMS Dashboard.',
    };
  }

  if (row.isActive !== 1) {
    return {
      ok: false,
      status: 403,
      error: 'This GPTX.VIP MCP secure string ID has been revoked.',
    };
  }

  const nowIso = new Date().toISOString();
  if (row.expiresAt && Date.parse(row.expiresAt) <= Date.parse(nowIso)) {
    return {
      ok: false,
      status: 403,
      error: 'This GPTX.VIP MCP secure string ID has expired.',
    };
  }

  const dto = rowToMcpKeyDto(row);
  if (requiredScope && !dto.scopes.includes(requiredScope)) {
    return {
      ok: false,
      status: 403,
      error: `MCP key "${dto.label}" lacks required scope "${requiredScope}".`,
    };
  }

  await db
    .update(mcpAccessKeys)
    .set({
      lastUsedAt: nowIso,
      requestCount: row.requestCount + 1,
      updatedAt: nowIso,
    })
    .where(eq(mcpAccessKeys.id, row.id));

  return {
    ok: true,
    key: {
      ...dto,
      lastUsedAt: nowIso,
      requestCount: row.requestCount + 1,
    },
  };
}
