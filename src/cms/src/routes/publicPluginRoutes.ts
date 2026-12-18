import { Hono } from 'hono';
import type { CmsWorkerEnv, CmsWorkerVariables } from '../env';
import {
  normalizePluginName,
  normalizeSvgComponentId,
} from '../../../shared/cmsPluginContracts';
import { buildVerificationMetaTags } from '../../../shared/seoSuiteContracts';
import {
  getSvgComponentById,
  listPluginsWithCounts,
  listSvgComponents,
} from '../services/svgAndMcpService';
import {
  getPluginSettings,
  listAllPluginSettings,
} from '../services/pluginSettingsService';
import {
  getHybridWidgetByIdOrSlug,
  listHybridWidgets,
} from '../services/hybridWidgetService';
import { getSeoSuiteSettings } from '../services/seoSuiteService';

export function createPublicPluginApiRoutes() {
  const routes = new Hono<{
    Bindings: CmsWorkerEnv;
    Variables: CmsWorkerVariables;
  }>();

  routes.get('/plugins/settings', async (c) => {
    const plugins = await listAllPluginSettings(c.env?.DB);
    c.header('Cache-Control', 'public, max-age=60');
    return c.json({ ok: true, count: plugins.length, plugins });
  });

  routes.get('/plugins/:pluginName/settings', async (c) => {
    const pluginName = decodeURIComponent(c.req.param('pluginName'));
    const plugin = await getPluginSettings(c.env?.DB, pluginName);
    if (!plugin) {
      return c.json({ ok: false, error: `Plugin "${pluginName}" not found` }, 404);
    }
    c.header('Cache-Control', 'public, max-age=60');
    return c.json({ ok: true, plugin });
  });

  routes.get('/plugins/hybrid-widgets', async (c) => {
    const category = c.req.query('category') || '';
    const search = c.req.query('search') || '';
    const widgets = await listHybridWidgets(c.env?.DB, { category, search });
    c.header('Cache-Control', 'public, max-age=60');
    return c.json({ ok: true, widgets });
  });

  routes.get('/plugins/hybrid-widgets/:widgetId', async (c) => {
    const widget = await getHybridWidgetByIdOrSlug(
      c.env?.DB,
      decodeURIComponent(c.req.param('widgetId'))
    );
    if (!widget) {
      return c.json({ ok: false, error: 'Hybrid widget not found' }, 404);
    }
    c.header('Cache-Control', 'public, max-age=60');
    return c.json({ ok: true, widget });
  });

  routes.get('/plugins/svg-components', async (c) => {
    const pluginName = c.req.query('plugin') || '';
    const category = c.req.query('category') || '';
    const [plugins, components] = await Promise.all([
      listPluginsWithCounts(c.env?.DB),
      listSvgComponents(c.env?.DB, { pluginName, category }),
    ]);
    c.header('Cache-Control', 'public, max-age=60');
    return c.json({ ok: true, plugins, components });
  });

  routes.get('/plugins/svg-components/:componentId', async (c) => {
    const component = await getSvgComponentById(
      c.env?.DB,
      decodeURIComponent(c.req.param('componentId'))
    );
    if (!component) {
      return c.json({ ok: false, error: 'SVG visual component not found' }, 404);
    }
    c.header('Cache-Control', 'public, max-age=60');
    return c.json({ ok: true, component });
  });

  routes.get('/seo/meta', async (c) => {
    const settings = await getSeoSuiteSettings(c.env?.DB);
    c.header('Cache-Control', 'public, max-age=60');
    return c.json({
      ok: true,
      enabled: settings.enabled,
      siteName: settings.siteName,
      titleSeparator: settings.titleSeparator,
      homeTitle: settings.homeTitle,
      homeDescription: settings.homeDescription,
      defaultOgImageUrl: settings.defaultOgImageUrl,
      verificationMetaTags: buildVerificationMetaTags(settings),
    });
  });

  return routes;
}

/**
 * Direct CMS Plugin Resource Directory Routes:
 * - `GET /plugins`
 * - `GET /plugins/:pluginName/resources`
 * - `GET /plugins/:pluginName/resources/:resourceFile`
 */
export function createPluginDirectoryRoutes() {
  const plugins = new Hono<{
    Bindings: CmsWorkerEnv;
    Variables: CmsWorkerVariables;
  }>();

  plugins.get('/', async (c) => {
    const list = await listPluginsWithCounts(c.env?.DB);
    return c.json({ ok: true, plugins: list });
  });

  plugins.get('/:pluginName/resources', async (c) => {
    const pluginName = normalizePluginName(c.req.param('pluginName'));
    const resources = await listSvgComponents(c.env?.DB, { pluginName });
    return c.json({
      ok: true,
      pluginName,
      directory: `/plugins/${pluginName}/resources`,
      resources,
    });
  });

  plugins.get('/:pluginName/resources/:resourceFile', async (c) => {
    const pluginName = normalizePluginName(c.req.param('pluginName'));
    const rawFile = decodeURIComponent(c.req.param('resourceFile')).replace(
      /\.json$/i,
      ''
    );
    const componentId = normalizeSvgComponentId(rawFile);
    const component = await getSvgComponentById(c.env?.DB, componentId);
    if (!component || component.pluginName !== pluginName) {
      return c.json(
        {
          ok: false,
          error: `Resource not found at /plugins/${pluginName}/resources/${rawFile}`,
        },
        404
      );
    }
    c.header('Cache-Control', 'public, max-age=60');
    return c.json(component);
  });

  return plugins;
}
