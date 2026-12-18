import { desc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { cmsPluginSettings, cmsPluginSvgResources } from '../db/schema';
import type {
  CmsPluginManifest,
  CmsPluginSettingFieldSpec,
  CmsPluginSettingsDto,
} from '../../../shared/cmsPluginContracts';
import { normalizePluginName } from '../../../shared/cmsPluginContracts';
import {
  BUILTIN_CMS_PLUGINS,
  BUILTIN_PLUGIN_SVG_RESOURCES,
} from '../../plugins/registry';
import { BUILTIN_HYBRID_WIDGETS } from '../../plugins/hybrid-widgets/catalog';

function parseJsonObject(
  raw: string | null | undefined
): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function parseSchemaArray(
  raw: string | null | undefined
): CmsPluginSettingFieldSpec[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as CmsPluginSettingFieldSpec[])
      : [];
  } catch {
    return [];
  }
}

export async function listAllPluginSettings(
  d1: D1Database | undefined
): Promise<CmsPluginSettingsDto[]> {
  const builtinMap = new Map<string, CmsPluginManifest>();
  for (const manifest of BUILTIN_CMS_PLUGINS) {
    builtinMap.set(normalizePluginName(manifest.name), manifest);
  }

  const dbRows = d1
    ? await drizzle(d1)
        .select()
        .from(cmsPluginSettings)
        .orderBy(desc(cmsPluginSettings.updatedAt))
        .catch(() => [])
    : [];
  const rowMap = new Map<string, typeof cmsPluginSettings.$inferSelect>();
  for (const r of dbRows) {
    rowMap.set(normalizePluginName(r.pluginName), r);
  }

  const countMap = new Map<string, number>();
  for (const r of BUILTIN_PLUGIN_SVG_RESOURCES) {
    const p = normalizePluginName(r.pluginName);
    countMap.set(p, (countMap.get(p) ?? 0) + 1);
  }
  countMap.set('hybrid-widgets', BUILTIN_HYBRID_WIDGETS.length);

  if (d1) {
    try {
      const svgRows = await drizzle(d1)
        .select({
          pluginName: cmsPluginSvgResources.pluginName,
          componentId: cmsPluginSvgResources.componentId,
        })
        .from(cmsPluginSvgResources);
      const seenByPlugin = new Map<string, Set<string>>();
      for (const r of BUILTIN_PLUGIN_SVG_RESOURCES) {
        const p = normalizePluginName(r.pluginName);
        if (!seenByPlugin.has(p)) seenByPlugin.set(p, new Set());
        seenByPlugin.get(p)!.add(r.componentId);
      }
      for (const sr of svgRows) {
        const p = normalizePluginName(sr.pluginName);
        if (!seenByPlugin.has(p)) seenByPlugin.set(p, new Set());
        seenByPlugin.get(p)!.add(sr.componentId);
      }
      for (const [p, set] of seenByPlugin.entries()) {
        countMap.set(p, set.size);
      }
    } catch {
      // ignore if table not migrated yet
    }
  }

  const allNames = new Set<string>([...builtinMap.keys(), ...rowMap.keys()]);

  const out: CmsPluginSettingsDto[] = [];
  for (const pluginName of allNames) {
    const manifest = builtinMap.get(pluginName);
    const row = rowMap.get(pluginName);
    const defaultSettings = manifest?.defaultSettings ?? {};
    const persisted = row ? parseJsonObject(row.settingsJson) : {};
    const effectiveSettings = { ...defaultSettings, ...persisted };

    out.push({
      pluginName,
      displayName:
        row?.displayName?.trim() || manifest?.displayName || pluginName,
      description: row?.description?.trim() || manifest?.description || '',
      version: row?.version || manifest?.version || '1.0.0',
      enabled: row ? row.enabled === 1 : true,
      isBuiltin: Boolean(manifest),
      isCustomized: Boolean(row),
      capabilities: manifest?.capabilities ?? ['custom-plugin'],
      resourcesDirectory:
        manifest?.resourcesDirectory ?? `/plugins/${pluginName}/resources`,
      resourceCount: countMap.get(pluginName) ?? 0,
      defaultSettings,
      settings: effectiveSettings,
      settingsSchema:
        manifest?.settingsSchema ??
        (row ? parseSchemaArray(row.schemaJson) : []),
      updatedBy: row?.updatedBy ?? null,
      updatedAt: row?.updatedAt ?? null,
    });
  }

  return out;
}

export async function getPluginSettings(
  d1: D1Database | undefined,
  pluginName: string
): Promise<CmsPluginSettingsDto | null> {
  const normalized = normalizePluginName(pluginName);
  const all = await listAllPluginSettings(d1);
  return all.find((p) => p.pluginName === normalized) ?? null;
}

export async function upsertPluginSettings(
  d1: D1Database,
  pluginName: string,
  patch: {
    enabled?: boolean;
    settings?: Record<string, unknown>;
    merge?: boolean;
    displayName?: string;
    description?: string;
    version?: string;
    settingsSchema?: CmsPluginSettingFieldSpec[];
  },
  actorId: string | null
): Promise<CmsPluginSettingsDto> {
  const normalized = normalizePluginName(pluginName);
  const existing = await getPluginSettings(d1, normalized);
  const nowIso = new Date().toISOString();

  const baseSettings =
    patch.merge !== false
      ? (existing?.settings ?? {})
      : (existing?.defaultSettings ?? {});
  const mergedSettings = patch.settings
    ? { ...baseSettings, ...patch.settings }
    : baseSettings;

  const displayName =
    patch.displayName?.trim() || existing?.displayName || normalized;
  const description =
    patch.description !== undefined
      ? patch.description.trim()
      : (existing?.description ?? '');
  const version = patch.version?.trim() || existing?.version || '1.0.0';
  const enabled =
    patch.enabled !== undefined ? patch.enabled : (existing?.enabled ?? true);
  const schemaJson = patch.settingsSchema
    ? JSON.stringify(patch.settingsSchema)
    : JSON.stringify(existing?.settingsSchema ?? []);

  const db = drizzle(d1);
  await db
    .insert(cmsPluginSettings)
    .values({
      pluginName: normalized,
      displayName,
      description,
      version,
      enabled: enabled ? 1 : 0,
      settingsJson: JSON.stringify(mergedSettings),
      schemaJson,
      updatedBy: actorId,
      createdAt: nowIso,
      updatedAt: nowIso,
    })
    .onConflictDoUpdate({
      target: cmsPluginSettings.pluginName,
      set: {
        displayName,
        description,
        version,
        enabled: enabled ? 1 : 0,
        settingsJson: JSON.stringify(mergedSettings),
        schemaJson,
        updatedBy: actorId,
        updatedAt: nowIso,
      },
    });

  return (await getPluginSettings(d1, normalized))!;
}

export async function resetPluginSettings(
  d1: D1Database,
  pluginName: string
): Promise<{ reset: boolean; plugin: CmsPluginSettingsDto | null }> {
  const normalized = normalizePluginName(pluginName);
  const db = drizzle(d1);
  await db
    .delete(cmsPluginSettings)
    .where(eq(cmsPluginSettings.pluginName, normalized));
  const plugin = await getPluginSettings(d1, normalized);
  return { reset: true, plugin };
}
