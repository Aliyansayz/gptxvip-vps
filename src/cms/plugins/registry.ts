/**
 * Built-in CMS Plugins Registry (`/plugins/[name_of_plugin]/resources/`).
 *
 * Bundled via static JSON imports so Cloudflare Workers edge runtimes can
 * serve built-in plugin resources with zero filesystem I/O, while custom
 * resources created via Admin CMS or MCP Bridge are persisted in Cloudflare D1.
 */

import type {
  CmsPluginManifest,
  SvgVisualComponentResource,
  SvgVisualControlSpec,
} from '../../shared/cmsPluginContracts';
import {
  buildPluginResourcePath,
  normalizePluginName,
  normalizeSvgComponentId,
  sanitizeSvgMarkup,
} from '../../shared/cmsPluginContracts';

import interactiveSvgPluginManifest from './interactive-svg-visuals/plugin.json';
import seoSuiteManifest from './seo-suite/plugin.json';
import hybridWidgetsManifest from './hybrid-widgets/plugin.json';
import mcpBridgeManifest from './mcp-bridge/plugin.json';

import attentionHeatmapLive from './interactive-svg-visuals/resources/attention-heatmap-live.json';
import gradientDescentBowl from './interactive-svg-visuals/resources/gradient-descent-bowl.json';
import agentOrchestrationPipeline from './interactive-svg-visuals/resources/agent-orchestration-pipeline.json';
import quantSpreadZscore from './interactive-svg-visuals/resources/quant-spread-zscore.json';

interface RawPluginSvgFile {
  pluginName: string;
  componentId: string;
  title: string;
  description: string;
  category: string;
  viewBox: string;
  caption: string;
  tags: string[];
  controls: SvgVisualControlSpec[];
  svgTemplate: string;
}

const BUILTIN_TIMESTAMP = '2026-12-18T00:00:00.000Z';

function hydrateBuiltinResource(
  raw: RawPluginSvgFile
): SvgVisualComponentResource {
  const pluginName = normalizePluginName(raw.pluginName);
  const componentId = normalizeSvgComponentId(raw.componentId);
  return {
    id: `builtin:${pluginName}:${componentId}`,
    pluginName,
    componentId,
    resourcePath: buildPluginResourcePath(pluginName, componentId),
    title: raw.title,
    description: raw.description,
    category: raw.category,
    viewBox: raw.viewBox || '0 0 600 260',
    svgTemplate: sanitizeSvgMarkup(raw.svgTemplate),
    controls: raw.controls ?? [],
    caption: raw.caption ?? '',
    tags: raw.tags ?? [],
    sourceType: 'plugin_builtin',
    createdBy: 'gptxvip-plugin',
    createdAt: BUILTIN_TIMESTAMP,
    updatedAt: BUILTIN_TIMESTAMP,
  };
}

export const BUILTIN_CMS_PLUGINS: readonly CmsPluginManifest[] = [
  interactiveSvgPluginManifest as CmsPluginManifest,
  seoSuiteManifest as CmsPluginManifest,
  hybridWidgetsManifest as CmsPluginManifest,
  mcpBridgeManifest as CmsPluginManifest,
];

export const BUILTIN_PLUGIN_SVG_RESOURCES: readonly SvgVisualComponentResource[] = [
  hydrateBuiltinResource(agentOrchestrationPipeline as RawPluginSvgFile),
  hydrateBuiltinResource(attentionHeatmapLive as RawPluginSvgFile),
  hydrateBuiltinResource(gradientDescentBowl as RawPluginSvgFile),
  hydrateBuiltinResource(quantSpreadZscore as RawPluginSvgFile),
];

export function getBuiltinSvgResourceById(
  componentId: string
): SvgVisualComponentResource | null {
  const normalized = normalizeSvgComponentId(componentId);
  return (
    BUILTIN_PLUGIN_SVG_RESOURCES.find((r) => r.componentId === normalized) ??
    null
  );
}
