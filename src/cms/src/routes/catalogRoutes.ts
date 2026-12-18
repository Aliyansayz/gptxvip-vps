import { Hono } from 'hono';
import type { CmsWorkerEnv, CmsWorkerVariables } from '../env';
import {
  buildCatalogCategoryJsonLd,
  buildCatalogIndexJsonLd,
  buildCatalogPromptJsonLd,
} from '../../../shared/mediaAndCatalogContracts';
import {
  getCatalogPromptByIdOrSlug,
  getPromptCategoryByIdOrSlug,
  incrementPromptCopyCount,
  listCatalogPrompts,
  listPromptCategories,
  seedInitialPromptCatalogMockup,
} from '../services/promptCatalogService';
import { getSeoSuiteSettings } from '../services/seoSuiteService';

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

    c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return c.json({
      ok: true,
      categories,
      prompts,
      seo: {
        title: `AI Photo Editing Prompt Libraries — ${seoSettings.siteName}`,
        description: seoSettings.catalogDefaultDescription,
        canonicalUrl: `${origin}/catalog`,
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
    const titleTemplate =
      seoSettings.catalogTitleTemplate || '{{category}} — AI Prompt Library | GPTX.VIP';
    const computedTitle =
      category.seoTitle || titleTemplate.replace(/\{\{category\}\}/g, category.name);

    c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return c.json({
      ok: true,
      category: { ...category, promptCount: prompts.length },
      prompts,
      seo: {
        title: computedTitle,
        description:
          category.seoDescription ||
          category.description ||
          seoSettings.catalogDefaultDescription,
        canonicalUrl: category.canonicalUrl || `${origin}/catalog/${category.slug}`,
        robots: category.robots || 'index, follow',
      },
      jsonLd: buildCatalogCategoryJsonLd(origin, category, prompts),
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

    c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return c.json({
      ok: true,
      prompt: found.prompt,
      category: found.category,
      related,
      jsonLd: buildCatalogPromptJsonLd(origin, found.category, found.prompt),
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
