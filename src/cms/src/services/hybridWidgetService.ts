import { asc, eq, or } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { blogPosts, cmsHybridWidgets } from '../db/schema';
import { computeContentMetrics } from '../../../shared/cmsContracts';
import {
  extractEmbeddedSvgIds,
  insertHybridWidgetIntoHtml,
  isValidHybridWidgetId,
  listHybridWidgetShortcodes,
  normalizeHybridWidgetId,
  sanitizeHybridWidgetHtml,
  type HybridWidget,
  type HybridWidgetCategory,
} from '../../../shared/cmsPluginContracts';
import { BUILTIN_HYBRID_WIDGETS } from '../../plugins/hybrid-widgets/catalog';
import { serializeBlogRow } from '../utils/htmlSanitizer';

function parseStringRecord(
  raw: string | null | undefined
): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) out[k] = String(v ?? '');
    return out;
  } catch {
    return {};
  }
}

function parseTagsArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function normalizeCategory(raw: string | undefined): HybridWidgetCategory {
  switch (raw) {
    case 'banner':
    case 'checklist':
    case 'callout':
    case 'stat':
    case 'ornament':
    case 'equation':
    case 'experiment':
    case 'quiz-svg':
      return raw;
    default:
      return 'panel';
  }
}

function rowToHybridWidgetDto(
  row: typeof cmsHybridWidgets.$inferSelect
): HybridWidget {
  return {
    id: row.id,
    widgetId: row.widgetId,
    name: row.name,
    description: row.description || '',
    category: normalizeCategory(row.category),
    htmlMarkup: sanitizeHybridWidgetHtml(row.htmlMarkup),
    defaultValues: parseStringRecord(row.defaultValuesJson),
    usageContext: row.usageContext || '',
    tags: parseTagsArray(row.tagsJson),
    sourceType: row.sourceType === 'mcp_agent' ? 'mcp_agent' : 'admin_ui',
    createdBy: row.createdBy ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listHybridWidgets(
  d1: D1Database | undefined,
  options: { category?: string; search?: string } = {}
): Promise<HybridWidget[]> {
  const byWidgetId = new Map<string, HybridWidget>();
  for (const b of BUILTIN_HYBRID_WIDGETS) {
    byWidgetId.set(b.widgetId, b);
  }

  if (d1) {
    try {
      const rows = await drizzle(d1)
        .select()
        .from(cmsHybridWidgets)
        .orderBy(asc(cmsHybridWidgets.name));
      for (const r of rows) {
        const dto = rowToHybridWidgetDto(r);
        byWidgetId.set(dto.widgetId, dto);
      }
    } catch {
      // graceful if table not migrated yet
    }
  }

  let list = Array.from(byWidgetId.values());
  if (options.category && options.category.trim() && options.category !== 'all') {
    const cat = options.category.trim().toLowerCase();
    list = list.filter((w) => w.category.toLowerCase() === cat);
  }
  if (options.search && options.search.trim()) {
    const q = options.search.trim().toLowerCase();
    list = list.filter(
      (w) =>
        w.widgetId.toLowerCase().includes(q) ||
        w.name.toLowerCase().includes(q) ||
        w.description.toLowerCase().includes(q) ||
        w.tags.some((t) => t.toLowerCase().includes(q))
    );
  }
  return list;
}

export async function getHybridWidgetByIdOrSlug(
  d1: D1Database | undefined,
  idOrWidgetId: string
): Promise<HybridWidget | null> {
  const raw = String(idOrWidgetId || '').trim();
  const normalized = normalizeHybridWidgetId(raw);
  if (d1) {
    try {
      const rows = await drizzle(d1)
        .select()
        .from(cmsHybridWidgets)
        .where(
          or(
            eq(cmsHybridWidgets.id, raw),
            eq(cmsHybridWidgets.widgetId, normalized)
          )
        )
        .limit(1);
      if (rows[0]) return rowToHybridWidgetDto(rows[0]);
    } catch {
      // fall through
    }
  }
  return (
    BUILTIN_HYBRID_WIDGETS.find(
      (w) => w.widgetId === normalized || w.id === raw
    ) ?? null
  );
}

export async function upsertHybridWidget(
  d1: D1Database,
  input: {
    widgetId: string;
    name: string;
    description?: string;
    category?: string;
    htmlMarkup: string;
    defaultValues?: Record<string, string>;
    usageContext?: string;
    tags?: string[];
  },
  actorId: string | null,
  sourceType: 'admin_ui' | 'mcp_agent' = 'admin_ui'
): Promise<HybridWidget> {
  const widgetId = normalizeHybridWidgetId(input.widgetId);
  if (!isValidHybridWidgetId(widgetId)) {
    throw new Error(
      'Invalid widgetId. Use 2–64 lowercase letters, digits, hyphens, or underscores.'
    );
  }
  const sanitizedMarkup = sanitizeHybridWidgetHtml(input.htmlMarkup);
  if (!sanitizedMarkup) {
    throw new Error('Widget htmlMarkup cannot be empty after sanitization.');
  }

  const defaultValues: Record<string, string> = {};
  for (const [k, v] of Object.entries(input.defaultValues ?? {})) {
    defaultValues[k] = String(v ?? '');
  }
  const tags = (input.tags ?? [])
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 20);
  const nowIso = new Date().toISOString();
  const db = drizzle(d1);

  const existing = await db
    .select()
    .from(cmsHybridWidgets)
    .where(eq(cmsHybridWidgets.widgetId, widgetId))
    .limit(1);

  if (existing[0]) {
    await db
      .update(cmsHybridWidgets)
      .set({
        name: input.name.trim().slice(0, 120) || existing[0].name,
        description: (input.description ?? existing[0].description)
          .trim()
          .slice(0, 400),
        category: normalizeCategory(input.category ?? existing[0].category),
        htmlMarkup: sanitizedMarkup,
        defaultValuesJson: JSON.stringify(defaultValues),
        usageContext: (input.usageContext ?? existing[0].usageContext)
          .trim()
          .slice(0, 300),
        tagsJson: JSON.stringify(tags),
        updatedAt: nowIso,
      })
      .where(eq(cmsHybridWidgets.id, existing[0].id));
    return (await getHybridWidgetByIdOrSlug(d1, existing[0].id))!;
  }

  const id = crypto.randomUUID();
  await db.insert(cmsHybridWidgets).values({
    id,
    widgetId,
    name: input.name.trim().slice(0, 120),
    description: (input.description ?? '').trim().slice(0, 400),
    category: normalizeCategory(input.category),
    htmlMarkup: sanitizedMarkup,
    defaultValuesJson: JSON.stringify(defaultValues),
    usageContext: (input.usageContext ?? '').trim().slice(0, 300),
    tagsJson: JSON.stringify(tags),
    sourceType,
    createdBy: actorId,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  return (await getHybridWidgetByIdOrSlug(d1, id))!;
}

export async function deleteHybridWidget(
  d1: D1Database,
  idOrWidgetId: string
): Promise<boolean> {
  const existing = await getHybridWidgetByIdOrSlug(d1, idOrWidgetId);
  if (!existing) return false;
  if (existing.sourceType === 'app_builtin') {
    throw new Error('Built-in hybrid widgets cannot be deleted.');
  }
  const db = drizzle(d1);
  await db
    .delete(cmsHybridWidgets)
    .where(eq(cmsHybridWidgets.id, existing.id));
  return true;
}

export async function insertHybridWidgetIntoBlogPost(
  d1: D1Database,
  articleIdOrSlug: string,
  widgetId: string,
  options: {
    position?:
      | 'append'
      | 'prepend'
      | 'after_first_paragraph'
      | 'after_heading'
      | 'before_heading';
    headingMatch?: string;
    afterHeadingText?: string;
    params?: Record<string, string>;
  } = {}
) {
  const widget = await getHybridWidgetByIdOrSlug(d1, widgetId);
  if (!widget) {
    throw new Error(`Hybrid widget "${widgetId}" not found.`);
  }
  const db = drizzle(d1);
  const rows = await db
    .select()
    .from(blogPosts)
    .where(
      or(eq(blogPosts.id, articleIdOrSlug), eq(blogPosts.slug, articleIdOrSlug))
    )
    .limit(1);
  const existing = rows[0];
  if (!existing) {
    throw new Error(`Article "${articleIdOrSlug}" not found.`);
  }

  const nextHtml = insertHybridWidgetIntoHtml(
    existing.contentHtml,
    widget.widgetId,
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

  return { article: serializeBlogRow(updated), widget };
}
