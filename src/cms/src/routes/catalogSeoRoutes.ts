import { Hono, type Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { CmsWorkerEnv, CmsWorkerVariables } from '../env';
import {
  buildCatalogCategoryJsonLd,
  buildCatalogIndexJsonLd,
  buildCatalogPromptJsonLd,
  type PromptCatalogItemDto,
  type PromptCategoryDto,
  type PromptPackDto,
} from '../../../shared/mediaAndCatalogContracts';
import {
  CATALOG_NEW_PATH,
  CATALOG_PACKS_ROOT_PATH,
  CATALOG_ROOT_PATH,
  CATALOG_TOOLS_ROOT_PATH,
  CATALOG_TRENDING_PATH,
  buildCatalogCategoryBreadcrumbs,
  buildCatalogCategorySeo,
  buildCatalogDiscoveryBreadcrumbs,
  buildCatalogDiscoveryJsonLd,
  buildCatalogDiscoverySeo,
  buildCatalogFacetHubBreadcrumbs,
  buildCatalogFacetHubJsonLd,
  buildCatalogFacetHubSeo,
  buildCatalogFaqJsonLd,
  buildCatalogIndexSeo,
  buildCatalogModelBreadcrumbs,
  buildCatalogModelHubJsonLd,
  buildCatalogModelHubSeo,
  buildCatalogPackBreadcrumbs,
  buildCatalogPackJsonLd,
  buildCatalogPackSeo,
  buildCatalogPacksBreadcrumbs,
  buildCatalogPacksIndexJsonLd,
  buildCatalogPacksIndexSeo,
  buildCatalogPromptBreadcrumbs,
  buildCatalogPromptSeo,
  buildCatalogToolBreadcrumbs,
  buildCatalogToolJsonLd,
  buildCatalogToolSeo,
  buildCatalogToolsBreadcrumbs,
  buildCatalogToolsIndexSeo,
  catalogCategoryPath,
  catalogFacetHubPath,
  catalogModelHubPath,
  catalogPackPath,
  catalogPromptPath,
  catalogPromptPathForPrompt,
  catalogToolPath,
  combineCatalogJsonLd,
  combineCatalogJsonLdNodes,
  getCatalogModelBySlug,
  listAllCatalogTools,
  listCatalogFacetHubEntries,
  listCatalogModelHubs,
  parseCatalogRoutePath,
  parseCatalogToolPath,
  promptMatchesCatalogModel,
  resolveFacetTypeSegment,
  sortPromptsNewest,
  sortPromptsTrending,
  type CatalogBreadcrumbItem,
  type CatalogFacetType,
  type CatalogModelDefinition,
} from '../../../shared/catalogRouting';
import {
  CATALOG_FACET_TYPE_META,
  PROMPT_TYPE_DEFINITIONS,
  getCatalogFacetHub,
  getCatalogTool,
  promptMatchesFacetHub,
  type CatalogFacetHubDefinition,
  type CatalogToolDefinition,
} from '../../../shared/catalogFacets';
import {
  getCatalogPromptByIdOrSlug,
  getPromptPackByIdOrSlug,
  listCatalogPrompts,
  listPromptCategories,
  listPromptPacks,
  seedInitialPromptCatalogMockup,
} from '../services/promptCatalogService';
import {
  getSeoSuiteSettings,
  record404Hit,
} from '../services/seoSuiteService';
import {
  escapeHtml,
  fetchSpaShell,
  renderSpaDocument,
  type SpaDocumentSeo,
} from '../services/spaHtmlRenderer';

type CmsContext = Context<{
  Bindings: CmsWorkerEnv;
  Variables: CmsWorkerVariables;
}>;

const HTML_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';

function resolveOrigin(c: CmsContext): string {
  const url = new URL(c.req.url);
  return (c.env?.APP_ORIGIN || url.origin).replace(/\/+$/, '');
}

function safeDecodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function truncateText(raw: string, max: number): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

async function passThroughAssetsOr503(c: CmsContext) {
  if (c.env?.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.text('Prompt catalog is temporarily unavailable.', 503);
}

function permanentRedirect(c: CmsContext, targetPathWithQuery: string) {
  c.header('Cache-Control', 'public, max-age=3600');
  return c.redirect(targetPathWithQuery, 301);
}

async function respondHtml(
  c: CmsContext,
  opts: {
    status?: number;
    seo: SpaDocumentSeo;
    bodyHtml: string;
    cacheControl?: string;
  }
) {
  const status = opts.status ?? 200;
  const shell = await fetchSpaShell(c);
  const html = renderSpaDocument(shell, {
    seo: opts.seo,
    bodyHtml: opts.bodyHtml,
  });
  c.header('Content-Type', 'text/html; charset=utf-8');
  c.header(
    'Cache-Control',
    opts.cacheControl ?? (status === 200 ? HTML_CACHE_CONTROL : 'no-store')
  );
  if (status >= 400) {
    c.header('X-Robots-Tag', 'noindex, nofollow');
  }
  return c.body(html, status as ContentfulStatusCode);
}

// ============================================================================
// Crawler-friendly prerendered body markup
// ============================================================================

function renderBreadcrumbNav(items: CatalogBreadcrumbItem[]): string {
  return `<nav aria-label="Breadcrumb"><ol>${items
    .map((item, index) => {
      const isLast = index === items.length - 1;
      const label = escapeHtml(item.name);
      return `<li>${
        isLast
          ? `<span aria-current="page">${label}</span>`
          : `<a href="${escapeHtml(item.path)}">${label}</a>`
      }</li>`;
    })
    .join('')}</ol></nav>`;
}

function renderPromptModelLinks(prompt: PromptCatalogItemDto): string {
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const tag of prompt.modelTags ?? []) {
    const model = getCatalogModelBySlug(tag);
    if (!model) {
      parts.push(`<span>${escapeHtml(tag)}</span>`);
      continue;
    }
    if (seen.has(model.slug)) continue;
    seen.add(model.slug);
    parts.push(
      `<a href="${escapeHtml(catalogModelHubPath(model.slug))}">${escapeHtml(
        model.name
      )}</a>`
    );
  }
  return parts.join(', ');
}

function renderPromptList(prompts: PromptCatalogItemDto[]): string {
  if (prompts.length === 0) {
    return '<p>No prompts published yet. Check back soon for new AI photo editing prompts.</p>';
  }
  return `<ul class="catalog-prompt-list">${prompts
    .map((prompt) => {
      const href = catalogPromptPathForPrompt(prompt);
      const image = prompt.previewImageUrl
        ? `<img src="${escapeHtml(prompt.previewImageUrl)}" alt="${escapeHtml(
            prompt.previewImageAlt || prompt.title
          )}" loading="lazy" decoding="async" />`
        : '';
      const categoryLink =
        prompt.categorySlug && prompt.categoryName
          ? `<a href="${escapeHtml(
              catalogCategoryPath(prompt.categorySlug)
            )}">${escapeHtml(prompt.categoryName)}</a>`
          : '';
      const modelLinks = renderPromptModelLinks(prompt);
      const excerpt = prompt.summary || truncateText(prompt.promptText, 220);
      return `<li><article>${image}<h3><a href="${escapeHtml(
        href
      )}">${escapeHtml(prompt.title)}</a></h3><p>${escapeHtml(
        excerpt
      )}</p>${categoryLink ? `<p>Library: ${categoryLink}</p>` : ''}${
        modelLinks ? `<p>Works with: ${modelLinks}</p>` : ''
      }<p>Aspect ratio: ${escapeHtml(prompt.aspectRatio)} · ${escapeHtml(
        String(prompt.copyCount)
      )} copies</p></article></li>`;
    })
    .join('')}</ul>`;
}

function renderModelHubLinks(
  allPrompts: PromptCatalogItemDto[],
  activeSlug?: string
): string {
  const hubs = listCatalogModelHubs(allPrompts);
  if (hubs.length === 0) return '';
  return `<ul class="catalog-model-hubs">${hubs
    .map(({ model, count }) => {
      const isActive = activeSlug && model.slug === activeSlug;
      const label = `${escapeHtml(model.name)} prompts (${count})`;
      return `<li>${
        isActive
          ? `<span aria-current="page">${label}</span>`
          : `<a href="${escapeHtml(catalogModelHubPath(model.slug))}">${label}</a>`
      }</li>`;
    })
    .join('')}</ul>`;
}

function renderCategoryLinks(categories: PromptCategoryDto[]): string {
  if (categories.length === 0) return '';
  return `<ul class="catalog-library-links">${categories
    .map((category) => {
      const count = category.promptCount ?? 0;
      return `<li><a href="${escapeHtml(
        catalogCategoryPath(category.slug)
      )}"><strong>${escapeHtml(category.name)}</strong></a> <span>(${count} ${
        count === 1 ? 'prompt' : 'prompts'
      })</span>${category.description ? `<p>${escapeHtml(category.description)}</p>` : ''}</li>`;
    })
    .join('')}</ul>`;
}

function promptTypeLabel(value: string): string {
  return (
    PROMPT_TYPE_DEFINITIONS.find((definition) => definition.value === value)
      ?.label ?? value
  );
}

function renderFaqList(
  faqs: Array<{ question: string; answer: string }>
): string {
  if (faqs.length === 0) return '';
  return `<section aria-labelledby="faq-heading"><h2 id="faq-heading">Frequently asked questions</h2><dl>${faqs
    .map(
      (faq) =>
        `<dt>${escapeHtml(faq.question)}</dt><dd>${escapeHtml(faq.answer)}</dd>`
    )
    .join('')}</dl></section>`;
}

function renderHowToUse(steps: string[]): string {
  if (steps.length === 0) return '';
  return `<section aria-labelledby="howto-heading"><h2 id="howto-heading">How to use this prompt</h2><ol>${steps
    .map((step) => `<li>${escapeHtml(step)}</li>`)
    .join('')}</ol></section>`;
}

function renderFacetLinks(
  prompts: PromptCatalogItemDto[],
  active?: { type: CatalogFacetType; slug: string }
): string {
  const entries = listCatalogFacetHubEntries(prompts);
  const types: CatalogFacetType[] = ['use-case', 'style', 'subject', 'occasion'];
  return types
    .map((type) => {
      const meta = CATALOG_FACET_TYPE_META[type];
      const hubs = entries.filter(
        (entry) => entry.hub.type === type && entry.prompts.length > 0
      );
      if (hubs.length === 0) return '';
      return `<section aria-labelledby="facet-${type}-heading"><h2 id="facet-${type}-heading">${escapeHtml(
        meta.heading
      )}</h2><ul>${hubs
        .map(({ hub, prompts: matched }) => {
          const isActive =
            active && active.type === hub.type && active.slug === hub.slug;
          const label = `${escapeHtml(hub.name)} (${matched.length})`;
          return `<li>${
            isActive
              ? `<span aria-current="page">${label}</span>`
              : `<a href="${escapeHtml(
                  catalogFacetHubPath(hub.type, hub.slug)
                )}">${label}</a>`
          }</li>`;
        })
        .join('')}</ul></section>`;
    })
    .join('');
}

function renderPackLinks(packs: PromptPackDto[], activeSlug?: string): string {
  if (packs.length === 0) return '';
  return `<ul class="catalog-pack-links">${packs
    .map((pack) => {
      const count = pack.promptCount ?? pack.promptSlugs.length;
      const label = `${escapeHtml(pack.title)} (${count} ${
        count === 1 ? 'prompt' : 'prompts'
      })`;
      return `<li>${
        activeSlug === pack.slug
          ? `<span aria-current="page">${label}</span>`
          : `<a href="${escapeHtml(catalogPackPath(pack.slug))}">${label}</a>`
      }</li>`;
    })
    .join('')}</ul>`;
}

function renderToolLinks(activeSlug?: string): string {
  const tools = listAllCatalogTools();
  if (tools.length === 0) return '';
  return `<ul class="catalog-tool-links">${tools
    .map((tool) => {
      const label = escapeHtml(tool.name);
      return `<li>${
        activeSlug === tool.slug
          ? `<span aria-current="page">${label}</span>`
          : `<a href="${escapeHtml(catalogToolPath(tool.slug))}">${label}</a>`
      }</li>`;
    })
    .join('')}</ul>`;
}

function renderCatalogIndexBody(params: {
  categories: PromptCategoryDto[];
  prompts: PromptCatalogItemDto[];
  packs: PromptPackDto[];
}): string {
  const { categories, prompts, packs } = params;
  const latest = prompts.slice(0, 24);
  return `<main>
  <header>
    <h1>AI Photo Editing Prompts for ChatGPT, Gemini &amp; Nano Banana</h1>
    <p>Copy tested, studio-grade AI photo editing prompts in one click. Every prompt includes a reference-photo preservation clause, aspect ratio guidance, and the AI models it works best with.</p>
    <nav aria-label="Catalog shortcuts"><a href="${CATALOG_NEW_PATH}">New prompts</a> · <a href="${CATALOG_TRENDING_PATH}">Trending prompts</a></nav>
  </header>
  <section aria-labelledby="catalog-models-heading">
    <h2 id="catalog-models-heading">Browse prompts by AI model</h2>
    ${renderModelHubLinks(prompts)}
  </section>
  <section aria-labelledby="catalog-libraries-heading">
    <h2 id="catalog-libraries-heading">Prompt libraries (${categories.length})</h2>
    ${renderCategoryLinks(categories)}
  </section>
  <section aria-labelledby="catalog-facets-heading">
    <h2 id="catalog-facets-heading">Browse prompt hubs</h2>
    ${renderFacetLinks(prompts)}
  </section>
  <section aria-labelledby="catalog-packs-heading">
    <h2 id="catalog-packs-heading">Curated prompt packs</h2>
    ${renderPackLinks(packs)}
  </section>
  <section aria-labelledby="catalog-tools-heading">
    <h2 id="catalog-tools-heading">Free prompt tools</h2>
    ${renderToolLinks()}
  </section>
  <section aria-labelledby="catalog-latest-heading">
    <h2 id="catalog-latest-heading">Latest AI photo editing prompts (${prompts.length})</h2>
    ${renderPromptList(latest)}
  </section>
</main>`;
}

function renderFacetHubBody(params: {
  hub: CatalogFacetHubDefinition;
  prompts: PromptCatalogItemDto[];
  allPrompts: PromptCatalogItemDto[];
}): string {
  const { hub, prompts, allPrompts } = params;
  const meta = CATALOG_FACET_TYPE_META[hub.type];
  return `<main>
  ${renderBreadcrumbNav(buildCatalogFacetHubBreadcrumbs(hub))}
  <header>
    <p>${escapeHtml(meta.label)} hub</p>
    <h1>${escapeHtml(
      `${hub.name} AI Photo Editing Prompts (${prompts.length})`
    )}</h1>
    <p>${escapeHtml(hub.summary)}</p>
  </header>
  <section aria-labelledby="facet-intro-heading">
    <h2 id="facet-intro-heading">About ${escapeHtml(hub.name)} prompts</h2>
    <p>${escapeHtml(hub.intro)}</p>
  </section>
  ${renderHowToUse(hub.howToUse)}
  <section aria-labelledby="facet-prompts-heading">
    <h2 id="facet-prompts-heading">${escapeHtml(hub.name)} prompts</h2>
    ${renderPromptList(prompts)}
  </section>
  ${renderFaqList(hub.faqs)}
  <section aria-labelledby="facet-related-heading">
    <h2 id="facet-related-heading">Related prompt hubs</h2>
    ${renderFacetLinks(allPrompts, { type: hub.type, slug: hub.slug })}
  </section>
</main>`;
}

function renderPacksIndexBody(packs: PromptPackDto[]): string {
  return `<main>
  ${renderBreadcrumbNav(buildCatalogPacksBreadcrumbs())}
  <header>
    <h1>AI Photo Prompt Packs (${packs.length})</h1>
    <p>Curated prompt bundles for a complete workflow: one pack covers every angle of a product launch, headshot suite or seasonal campaign.</p>
    <p><a href="${CATALOG_ROOT_PATH}">All prompt libraries</a></p>
  </header>
  <section aria-labelledby="packs-list-heading">
    <h2 id="packs-list-heading">Browse prompt packs</h2>
    ${renderPackLinks(packs)}
  </section>
</main>`;
}

function renderPackBody(params: {
  pack: PromptPackDto;
  prompts: PromptCatalogItemDto[];
  allPacks: PromptPackDto[];
}): string {
  const { pack, prompts, allPacks } = params;
  return `<main>
  ${renderBreadcrumbNav(buildCatalogPackBreadcrumbs(pack))}
  <header>
    <h1>${escapeHtml(pack.title)}</h1>
    <p>${escapeHtml(pack.summary)}</p>
    ${pack.description ? `<p>${escapeHtml(pack.description)}</p>` : ''}
    <p><a href="${CATALOG_PACKS_ROOT_PATH}">All prompt packs</a> · <a href="${CATALOG_ROOT_PATH}">Prompt catalog</a></p>
  </header>
  <section aria-labelledby="pack-prompts-heading">
    <h2 id="pack-prompts-heading">Prompts in this pack (${prompts.length})</h2>
    ${renderPromptList(prompts)}
  </section>
  <section aria-labelledby="pack-more-heading">
    <h2 id="pack-more-heading">More prompt packs</h2>
    ${renderPackLinks(allPacks, pack.slug)}
  </section>
</main>`;
}

function renderToolsIndexBody(tools: readonly CatalogToolDefinition[]): string {
  return `<main>
  ${renderBreadcrumbNav(buildCatalogToolsBreadcrumbs())}
  <header>
    <h1>Free AI Photo Prompt Tools</h1>
    <p>Build better prompts before you generate: headshot and product generators plus a prompt improver that works with ChatGPT, Gemini, Nano Banana and Midjourney.</p>
  </header>
  <section aria-labelledby="tools-list-heading">
    <h2 id="tools-list-heading">Prompt tools (${tools.length})</h2>
    <ul>${tools
      .map(
        (tool) =>
          `<li><h3><a href="${escapeHtml(catalogToolPath(tool.slug))}">${escapeHtml(
            tool.name
          )}</a></h3><p>${escapeHtml(tool.summary)}</p></li>`
      )
      .join('')}</ul>
  </section>
</main>`;
}

function renderToolBody(tool: CatalogToolDefinition): string {
  return `<main>
  ${renderBreadcrumbNav(buildCatalogToolBreadcrumbs(tool))}
  <header>
    <h1>${escapeHtml(tool.h1)}</h1>
    <p>${escapeHtml(tool.summary)}</p>
  </header>
  <section aria-labelledby="tool-intro-heading">
    <h2 id="tool-intro-heading">About this tool</h2>
    <p>${escapeHtml(tool.intro)}</p>
  </section>
  ${renderHowToUse(tool.howToUse)}
  ${renderFaqList(tool.faqs)}
  <section aria-labelledby="tool-related-heading">
    <h2 id="tool-related-heading">More free prompt tools</h2>
    ${renderToolLinks(tool.slug)}
  </section>
  <nav aria-label="Related catalog links">
    <p><a href="${CATALOG_ROOT_PATH}">Browse the prompt catalog</a> · <a href="${CATALOG_PACKS_ROOT_PATH}">Prompt packs</a></p>
  </nav>
</main>`;
}

function renderCategoryBody(params: {
  category: PromptCategoryDto;
  prompts: PromptCatalogItemDto[];
  allPrompts: PromptCatalogItemDto[];
}): string {
  const { category, prompts, allPrompts } = params;
  return `<main>
  ${renderBreadcrumbNav(buildCatalogCategoryBreadcrumbs(category))}
  <header>
    <h1>${escapeHtml(category.name)} AI Photo Editing Prompts</h1>
    <p>${escapeHtml(category.description)}</p>
    <p><a href="${CATALOG_ROOT_PATH}">All prompt libraries</a> · <a href="${CATALOG_NEW_PATH}">New prompts</a> · <a href="${CATALOG_TRENDING_PATH}">Trending prompts</a></p>
  </header>
  <section aria-labelledby="library-prompts-heading">
    <h2 id="library-prompts-heading">${escapeHtml(category.name)} prompts (${prompts.length})</h2>
    ${renderPromptList(prompts)}
  </section>
  <section aria-labelledby="library-models-heading">
    <h2 id="library-models-heading">Browse more prompts by AI model</h2>
    ${renderModelHubLinks(allPrompts)}
  </section>
</main>`;
}

function renderPromptBody(params: {
  category: PromptCategoryDto;
  prompt: PromptCatalogItemDto;
  related: PromptCatalogItemDto[];
}): string {
  const { category, prompt, related } = params;
  const crumbs = buildCatalogPromptBreadcrumbs(category, prompt);
  const preview = prompt.previewImageUrl
    ? `<img src="${escapeHtml(prompt.previewImageUrl)}" alt="${escapeHtml(
        prompt.previewImageAlt || prompt.title
      )}" loading="eager" decoding="async" />`
    : '';
  const before = prompt.beforeImageUrl
    ? `<img src="${escapeHtml(
        prompt.beforeImageUrl
      )}" alt="Before edit: ${escapeHtml(prompt.title)}" loading="lazy" decoding="async" />`
    : '';
  const modelLinks = renderPromptModelLinks(prompt);
  const updatedDate = prompt.updatedAt ? prompt.updatedAt.slice(0, 10) : '';
  const modelVariants =
    prompt.modelVariants.length > 0
      ? `<section aria-labelledby="prompt-variants-heading"><h2 id="prompt-variants-heading">Model-specific variants</h2><ul>${prompt.modelVariants
          .map(
            (variant) =>
              `<li><h3>${escapeHtml(
                variant.modelName || variant.modelSlug
              )}</h3><pre>${escapeHtml(variant.promptText)}</pre>${
                variant.negativePrompt
                  ? `<p><strong>Negative prompt:</strong> ${escapeHtml(
                      variant.negativePrompt
                    )}</p>`
                  : ''
              }</li>`
          )
          .join('')}</ul></section>`
      : '';
  return `<main>
  ${renderBreadcrumbNav(crumbs)}
  <article>
    <header>
      <p><a href="${escapeHtml(catalogCategoryPath(category.slug))}">${escapeHtml(
        category.name
      )}</a></p>
      <h1>${escapeHtml(prompt.title)}</h1>
      <p>${escapeHtml(prompt.summary)}</p>
      ${preview}${before}
      <dl>
        <dt>Works with</dt><dd>${modelLinks || 'AI image editors'}</dd>
        <dt>Prompt type</dt><dd>${escapeHtml(
          promptTypeLabel(prompt.promptType)
        )}</dd>
        <dt>Difficulty</dt><dd>${escapeHtml(prompt.difficulty)}</dd>
        <dt>Reference photo</dt><dd>${
          prompt.requiresUpload ? 'Required' : 'Optional — text-only prompt'
        }</dd>${
          prompt.inputRequirements
            ? `<dt>Input requirements</dt><dd>${escapeHtml(
                prompt.inputRequirements
              )}</dd>`
            : ''
        }${
          prompt.testedModelVersion
            ? `<dt>Tested with</dt><dd>${escapeHtml(
                prompt.testedModelVersion
              )}</dd>`
            : ''
        }${
          prompt.authorName
            ? `<dt>Author</dt><dd>${escapeHtml(prompt.authorName)}</dd>`
            : ''
        }
        <dt>Aspect ratio</dt><dd>${escapeHtml(prompt.aspectRatio)}</dd>
        <dt>Copies</dt><dd>${escapeHtml(String(prompt.copyCount))}</dd>${
          updatedDate
            ? `<dt>Updated</dt><dd><time datetime="${escapeHtml(
                prompt.updatedAt
              )}">${escapeHtml(updatedDate)}</time></dd>`
            : ''
        }
      </dl>
    </header>
    <section aria-labelledby="prompt-text-heading">
      <h2 id="prompt-text-heading">Prompt</h2>
      <pre>${escapeHtml(prompt.promptText)}</pre>
    </section>
    ${
      prompt.negativePrompt
        ? `<section aria-labelledby="prompt-negative-heading"><h2 id="prompt-negative-heading">Negative prompt</h2><p>${escapeHtml(
            prompt.negativePrompt
          )}</p></section>`
        : ''
    }
    ${
      prompt.usageNotes
        ? `<section aria-labelledby="prompt-usage-heading"><h2 id="prompt-usage-heading">How to use this prompt</h2><p>${escapeHtml(
            prompt.usageNotes
          )}</p></section>`
        : ''
    }
    ${modelVariants}
    ${renderFaqList(prompt.faq)}
    <section aria-labelledby="prompt-related-heading">
      <h2 id="prompt-related-heading">More ${escapeHtml(
        category.name
      )} prompts</h2>
      ${renderPromptList(related)}
    </section>
    <nav aria-label="Related catalog links">
      <p><a href="${escapeHtml(
        catalogCategoryPath(category.slug)
      )}">All ${escapeHtml(category.name)} prompts</a> · <a href="${CATALOG_ROOT_PATH}">Prompt catalog</a> · <a href="${CATALOG_NEW_PATH}">New prompts</a></p>
    </nav>
  </article>
</main>`;
}

function renderModelHubBody(params: {
  model: CatalogModelDefinition;
  prompts: PromptCatalogItemDto[];
  allPrompts: PromptCatalogItemDto[];
  categories: PromptCategoryDto[];
}): string {
  const { model, prompts, allPrompts, categories } = params;
  return `<main>
  ${renderBreadcrumbNav(buildCatalogModelBreadcrumbs(model))}
  <header>
    <h1>${escapeHtml(`${model.name} Photo Editing Prompts (${prompts.length})`)}</h1>
    <p>${escapeHtml(model.intro)}</p>
    <p><a href="${CATALOG_ROOT_PATH}">All prompt libraries</a> · <a href="${CATALOG_NEW_PATH}">New prompts</a> · <a href="${CATALOG_TRENDING_PATH}">Trending prompts</a></p>
  </header>
  <section aria-labelledby="model-prompts-heading">
    <h2 id="model-prompts-heading">Best ${escapeHtml(model.name)} prompts</h2>
    ${renderPromptList(prompts)}
  </section>
  <section aria-labelledby="other-models-heading">
    <h2 id="other-models-heading">Explore prompts for other AI models</h2>
    ${renderModelHubLinks(allPrompts, model.slug)}
  </section>
  <section aria-labelledby="model-libraries-heading">
    <h2 id="model-libraries-heading">Browse prompt libraries</h2>
    ${renderCategoryLinks(categories)}
  </section>
</main>`;
}

function renderDiscoveryBody(params: {
  kind: 'new' | 'trending';
  prompts: PromptCatalogItemDto[];
  allPrompts: PromptCatalogItemDto[];
  categories: PromptCategoryDto[];
}): string {
  const { kind, prompts, allPrompts, categories } = params;
  const heading =
    kind === 'new'
      ? 'New AI Photo Editing Prompts'
      : 'Trending AI Photo Editing Prompts';
  const intro =
    kind === 'new'
      ? 'The newest tested AI photo editing prompts for ChatGPT, Gemini, and Nano Banana — fresh product photography, headshot, poster, and cinematic ideas added weekly.'
      : 'The most copied AI photo editing prompts on GPTX.VIP — proven product, portrait, poster, and creative looks for ChatGPT, Gemini, and Nano Banana.';
  return `<main>
  ${renderBreadcrumbNav(buildCatalogDiscoveryBreadcrumbs(kind))}
  <header>
    <h1>${heading} (${prompts.length})</h1>
    <p>${intro}</p>
    <p><a href="${CATALOG_ROOT_PATH}">All prompt libraries</a> · <a href="${
      kind === 'new' ? CATALOG_TRENDING_PATH : CATALOG_NEW_PATH
    }">${kind === 'new' ? 'Trending prompts' : 'New prompts'}</a></p>
  </header>
  <section aria-labelledby="discovery-prompts-heading">
    <h2 id="discovery-prompts-heading">${heading}</h2>
    ${renderPromptList(prompts)}
  </section>
  <section aria-labelledby="discovery-models-heading">
    <h2 id="discovery-models-heading">Browse prompts by AI model</h2>
    ${renderModelHubLinks(allPrompts)}
  </section>
  <section aria-labelledby="discovery-libraries-heading">
    <h2 id="discovery-libraries-heading">Browse prompt libraries</h2>
    ${renderCategoryLinks(categories)}
  </section>
</main>`;
}

function renderNotFoundBody(categories: PromptCategoryDto[]): string {
  return `<main>
  <h1>Page not found</h1>
  <p>The prompt library or URL you requested does not exist or has moved. Browse the GPTX.VIP prompt catalog for tested AI photo editing prompts.</p>
  <p><a href="${CATALOG_ROOT_PATH}">Browse all AI photo editing prompts</a></p>
  <section aria-labelledby="notfound-libraries-heading">
    <h2 id="notfound-libraries-heading">Popular prompt libraries</h2>
    ${renderCategoryLinks(categories)}
  </section>
</main>`;
}

// ============================================================================
// 404 response helper
// ============================================================================

async function respondCatalogNotFound(
  c: CmsContext,
  params: {
    origin: string;
    categories: PromptCategoryDto[];
    siteName?: string;
    recordHit?: boolean;
  }
) {
  if (params.recordHit && c.env?.DB) {
    try {
      const settings = await getSeoSuiteSettings(c.env.DB);
      if (settings.monitor404Enabled) {
        await record404Hit(
          c.env.DB,
          new URL(c.req.url).pathname,
          c.req.header('referer') ?? '',
          c.req.header('user-agent') ?? ''
        );
      }
    } catch {
      // never block the 404 response on monitoring
    }
  }

  const siteName = params.siteName || 'GPTX.VIP';
  return respondHtml(c, {
    status: 404,
    seo: {
      title: `Page Not Found — ${siteName}`,
      description:
        'The page you requested could not be found. Browse tested AI photo editing prompts for ChatGPT, Gemini, and Nano Banana on GPTX.VIP.',
      canonicalUrl: null,
      robots: 'noindex, nofollow',
      siteName,
      jsonLd: null,
    },
    bodyHtml: renderNotFoundBody(params.categories),
  });
}

// ============================================================================
// Main catalog page handler (edge SSR shell + metadata + redirects)
// ============================================================================

async function handleCatalogPage(c: CmsContext) {
  const url = new URL(c.req.url);
  const origin = resolveOrigin(c);
  if (!c.env?.DB) return passThroughAssetsOr503(c);

  const rawSegments = url.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  const firstSegment = (rawSegments[1] || '').toLowerCase();

  // Plural alias: /catalog/models/:slug → /catalog/model/:slug
  if (firstSegment === 'models') {
    if (rawSegments.length === 2) {
      return permanentRedirect(c, `${CATALOG_ROOT_PATH}${url.search}`);
    }
    if (rawSegments.length === 3) {
      const legacyModel = getCatalogModelBySlug(
        safeDecodeSegment(rawSegments[2])
      );
      if (legacyModel) {
        return permanentRedirect(
          c,
          `${catalogModelHubPath(legacyModel.slug)}${url.search}`
        );
      }
    }
  }

  // Plural facet aliases: /catalog/use-cases/:slug → /catalog/use-case/:slug
  const facetAliasType = resolveFacetTypeSegment(firstSegment);
  if (
    facetAliasType &&
    rawSegments.length === 3 &&
    firstSegment !== CATALOG_FACET_TYPE_META[facetAliasType].canonicalSegment
  ) {
    return permanentRedirect(
      c,
      `${catalogFacetHubPath(
        facetAliasType,
        safeDecodeSegment(rawSegments[2])
      )}${url.search}`
    );
  }

  // Singular pack alias: /catalog/pack/:slug → /catalog/packs/:slug
  if (firstSegment === 'pack' && rawSegments.length === 3) {
    return permanentRedirect(
      c,
      `${catalogPackPath(safeDecodeSegment(rawSegments[2]))}${url.search}`
    );
  }

  await seedInitialPromptCatalogMockup(c.env.DB, 'system_auto', {
    onlyIfEmpty: true,
  });

  const [categories, prompts, seoSettings] = await Promise.all([
    listPromptCategories(c.env.DB, { publicOnly: true }),
    listCatalogPrompts(c.env.DB, { publicOnly: true }),
    getSeoSuiteSettings(c.env.DB),
  ]);
  const siteName = seoSettings.siteName || 'GPTX.VIP';
  const route = parseCatalogRoutePath(url.pathname);

  // ---- Catalog index -------------------------------------------------------
  if (route.kind === 'index') {
    if (url.pathname !== CATALOG_ROOT_PATH) {
      return permanentRedirect(c, `${CATALOG_ROOT_PATH}${url.search}`);
    }
    const seo = buildCatalogIndexSeo(origin, {
      siteName,
      defaultDescription: seoSettings.catalogDefaultDescription,
    });
    const packs = await listPromptPacks(c.env.DB, { publicOnly: true });
    const jsonLd = combineCatalogJsonLd(
      buildCatalogIndexJsonLd(origin, categories),
      [
        { name: 'Home', path: '/' },
        { name: 'Prompt Catalog', path: CATALOG_ROOT_PATH },
      ],
      origin
    );
    return respondHtml(c, {
      seo: { ...seo, siteName, jsonLd },
      bodyHtml: renderCatalogIndexBody({ categories, prompts, packs }),
    });
  }

  // ---- Category / library page (also handles /catalog/:promptSlug alias) ---
  if (route.kind === 'category' && route.categorySlug) {
    const category = categories.find((cat) => cat.slug === route.categorySlug);
    if (!category) {
      // Short prompt alias: /catalog/:promptSlug → canonical category/prompt URL
      const promptMatch = prompts.find((p) => p.slug === route.categorySlug);
      if (promptMatch) {
        const canonical = catalogPromptPathForPrompt(promptMatch);
        if (url.pathname !== canonical) {
          return permanentRedirect(c, `${canonical}${url.search}`);
        }
      }
      return respondCatalogNotFound(c, {
        origin,
        categories,
        siteName,
        recordHit: true,
      });
    }

    const canonicalPath = catalogCategoryPath(category.slug);
    if (url.pathname !== canonicalPath) {
      return permanentRedirect(c, `${canonicalPath}${url.search}`);
    }

    const categoryPrompts = prompts.filter(
      (prompt) => prompt.categoryId === category.id
    );
    const seo = buildCatalogCategorySeo(origin, category, {
      titleTemplate: seoSettings.catalogTitleTemplate,
      defaultDescription: seoSettings.catalogDefaultDescription,
      siteName,
    });
    const jsonLd = combineCatalogJsonLd(
      buildCatalogCategoryJsonLd(origin, category, categoryPrompts),
      buildCatalogCategoryBreadcrumbs(category),
      origin
    );
    return respondHtml(c, {
      seo: { ...seo, siteName, jsonLd },
      bodyHtml: renderCategoryBody({
        category,
        prompts: categoryPrompts,
        allPrompts: prompts,
      }),
    });
  }

  // ---- Prompt detail page --------------------------------------------------
  if (route.kind === 'prompt' && route.promptSlug) {
    const prompt = prompts.find((p) => p.slug === route.promptSlug);
    if (!prompt) {
      return respondCatalogNotFound(c, {
        origin,
        categories,
        siteName,
        recordHit: true,
      });
    }
    const promptCategory =
      categories.find((cat) => cat.id === prompt.categoryId) ||
      categories.find((cat) => cat.slug === prompt.categorySlug);
    if (!promptCategory) {
      return respondCatalogNotFound(c, {
        origin,
        categories,
        siteName,
        recordHit: true,
      });
    }

    const canonicalPath = catalogPromptPath(
      promptCategory.slug,
      prompt.slug
    );
    if (url.pathname !== canonicalPath) {
      return permanentRedirect(c, `${canonicalPath}${url.search}`);
    }

    const related = prompts
      .filter(
        (item) =>
          item.categoryId === prompt.categoryId && item.id !== prompt.id
      )
      .slice(0, 4);
    const seo = buildCatalogPromptSeo(origin, promptCategory, prompt, siteName);
    const jsonLd = combineCatalogJsonLdNodes(
      [
        buildCatalogPromptJsonLd(origin, promptCategory, prompt),
        prompt.faq.length > 0 ? buildCatalogFaqJsonLd(prompt.faq) : null,
      ],
      buildCatalogPromptBreadcrumbs(promptCategory, prompt),
      origin
    );
    return respondHtml(c, {
      seo: { ...seo, siteName, jsonLd },
      bodyHtml: renderPromptBody({
        category: promptCategory,
        prompt,
        related,
      }),
    });
  }

  // ---- Model hub page ------------------------------------------------------
  if (route.kind === 'model' && route.modelSlug) {
    const model = getCatalogModelBySlug(route.modelSlug);
    if (!model) {
      return respondCatalogNotFound(c, {
        origin,
        categories,
        siteName,
        recordHit: true,
      });
    }
    const canonicalPath = catalogModelHubPath(model.slug);
    if (url.pathname !== canonicalPath) {
      return permanentRedirect(c, `${canonicalPath}${url.search}`);
    }
    const modelPrompts = sortPromptsNewest(
      prompts.filter((p) => promptMatchesCatalogModel(p, model.slug))
    );
    const seo = buildCatalogModelHubSeo(origin, model, modelPrompts);
    const jsonLd = combineCatalogJsonLd(
      buildCatalogModelHubJsonLd(origin, model, modelPrompts),
      buildCatalogModelBreadcrumbs(model),
      origin
    );
    return respondHtml(c, {
      seo: { ...seo, siteName, jsonLd },
      bodyHtml: renderModelHubBody({
        model,
        prompts: modelPrompts,
        allPrompts: prompts,
        categories,
      }),
    });
  }

  // ---- New / Trending discovery pages --------------------------------------
  if (route.kind === 'new' || route.kind === 'trending') {
    const kind = route.kind;
    const canonicalPath = kind === 'new' ? CATALOG_NEW_PATH : CATALOG_TRENDING_PATH;
    if (url.pathname !== canonicalPath) {
      return permanentRedirect(c, `${canonicalPath}${url.search}`);
    }
    const sortedPrompts =
      kind === 'new' ? sortPromptsNewest(prompts) : sortPromptsTrending(prompts);
    const seo = buildCatalogDiscoverySeo(origin, kind, sortedPrompts.length);
    const jsonLd = combineCatalogJsonLd(
      buildCatalogDiscoveryJsonLd(origin, kind, sortedPrompts),
      buildCatalogDiscoveryBreadcrumbs(kind),
      origin
    );
    return respondHtml(c, {
      seo: { ...seo, siteName, jsonLd },
      bodyHtml: renderDiscoveryBody({
        kind,
        prompts: sortedPrompts,
        allPrompts: prompts,
        categories,
      }),
    });
  }

  // ---- Facet hub page ------------------------------------------------------
  if (route.kind === 'facet' && route.facetType && route.facetSlug) {
    const hub = getCatalogFacetHub(route.facetType, route.facetSlug);
    if (!hub) {
      return respondCatalogNotFound(c, {
        origin,
        categories,
        siteName,
        recordHit: true,
      });
    }
    const canonicalPath = catalogFacetHubPath(hub.type, hub.slug);
    if (url.pathname !== canonicalPath) {
      return permanentRedirect(c, `${canonicalPath}${url.search}`);
    }
    const facetPrompts = prompts.filter((prompt) =>
      promptMatchesFacetHub(prompt, hub)
    );
    const seo = buildCatalogFacetHubSeo(origin, hub, facetPrompts);
    const jsonLd = combineCatalogJsonLdNodes(
      [
        buildCatalogFacetHubJsonLd(origin, hub, facetPrompts),
        hub.faqs.length > 0 ? buildCatalogFaqJsonLd(hub.faqs) : null,
      ],
      buildCatalogFacetHubBreadcrumbs(hub),
      origin
    );
    return respondHtml(c, {
      seo: { ...seo, siteName, jsonLd },
      bodyHtml: renderFacetHubBody({
        hub,
        prompts: facetPrompts,
        allPrompts: prompts,
      }),
    });
  }

  // ---- Prompt packs index --------------------------------------------------
  if (route.kind === 'packs') {
    if (url.pathname !== CATALOG_PACKS_ROOT_PATH) {
      return permanentRedirect(c, `${CATALOG_PACKS_ROOT_PATH}${url.search}`);
    }
    const packs = await listPromptPacks(c.env.DB, { publicOnly: true });
    const seo = buildCatalogPacksIndexSeo(origin, packs.length);
    const jsonLd = combineCatalogJsonLdNodes(
      [buildCatalogPacksIndexJsonLd(origin, packs)],
      buildCatalogPacksBreadcrumbs(),
      origin
    );
    return respondHtml(c, {
      seo: { ...seo, siteName, jsonLd },
      bodyHtml: renderPacksIndexBody(packs),
    });
  }

  // ---- Prompt pack detail --------------------------------------------------
  if (route.kind === 'pack' && route.packSlug) {
    const found = await getPromptPackByIdOrSlug(c.env.DB, route.packSlug, {
      publicOnly: true,
    });
    if (!found) {
      return respondCatalogNotFound(c, {
        origin,
        categories,
        siteName,
        recordHit: true,
      });
    }
    const canonicalPath = catalogPackPath(found.pack.slug);
    if (url.pathname !== canonicalPath) {
      return permanentRedirect(c, `${canonicalPath}${url.search}`);
    }
    const allPacks = await listPromptPacks(c.env.DB, { publicOnly: true });
    const seo = buildCatalogPackSeo(origin, found.pack, found.prompts);
    const jsonLd = combineCatalogJsonLdNodes(
      [buildCatalogPackJsonLd(origin, found.pack, found.prompts)],
      buildCatalogPackBreadcrumbs(found.pack),
      origin
    );
    return respondHtml(c, {
      seo: { ...seo, siteName, jsonLd },
      bodyHtml: renderPackBody({
        pack: found.pack,
        prompts: found.prompts,
        allPacks,
      }),
    });
  }

  return respondCatalogNotFound(c, {
    origin,
    categories,
    siteName,
    recordHit: true,
  });
}

async function handleLegacyPromptPath(c: CmsContext) {
  const url = new URL(c.req.url);
  const origin = resolveOrigin(c);
  if (!c.env?.DB) return passThroughAssetsOr503(c);

  const segments = url.pathname.split('/').filter(Boolean);
  const rawSlug = segments.length === 2 ? segments[1] : '';
  const slug = safeDecodeSegment(rawSlug).trim().toLowerCase();
  if (!slug) {
    const categories = await listPromptCategories(c.env.DB, {
      publicOnly: true,
    });
    return respondCatalogNotFound(c, {
      origin,
      categories,
      recordHit: true,
    });
  }

  const found = await getCatalogPromptByIdOrSlug(c.env.DB, slug, {
    publicOnly: true,
  });
  if (found) {
    const canonicalPath = catalogPromptPath(
      found.category.slug,
      found.prompt.slug
    );
    return permanentRedirect(c, `${canonicalPath}${url.search}`);
  }

  const categories = await listPromptCategories(c.env.DB, {
    publicOnly: true,
  });
  return respondCatalogNotFound(c, {
    origin,
    categories,
    recordHit: true,
  });
}

async function handleRootModelRedirect(c: CmsContext) {
  const url = new URL(c.req.url);
  const segments = url.pathname.split('/').filter(Boolean);
  const slug = safeDecodeSegment(segments[1] || '').trim().toLowerCase();
  const model = getCatalogModelBySlug(slug);
  if (model) {
    return permanentRedirect(c, `${catalogModelHubPath(model.slug)}${url.search}`);
  }
  const origin = resolveOrigin(c);
  const categories = c.env?.DB
    ? await listPromptCategories(c.env.DB, { publicOnly: true })
    : [];
  return respondCatalogNotFound(c, {
    origin,
    categories,
    recordHit: true,
  });
}

async function handleToolsPage(c: CmsContext) {
  const url = new URL(c.req.url);
  const origin = resolveOrigin(c);
  const route = parseCatalogToolPath(url.pathname);

  if (route?.kind === 'tools') {
    if (url.pathname !== CATALOG_TOOLS_ROOT_PATH) {
      return permanentRedirect(c, `${CATALOG_TOOLS_ROOT_PATH}${url.search}`);
    }
    const tools = listAllCatalogTools();
    const seo = buildCatalogToolsIndexSeo(origin);
    const jsonLd = combineCatalogJsonLdNodes(
      [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Free AI Photo Prompt Tools',
          description: seo.description,
          url: `${origin}${CATALOG_TOOLS_ROOT_PATH}`,
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: tools.length,
            itemListElement: tools.map((tool, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: tool.name,
              url: `${origin}${catalogToolPath(tool.slug)}`,
            })),
          },
        },
      ],
      buildCatalogToolsBreadcrumbs(),
      origin
    );
    return respondHtml(c, {
      seo: { ...seo, siteName: 'GPTX.VIP', jsonLd },
      bodyHtml: renderToolsIndexBody(tools),
    });
  }

  if (route?.kind === 'tool' && route.toolSlug) {
    const tool = getCatalogTool(route.toolSlug);
    if (tool) {
      const canonicalPath = catalogToolPath(tool.slug);
      if (url.pathname !== canonicalPath) {
        return permanentRedirect(c, `${canonicalPath}${url.search}`);
      }
      const seo = buildCatalogToolSeo(origin, tool);
      const jsonLd = combineCatalogJsonLdNodes(
        [
          buildCatalogToolJsonLd(origin, tool),
          tool.faqs.length > 0 ? buildCatalogFaqJsonLd(tool.faqs) : null,
        ],
        buildCatalogToolBreadcrumbs(tool),
        origin
      );
      return respondHtml(c, {
        seo: { ...seo, siteName: 'GPTX.VIP', jsonLd },
        bodyHtml: renderToolBody(tool),
      });
    }
  }

  const categories = c.env?.DB
    ? await listPromptCategories(c.env.DB, { publicOnly: true })
    : [];
  return respondCatalogNotFound(c, {
    origin,
    categories,
    recordHit: true,
  });
}

export function createCatalogSeoRoutes() {
  const routes = new Hono<{
    Bindings: CmsWorkerEnv;
    Variables: CmsWorkerVariables;
  }>();

  routes.on(['GET', 'HEAD'], '/catalog', handleCatalogPage);
  routes.on(['GET', 'HEAD'], '/catalog/*', handleCatalogPage);

  // Free prompt tools (`/tools`, `/tools/:slug`)
  routes.on(['GET', 'HEAD'], '/tools', handleToolsPage);
  routes.on(['GET', 'HEAD'], '/tools/*', handleToolsPage);

  // Competitor-style prompt aliases: /prompts/:slug, /prompt/:slug → canonical
  routes.on(['GET', 'HEAD'], '/prompts', (c) =>
    permanentRedirect(c, `${CATALOG_ROOT_PATH}${new URL(c.req.url).search}`)
  );
  routes.on(['GET', 'HEAD'], '/prompts/*', handleLegacyPromptPath);
  routes.on(['GET', 'HEAD'], '/prompt/*', handleLegacyPromptPath);

  // Model hub aliases: /models/:slug, /model/:slug → /catalog/model/:slug
  routes.on(['GET', 'HEAD'], '/models', (c) =>
    permanentRedirect(c, `${CATALOG_ROOT_PATH}${new URL(c.req.url).search}`)
  );
  routes.on(['GET', 'HEAD'], '/models/:slug', handleRootModelRedirect);
  routes.on(['GET', 'HEAD'], '/model/:slug', handleRootModelRedirect);

  return routes;
}
