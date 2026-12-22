import { Hono } from 'hono';
import type { CmsWorkerEnv, CmsWorkerVariables } from '../env';
import {
  buildCatalogCategoryJsonLd,
  buildCatalogIndexJsonLd,
  buildCatalogPromptJsonLd,
} from '../../../shared/mediaAndCatalogContracts';
import {
  buildCatalogCategorySeo,
  buildCatalogFacetHubJsonLd,
  buildCatalogFacetHubSeo,
  buildCatalogIndexSeo,
  buildCatalogModelHubJsonLd,
  buildCatalogModelHubSeo,
  buildCatalogPackJsonLd,
  buildCatalogPackSeo,
  buildCatalogPromptSeo,
  buildCatalogToolJsonLd,
  buildCatalogToolSeo,
  buildCatalogToolsIndexSeo,
  catalogFacetHubPath,
  catalogModelHubPath,
  catalogToolPath,
  getCatalogModelBySlug,
  listAllCatalogTools,
  listCatalogFacetHubEntries,
  listCatalogModelHubs,
  promptMatchesCatalogModel,
  resolveFacetTypeSegment,
} from '../../../shared/catalogRouting';
import {
  getCatalogFacetHub,
  getCatalogTool,
  isFacetHubIndexable,
  promptMatchesFacetHub,
} from '../../../shared/catalogFacets';
import {
  getCatalogPromptByIdOrSlug,
  getPromptCategoryByIdOrSlug,
  getPromptPackByIdOrSlug,
  incrementPromptCopyCount,
  listCatalogPrompts,
  listPromptCategories,
  listPromptPacks,
  seedInitialPromptCatalogMockup,
} from '../services/promptCatalogService';
import { getSeoSuiteSettings } from '../services/seoSuiteService';

function seoResponse(seo: {
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  keywords?: string[];
  imageUrl?: string | null;
}) {
  return {
    title: seo.title,
    description: seo.description,
    canonicalUrl: seo.canonicalUrl,
    robots: seo.robots,
    keywords: seo.keywords ?? [],
    imageUrl: seo.imageUrl ?? null,
  };
}

export function createPublicCatalogRoutes() {
  const catalog = new Hono<{
    Bindings: CmsWorkerEnv;
    Variables: CmsWorkerVariables;
  }>();

  // Public Catalog Index (`/api/catalog`): categories + featured/trending prompts + SEO metadata
  catalog.get('/', async (c) => {
    if (!c.env?.DB) {
      return c.json({ ok: false, error: 'Database unavailable' }, 503);
    }

    await seedInitialPromptCatalogMockup(c.env.DB, 'system_auto', {
      onlyIfEmpty: true,
    });

    const search = (c.req.query('search') ?? '').trim();
    const model = (c.req.query('model') ?? '').trim();
    const categorySlug = (c.req.query('category') ?? '').trim();

    const [categories, prompts, seoSettings] = await Promise.all([
      listPromptCategories(c.env.DB, { publicOnly: true }),
      listCatalogPrompts(c.env.DB, {
        publicOnly: true,
        categoryIdOrSlug: categorySlug || undefined,
        model: model || undefined,
        search: search || undefined,
      }),
      getSeoSuiteSettings(c.env.DB),
    ]);

    const origin = (c.env.APP_ORIGIN || new URL(c.req.url).origin).replace(
      /\/+$/,
      ''
    );
    const seo = buildCatalogIndexSeo(origin, {
      siteName: seoSettings.siteName,
      defaultDescription: seoSettings.catalogDefaultDescription,
    });

    c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return c.json({
      ok: true,
      categories,
      prompts,
      seo: {
        title: seo.title,
        description: seo.description,
        canonicalUrl: seo.canonicalUrl,
        robots: seo.robots,
        keywords: seo.keywords ?? [],
        imageUrl: seo.imageUrl ?? null,
      },
      jsonLd: buildCatalogIndexJsonLd(origin, categories),
    });
  });

  // Public Category Detail (`/api/catalog/categories/:slug`)
  catalog.get('/categories/:slug', async (c) => {
    if (!c.env?.DB) {
      return c.json({ ok: false, error: 'Database unavailable' }, 503);
    }

    const slug = (c.req.param('slug') ?? '').trim().toLowerCase();
    if (!slug) {
      return c.json({ ok: false, error: 'Category slug is required' }, 400);
    }

    const category = await getPromptCategoryByIdOrSlug(c.env.DB, slug, {
      publicOnly: true,
    });
    if (!category) {
      return c.json({ ok: false, error: 'Prompt category not found' }, 404);
    }

    const [prompts, seoSettings] = await Promise.all([
      listCatalogPrompts(c.env.DB, {
        categoryIdOrSlug: category.id,
        publicOnly: true,
      }),
      getSeoSuiteSettings(c.env.DB),
    ]);

    const origin = (c.env.APP_ORIGIN || new URL(c.req.url).origin).replace(
      /\/+$/,
      ''
    );
    const seo = buildCatalogCategorySeo(origin, category, {
      titleTemplate: seoSettings.catalogTitleTemplate,
      defaultDescription: seoSettings.catalogDefaultDescription,
      siteName: seoSettings.siteName,
    });

    c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return c.json({
      ok: true,
      category: { ...category, promptCount: prompts.length },
      prompts,
      seo: {
        title: seo.title,
        description: seo.description,
        canonicalUrl: seo.canonicalUrl,
        robots: seo.robots,
        keywords: seo.keywords ?? [],
        imageUrl: seo.imageUrl ?? null,
      },
      jsonLd: buildCatalogCategoryJsonLd(origin, category, prompts),
    });
  });

  // Public Model Hubs (`/api/catalog/models` + `/api/catalog/models/:slug`)
  catalog.get('/models', async (c) => {
    if (!c.env?.DB) {
      return c.json({ ok: false, error: 'Database unavailable' }, 503);
    }
    await seedInitialPromptCatalogMockup(c.env.DB, 'system_auto', {
      onlyIfEmpty: true,
    });
    const prompts = await listCatalogPrompts(c.env.DB, { publicOnly: true });
    const origin = (c.env.APP_ORIGIN || new URL(c.req.url).origin).replace(
      /\/+$/,
      ''
    );
    c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return c.json({
      ok: true,
      models: listCatalogModelHubs(prompts).map(({ model, count }) => ({
        slug: model.slug,
        name: model.name,
        summary: model.summary,
        promptCount: count,
        hubUrl: `${origin}${catalogModelHubPath(model.slug)}`,
      })),
    });
  });

  catalog.get('/models/:slug', async (c) => {
    if (!c.env?.DB) {
      return c.json({ ok: false, error: 'Database unavailable' }, 503);
    }
    const slug = (c.req.param('slug') ?? '').trim().toLowerCase();
    const model = getCatalogModelBySlug(slug);
    if (!model) {
      return c.json({ ok: false, error: 'Catalog model not found' }, 404);
    }

    await seedInitialPromptCatalogMockup(c.env.DB, 'system_auto', {
      onlyIfEmpty: true,
    });
    const allPrompts = await listCatalogPrompts(c.env.DB, { publicOnly: true });
    const prompts = allPrompts.filter((p) =>
      promptMatchesCatalogModel(p, model.slug)
    );
    const origin = (c.env.APP_ORIGIN || new URL(c.req.url).origin).replace(
      /\/+$/,
      ''
    );
    const seo = buildCatalogModelHubSeo(origin, model, prompts);

    c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return c.json({
      ok: true,
      model: {
        slug: model.slug,
        name: model.name,
        summary: model.summary,
        intro: model.intro,
        accentColor: model.accentColor,
      },
      prompts,
      seo: {
        title: seo.title,
        description: seo.description,
        canonicalUrl: seo.canonicalUrl,
        robots: seo.robots,
        keywords: seo.keywords ?? [],
        imageUrl: seo.imageUrl ?? null,
      },
      jsonLd: buildCatalogModelHubJsonLd(origin, model, prompts),
    });
  });

  // Public Single Prompt Detail (`/api/catalog/prompts/:slug`)
  catalog.get('/prompts/:slug', async (c) => {
    if (!c.env?.DB) {
      return c.json({ ok: false, error: 'Database unavailable' }, 503);
    }

    const slug = (c.req.param('slug') ?? '').trim().toLowerCase();
    const found = await getCatalogPromptByIdOrSlug(c.env.DB, slug, {
      publicOnly: true,
    });
    if (!found) {
      return c.json({ ok: false, error: 'Prompt not found' }, 404);
    }

    const siblingPrompts = await listCatalogPrompts(c.env.DB, {
      categoryIdOrSlug: found.category.id,
      publicOnly: true,
    });
    const related = siblingPrompts
      .filter((item) => item.id !== found.prompt.id)
      .slice(0, 4);

    const origin = (c.env.APP_ORIGIN || new URL(c.req.url).origin).replace(
      /\/+$/,
      ''
    );
    const seo = buildCatalogPromptSeo(origin, found.category, found.prompt);

    c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return c.json({
      ok: true,
      prompt: found.prompt,
      category: found.category,
      related,
      seo: {
        title: seo.title,
        description: seo.description,
        canonicalUrl: seo.canonicalUrl,
        robots: seo.robots,
        keywords: seo.keywords ?? [],
        imageUrl: seo.imageUrl ?? null,
      },
      jsonLd: buildCatalogPromptJsonLd(origin, found.category, found.prompt),
    });
  });

  // Public Facet Hubs (`/api/catalog/facets` + `/api/catalog/facets/:type/:slug`)
  catalog.get('/facets', async (c) => {
    if (!c.env?.DB) {
      return c.json({ ok: false, error: 'Database unavailable' }, 503);
    }
    await seedInitialPromptCatalogMockup(c.env.DB, 'system_auto', {
      onlyIfEmpty: true,
    });
    const typeParam = (c.req.query('type') ?? '').trim();
    const type = typeParam ? resolveFacetTypeSegment(typeParam) : null;
    if (typeParam && !type) {
      return c.json({ ok: false, error: 'Unknown facet type' }, 400);
    }
    const prompts = await listCatalogPrompts(c.env.DB, { publicOnly: true });
    const entries = listCatalogFacetHubEntries(prompts, type ?? undefined);
    c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return c.json({
      ok: true,
      facets: entries.map(({ hub, prompts: matched, indexable }) => ({
        type: hub.type,
        slug: hub.slug,
        name: hub.name,
        summary: hub.summary,
        promptCount: matched.length,
        indexable,
        path: catalogFacetHubPath(hub.type, hub.slug),
      })),
    });
  });

  catalog.get('/facets/:type/:slug', async (c) => {
    if (!c.env?.DB) {
      return c.json({ ok: false, error: 'Database unavailable' }, 503);
    }
    const type = resolveFacetTypeSegment(c.req.param('type'));
    if (!type) {
      return c.json({ ok: false, error: 'Unknown facet type' }, 404);
    }
    const hub = getCatalogFacetHub(type, c.req.param('slug'));
    if (!hub) {
      return c.json({ ok: false, error: 'Facet hub not found' }, 404);
    }
    await seedInitialPromptCatalogMockup(c.env.DB, 'system_auto', {
      onlyIfEmpty: true,
    });
    const allPrompts = await listCatalogPrompts(c.env.DB, {
      publicOnly: true,
    });
    const prompts = allPrompts.filter((prompt) =>
      promptMatchesFacetHub(prompt, hub)
    );
    const origin = (c.env.APP_ORIGIN || new URL(c.req.url).origin).replace(
      /\/+$/,
      ''
    );
    const seo = buildCatalogFacetHubSeo(origin, hub, prompts);
    const path = catalogFacetHubPath(hub.type, hub.slug);
    c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return c.json({
      ok: true,
      facet: {
        ...hub,
        promptCount: prompts.length,
        indexable: isFacetHubIndexable(hub, prompts.length),
        path,
      },
      prompts,
      seo: seoResponse(seo),
      jsonLd: buildCatalogFacetHubJsonLd(origin, hub, prompts),
    });
  });

  // Public Prompt Packs (`/api/catalog/packs` + `/api/catalog/packs/:slug`)
  catalog.get('/packs', async (c) => {
    if (!c.env?.DB) {
      return c.json({ ok: false, error: 'Database unavailable' }, 503);
    }
    await seedInitialPromptCatalogMockup(c.env.DB, 'system_auto', {
      onlyIfEmpty: true,
    });
    const packs = await listPromptPacks(c.env.DB, { publicOnly: true });
    c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return c.json({ ok: true, packs });
  });

  catalog.get('/packs/:slug', async (c) => {
    if (!c.env?.DB) {
      return c.json({ ok: false, error: 'Database unavailable' }, 503);
    }
    const slug = (c.req.param('slug') ?? '').trim().toLowerCase();
    const found = await getPromptPackByIdOrSlug(c.env.DB, slug, {
      publicOnly: true,
    });
    if (!found) {
      return c.json({ ok: false, error: 'Prompt pack not found' }, 404);
    }
    const origin = (c.env.APP_ORIGIN || new URL(c.req.url).origin).replace(
      /\/+$/,
      ''
    );
    const seo = buildCatalogPackSeo(origin, found.pack, found.prompts);
    c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return c.json({
      ok: true,
      pack: found.pack,
      prompts: found.prompts,
      seo: seoResponse(seo),
      jsonLd: buildCatalogPackJsonLd(origin, found.pack, found.prompts),
    });
  });

  // Public Free Tools (`/api/catalog/tools` + `/api/catalog/tools/:slug`)
  catalog.get('/tools', async (c) => {
    const origin = (c.env.APP_ORIGIN || new URL(c.req.url).origin).replace(
      /\/+$/,
      ''
    );
    const seo = buildCatalogToolsIndexSeo(origin);
    return c.json({
      ok: true,
      tools: listAllCatalogTools().map((tool) => ({
        ...tool,
        path: catalogToolPath(tool.slug),
      })),
      seo: seoResponse(seo),
    });
  });

  catalog.get('/tools/:slug', async (c) => {
    const slug = (c.req.param('slug') ?? '').trim().toLowerCase();
    const tool = getCatalogTool(slug);
    if (!tool) {
      return c.json({ ok: false, error: 'Tool not found' }, 404);
    }
    const origin = (c.env.APP_ORIGIN || new URL(c.req.url).origin).replace(
      /\/+$/,
      ''
    );
    const seo = buildCatalogToolSeo(origin, tool);
    return c.json({
      ok: true,
      tool: { ...tool, path: catalogToolPath(tool.slug) },
      seo: seoResponse(seo),
      jsonLd: buildCatalogToolJsonLd(origin, tool),
    });
  });

  // Increment prompt 1-click copy counter
  catalog.post('/prompts/:slug/copy', async (c) => {
    if (!c.env?.DB) {
      return c.json({ ok: false, error: 'Database unavailable' }, 503);
    }
    const slug = (c.req.param('slug') ?? '').trim().toLowerCase();
    const nextCount = await incrementPromptCopyCount(c.env.DB, slug);
    if (nextCount === null) {
      return c.json({ ok: false, error: 'Prompt not found' }, 404);
    }
    return c.json({ ok: true, copyCount: nextCount });
  });

  return catalog;
}
