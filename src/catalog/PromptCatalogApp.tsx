import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Flame,
  Layers,
  Loader2,
  Package,
  Search,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import {
  buildCatalogCategoryJsonLd,
  buildCatalogIndexJsonLd,
  buildCatalogPromptJsonLd,
  type PromptCatalogItemDto,
  type PromptCategoryDto,
  type PromptPackDto,
} from '../shared/mediaAndCatalogContracts';
import {
  CATALOG_MODELS,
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
  catalogModelHubPath,
  catalogPackPath,
  catalogPromptPath,
  catalogPromptPathForPrompt,
  catalogToolPath,
  combineCatalogJsonLd,
  combineCatalogJsonLdNodes,
  getCatalogModelBySlug,
  listAllCatalogTools,
  listCatalogModelHubs,
  parseCatalogRoutePath,
  parseCatalogToolPath,
  promptMatchesCatalogModel,
  sortPromptsNewest,
  sortPromptsTrending,
  type CatalogRouteDescriptor,
} from '../shared/catalogRouting';
import {
  CATALOG_FACET_TYPE_META,
  getCatalogFacetHub,
  getCatalogTool,
  promptMatchesFacetHub,
} from '../shared/catalogFacets';
import { cmsApiClient } from '../services/cmsApiClient';
import { applyCatalogDocumentSeo } from '../utils/catalogSeoHead';
import { Navbar } from '../rootHomePage/Navbar';
import { Footer } from '../rootHomePage/Footer';
import { GdprConsentBanner } from '../legal/GdprConsentBanner';
import { CatalogPromptCard } from '../components/catalog/CatalogPromptCard';
import { CatalogLibraryCard } from '../components/catalog/CatalogLibraryCard';
import { CatalogPromptModal } from '../components/catalog/CatalogPromptModal';
import { CatalogFacetLinks } from '../components/catalog/CatalogFacetLinks';
import { CatalogPackCard } from '../components/catalog/CatalogPackCard';
import { CatalogToolCard } from '../components/catalog/CatalogToolCard';
import { CatalogToolWorkbench } from '../components/catalog/CatalogToolWorkbench';
import { usePromptCopy } from '../components/catalog/usePromptCopy';

function parseAnyCatalogRoute(pathname: string): CatalogRouteDescriptor {
  return parseCatalogToolPath(pathname) ?? parseCatalogRoutePath(pathname);
}

function readRoute(): CatalogRouteDescriptor {
  if (typeof window === 'undefined') return parseCatalogRoutePath('/catalog');
  return parseAnyCatalogRoute(window.location.pathname);
}

function isModifiedClick(event: React.MouseEvent): boolean {
  return (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  );
}

const CatalogFaqList: React.FC<{
  faqs: Array<{ question: string; answer: string }>;
}> = ({ faqs }) => {
  if (faqs.length === 0) return null;
  return (
    <dl className="mt-3 space-y-4">
      {faqs.map((faq) => (
        <div key={faq.question}>
          <dt className="text-sm font-bold text-slate-950">{faq.question}</dt>
          <dd className="mt-0.5 max-w-[75ch] text-sm leading-[1.6] text-pretty text-slate-600">
            {faq.answer}
          </dd>
        </div>
      ))}
    </dl>
  );
};

export const PromptCatalogApp: React.FC = () => {
  const [route, setRoute] = useState<CatalogRouteDescriptor>(readRoute);
  const [categories, setCategories] = useState<PromptCategoryDto[]>([]);
  const [prompts, setPrompts] = useState<PromptCatalogItemDto[]>([]);
  const [packs, setPacks] = useState<PromptPackDto[]>([]);
  const [catalogDefaultDescription, setCatalogDefaultDescription] = useState('');

  const [search, setSearch] = useState(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('q') || '';
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const sync = () => setRoute(readRoute());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const navigateCatalogPath = useCallback(
    (nextPath: string, opts?: { replace?: boolean }) => {
      if (opts?.replace) {
        window.history.replaceState({}, '', nextPath);
      } else if (
        `${window.location.pathname}${window.location.search}` !== nextPath
      ) {
        window.history.pushState({}, '', nextPath);
      }
      setRoute(parseAnyCatalogRoute(nextPath));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleNavClick = useCallback(
    (nextPath: string) =>
      (event: React.MouseEvent<HTMLAnchorElement>) => {
        if (isModifiedClick(event)) return;
        event.preventDefault();
        navigateCatalogPath(nextPath);
      },
    [navigateCatalogPath]
  );

  const openPromptModal = useCallback(
    (prompt: PromptCatalogItemDto) => {
      const targetPath = catalogPromptPathForPrompt(prompt);
      const currentPath = `${window.location.pathname}${window.location.search}`;
      if (currentPath !== targetPath) {
        window.history.pushState(
          {
            catalogModalFrom: currentPath,
          },
          '',
          targetPath
        );
      }
      setRoute(parseCatalogRoutePath(targetPath));
    },
    []
  );

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [data, packList] = await Promise.all([
        cmsApiClient.getPublicCatalog(),
        cmsApiClient.getPublicCatalogPacks().catch(() => []),
      ]);
      setCategories(data.categories);
      setPrompts(data.prompts);
      setPacks(packList);
      setCatalogDefaultDescription(data.seo?.description || '');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load prompt catalog'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const activeCategory = useMemo(
    () =>
      route.categorySlug
        ? categories.find((c) => c.slug === route.categorySlug) ?? null
        : null,
    [categories, route.categorySlug]
  );

  const activeModel = useMemo(
    () =>
      route.kind === 'model' && route.modelSlug
        ? getCatalogModelBySlug(route.modelSlug)
        : null,
    [route.kind, route.modelSlug]
  );

  const activePrompt = useMemo(() => {
    if (route.kind !== 'prompt' || !route.promptSlug) return null;
    return prompts.find((p) => p.slug === route.promptSlug) ?? null;
  }, [prompts, route.kind, route.promptSlug]);

  const activeFacet = useMemo(() => {
    if (route.kind !== 'facet' || !route.facetType || !route.facetSlug) {
      return null;
    }
    return getCatalogFacetHub(route.facetType, route.facetSlug);
  }, [route.facetSlug, route.facetType, route.kind]);

  const activePack = useMemo(() => {
    if (route.kind !== 'pack' || !route.packSlug) return null;
    return packs.find((pack) => pack.slug === route.packSlug) ?? null;
  }, [packs, route.kind, route.packSlug]);

  const activeTool = useMemo(() => {
    if (route.kind !== 'tool' || !route.toolSlug) return null;
    return getCatalogTool(route.toolSlug);
  }, [route.kind, route.toolSlug]);

  const facetPromptList = useMemo(() => {
    if (!activeFacet) return [] as PromptCatalogItemDto[];
    return prompts.filter((prompt) => promptMatchesFacetHub(prompt, activeFacet));
  }, [activeFacet, prompts]);

  const packPromptList = useMemo(() => {
    if (!activePack) return [] as PromptCatalogItemDto[];
    const slugSet = new Set(activePack.promptSlugs);
    return prompts.filter((prompt) => slugSet.has(prompt.slug));
  }, [activePack, prompts]);

  // Normalize /catalog/<wrong-category>/<prompt> to the canonical category URL.
  useEffect(() => {
    if (loading || route.kind !== 'prompt' || !route.promptSlug) return;
    const found = prompts.find((p) => p.slug === route.promptSlug);
    if (!found || !found.categorySlug) return;
    if (route.categorySlug === found.categorySlug) return;
    const canonicalPath = catalogPromptPath(found.categorySlug, found.slug);
    window.history.replaceState(
      window.history.state,
      '',
      `${canonicalPath}${window.location.search}`
    );
    setRoute(parseCatalogRoutePath(canonicalPath));
  }, [loading, prompts, route.categorySlug, route.kind, route.promptSlug]);

  const routeNotFound = useMemo(() => {
    if (loading) return false;
    if (route.kind === 'invalid') return true;
    if (route.kind === 'category') return !activeCategory;
    if (route.kind === 'prompt') return !activePrompt || !activeCategory;
    if (route.kind === 'model') return !activeModel;
    if (route.kind === 'facet') return !activeFacet;
    if (route.kind === 'pack') return !activePack;
    if (route.kind === 'tool') return !activeTool;
    return false;
  }, [
    activeCategory,
    activeFacet,
    activeModel,
    activePack,
    activePrompt,
    activeTool,
    loading,
    route.kind,
  ]);

  const modelHubs = useMemo(() => {
    const hubs = listCatalogModelHubs(prompts);
    if (hubs.length > 0) return hubs;
    return CATALOG_MODELS.map((model) => ({
      model,
      count: 0,
      prompts: [] as PromptCatalogItemDto[],
    }));
  }, [prompts]);

  const modelPromptList = useMemo(() => {
    if (!activeModel) return [] as PromptCatalogItemDto[];
    return prompts.filter((p) => promptMatchesCatalogModel(p, activeModel.slug));
  }, [activeModel, prompts]);

  const visiblePrompts = useMemo(() => {
    const q = search.trim().toLowerCase();
    let base: PromptCatalogItemDto[] = prompts;

    if (route.kind === 'category' || route.kind === 'prompt') {
      if (activeCategory) {
        base = base.filter((p) => p.categoryId === activeCategory.id);
      }
    } else if (route.kind === 'model') {
      base = modelPromptList;
    } else if (route.kind === 'facet') {
      base = facetPromptList;
    } else if (route.kind === 'pack') {
      base = packPromptList;
    } else if (route.kind === 'new') {
      base = sortPromptsNewest(base);
    } else if (route.kind === 'trending') {
      base = sortPromptsTrending(base);
    }

    if (!q) return base;
    return base.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.promptText.toLowerCase().includes(q)
    );
  }, [
    activeCategory,
    facetPromptList,
    modelPromptList,
    packPromptList,
    prompts,
    route.kind,
    search,
  ]);

  const handleCopyCountUpdate = useCallback(
    (promptId: string, copyCount: number) => {
      setPrompts((prev) =>
        prev.map((item) =>
          item.id === promptId ? { ...item, copyCount } : item
        )
      );
    },
    []
  );

  const { copiedId, handleCopyPrompt } = usePromptCopy(handleCopyCountUpdate);

  const handleCloseModal = useCallback(() => {
    const from = (window.history.state as { catalogModalFrom?: unknown } | null)
      ?.catalogModalFrom;
    if (typeof from === 'string' && from.startsWith('/catalog')) {
      window.history.back();
      return;
    }
    const fallbackPath = activePrompt?.categorySlug
      ? catalogCategoryPath(activePrompt.categorySlug)
      : route.categorySlug
        ? catalogCategoryPath(route.categorySlug)
        : CATALOG_ROOT_PATH;
    window.history.replaceState({}, '', fallbackPath);
    setRoute(parseCatalogRoutePath(fallbackPath));
  }, [activePrompt?.categorySlug, route.categorySlug]);

  // Keep client-side head metadata and structured data in sync with the route.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const origin = window.location.origin;

    if (routeNotFound) {
      applyCatalogDocumentSeo(
        {
          title: 'Page Not Found — GPTX.VIP',
          description:
            'The page you requested could not be found. Browse tested AI photo editing prompts for ChatGPT, Gemini, and Nano Banana on GPTX.VIP.',
          canonicalUrl: '',
          robots: 'noindex, nofollow',
        },
        null
      );
      return;
    }

    if (route.kind === 'index') {
      const seo = buildCatalogIndexSeo(origin, {
        defaultDescription: catalogDefaultDescription,
      });
      const jsonLd = combineCatalogJsonLd(
        buildCatalogIndexJsonLd(origin, categories),
        [
          { name: 'Home', path: '/' },
          { name: 'Prompt Catalog', path: CATALOG_ROOT_PATH },
        ],
        origin
      );
      applyCatalogDocumentSeo(seo, jsonLd);
      return;
    }

    if ((route.kind === 'category' || route.kind === 'prompt') && activeCategory) {
      const categoryPrompts = prompts.filter(
        (p) => p.categoryId === activeCategory.id
      );
      if (route.kind === 'prompt' && activePrompt) {
        const seo = buildCatalogPromptSeo(
          origin,
          activeCategory,
          activePrompt
        );
        const jsonLd = combineCatalogJsonLdNodes(
          [
            buildCatalogPromptJsonLd(origin, activeCategory, activePrompt),
            activePrompt.faq.length > 0
              ? buildCatalogFaqJsonLd(activePrompt.faq)
              : null,
          ],
          buildCatalogPromptBreadcrumbs(activeCategory, activePrompt),
          origin
        );
        applyCatalogDocumentSeo(seo, jsonLd);
        return;
      }
      const seo = buildCatalogCategorySeo(origin, activeCategory, {
        defaultDescription: catalogDefaultDescription,
      });
      const jsonLd = combineCatalogJsonLd(
        buildCatalogCategoryJsonLd(origin, activeCategory, categoryPrompts),
        buildCatalogCategoryBreadcrumbs(activeCategory),
        origin
      );
      applyCatalogDocumentSeo(seo, jsonLd);
      return;
    }

    if (route.kind === 'model' && activeModel) {
      const seo = buildCatalogModelHubSeo(origin, activeModel, modelPromptList);
      const jsonLd = combineCatalogJsonLd(
        buildCatalogModelHubJsonLd(origin, activeModel, modelPromptList),
        buildCatalogModelBreadcrumbs(activeModel),
        origin
      );
      applyCatalogDocumentSeo(seo, jsonLd);
      return;
    }

    if (route.kind === 'new' || route.kind === 'trending') {
      const sorted =
        route.kind === 'new'
          ? sortPromptsNewest(prompts)
          : sortPromptsTrending(prompts);
      const seo = buildCatalogDiscoverySeo(origin, route.kind, sorted.length);
      const jsonLd = combineCatalogJsonLd(
        buildCatalogDiscoveryJsonLd(origin, route.kind, sorted),
        buildCatalogDiscoveryBreadcrumbs(route.kind),
        origin
      );
      applyCatalogDocumentSeo(seo, jsonLd);
      return;
    }

    if (route.kind === 'facet' && activeFacet) {
      const seo = buildCatalogFacetHubSeo(origin, activeFacet, facetPromptList);
      const jsonLd = combineCatalogJsonLdNodes(
        [
          buildCatalogFacetHubJsonLd(origin, activeFacet, facetPromptList),
          activeFacet.faqs.length > 0
            ? buildCatalogFaqJsonLd(activeFacet.faqs)
            : null,
        ],
        buildCatalogFacetHubBreadcrumbs(activeFacet),
        origin
      );
      applyCatalogDocumentSeo(seo, jsonLd);
      return;
    }

    if (route.kind === 'packs') {
      const seo = buildCatalogPacksIndexSeo(origin, packs.length);
      const jsonLd = combineCatalogJsonLdNodes(
        [buildCatalogPacksIndexJsonLd(origin, packs)],
        buildCatalogPacksBreadcrumbs(),
        origin
      );
      applyCatalogDocumentSeo(seo, jsonLd);
      return;
    }

    if (route.kind === 'pack' && activePack) {
      const seo = buildCatalogPackSeo(origin, activePack, packPromptList);
      const jsonLd = combineCatalogJsonLdNodes(
        [buildCatalogPackJsonLd(origin, activePack, packPromptList)],
        buildCatalogPackBreadcrumbs(activePack),
        origin
      );
      applyCatalogDocumentSeo(seo, jsonLd);
      return;
    }

    if (route.kind === 'tools') {
      const seo = buildCatalogToolsIndexSeo(origin);
      const tools = listAllCatalogTools();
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
      applyCatalogDocumentSeo(seo, jsonLd);
      return;
    }

    if (route.kind === 'tool' && activeTool) {
      const seo = buildCatalogToolSeo(origin, activeTool);
      const jsonLd = combineCatalogJsonLdNodes(
        [
          buildCatalogToolJsonLd(origin, activeTool),
          activeTool.faqs.length > 0
            ? buildCatalogFaqJsonLd(activeTool.faqs)
            : null,
        ],
        buildCatalogToolBreadcrumbs(activeTool),
        origin
      );
      applyCatalogDocumentSeo(seo, jsonLd);
    }
  }, [
    activeCategory,
    activeFacet,
    activeModel,
    activePack,
    activePrompt,
    activeTool,
    catalogDefaultDescription,
    categories,
    facetPromptList,
    modelPromptList,
    packPromptList,
    packs,
    prompts,
    route.kind,
    routeNotFound,
  ]);

  const heroHeading = activeCategory
    ? activeCategory.name
    : activeModel
      ? `${activeModel.name} Photo Editing Prompts`
      : activeFacet
        ? activeFacet.name
        : activePack
          ? activePack.title
          : activeTool
            ? activeTool.name
            : route.kind === 'packs'
              ? 'Curated AI Prompt Packs'
              : route.kind === 'tools'
                ? 'Free AI Photo Prompt Tools'
                : route.kind === 'new'
                  ? 'New AI Photo Editing Prompts'
                  : route.kind === 'trending'
                    ? 'Trending AI Photo Editing Prompts'
                    : 'Curated AI Photo Editing Prompts, Ready in One Tap.';

  const heroDescription = activeCategory
    ? activeCategory.description
    : activeModel
      ? activeModel.intro
      : activeFacet
        ? activeFacet.summary
        : activePack
          ? activePack.summary
          : activeTool
            ? activeTool.summary
            : route.kind === 'packs'
              ? 'Curated prompt bundles for a complete workflow: product launches, headshot suites, seasonal campaigns and creator visuals.'
              : route.kind === 'tools'
                ? 'Build better prompts before you generate: headshot and product prompt generators plus a prompt improver for ChatGPT, Gemini, Nano Banana and Midjourney.'
                : route.kind === 'new'
                  ? 'The newest tested AI photo editing prompts for ChatGPT, Gemini, and Nano Banana — fresh product photography, headshot, poster, and cinematic ideas added weekly.'
                  : route.kind === 'trending'
                    ? 'The most copied AI photo editing prompts on GPTX.VIP — proven product, portrait, poster, and creative looks for ChatGPT, Gemini, and Nano Banana.'
                    : 'Identity-locked prompts engineered for ChatGPT, Gemini, Midjourney, and Nano Banana. Pick a library, copy a prompt, attach your reference photo, and generate.';

  const promptsHeading = activeCategory
    ? `${activeCategory.name} Prompts (${visiblePrompts.length})`
    : activeModel
      ? `${activeModel.name} Prompts (${visiblePrompts.length})`
      : activeFacet
        ? `${activeFacet.name} Prompts (${visiblePrompts.length})`
        : activePack
          ? `${activePack.title} Prompts (${visiblePrompts.length})`
          : route.kind === 'new'
            ? `New Prompts (${visiblePrompts.length})`
            : route.kind === 'trending'
              ? `Trending Prompts (${visiblePrompts.length})`
              : `Latest Prompts (${visiblePrompts.length})`;

  const isIndex = route.kind === 'index';
  const showLibraries = isIndex || route.kind === 'model';
  const showFacets = isIndex || route.kind === 'facet';
  const showPacks = isIndex || route.kind === 'packs';
  const showTools = isIndex || route.kind === 'tools';
  const showPromptsSection =
    route.kind !== 'packs' && route.kind !== 'tools' && route.kind !== 'tool';
  const activePromptModal =
    route.kind === 'prompt' && activePrompt ? activePrompt : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9f7] text-slate-950">
      <Toaster position="top-center" />
      <Navbar
        variant="default"
        showAreaBadge={true}
        onSearch={(q) => setSearch(q)}
        searchPlaceholder="Search prompts…"
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-5 py-10 sm:px-8">
        {routeNotFound ? (
          <section className="rounded-3xl border border-black/10 bg-white p-8 text-center shadow-sm sm:p-12">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#343edb]">
              404
            </p>
            <h1 className="mt-2 font-serif text-3xl font-bold tracking-[-0.02em] text-slate-950">
              Page not found
            </h1>
            <p className="mx-auto mt-3 max-w-[60ch] text-sm leading-[1.6] text-pretty text-slate-600">
              The prompt library or URL you requested does not exist or has
              moved. Browse the GPTX.VIP prompt catalog for tested AI photo
              editing prompts.
            </p>
            <a
              href={CATALOG_ROOT_PATH}
              onClick={handleNavClick(CATALOG_ROOT_PATH)}
              className="mt-6 inline-flex min-h-[44px] items-center rounded-full bg-[#09090b] px-5 text-sm font-bold text-[#d8ff38] transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#343edb] focus-visible:ring-offset-2"
            >
              Browse all AI photo editing prompts
            </a>
          </section>
        ) : (
          <>
            {/* Hero Header */}
            <section className="rounded-3xl bg-[#09090b] p-6 text-white shadow-xl sm:p-10">
              <div className="flex flex-wrap items-start justify-between gap-6">
                <div className="max-w-2xl space-y-3.5">
                  {!isIndex ? (
                    <a
                      href={CATALOG_ROOT_PATH}
                      onClick={handleNavClick(CATALOG_ROOT_PATH)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-4 text-xs font-semibold text-zinc-200 transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8ff38] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b] cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>All Prompt Libraries</span>
                    </a>
                  ) : (
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#d8ff38]/30 bg-[#d8ff38]/10 px-3.5 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#d8ff38]">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>AI Photo Editing Prompt Libraries</span>
                    </div>
                  )}

                  <h1 className="font-serif text-[clamp(2rem,4.5vw,3.1rem)] font-bold leading-[1.12] tracking-[-0.025em] text-balance">
                    {heroHeading}
                  </h1>

                  <p className="max-w-[65ch] text-[15px] leading-[1.6] text-pretty text-zinc-300 sm:text-base">
                    {heroDescription}
                  </p>

                  <nav
                    aria-label="Catalog discovery"
                    className="flex flex-wrap items-center gap-2 pt-1"
                  >
                    <a
                      href={CATALOG_NEW_PATH}
                      onClick={handleNavClick(CATALOG_NEW_PATH)}
                      aria-current={route.kind === 'new' ? 'page' : undefined}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8ff38] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b] ${
                        route.kind === 'new'
                          ? 'bg-[#d8ff38] text-black'
                          : 'border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      New Prompts
                    </a>
                    <a
                      href={CATALOG_TRENDING_PATH}
                      onClick={handleNavClick(CATALOG_TRENDING_PATH)}
                      aria-current={
                        route.kind === 'trending' ? 'page' : undefined
                      }
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8ff38] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b] ${
                        route.kind === 'trending'
                          ? 'bg-[#d8ff38] text-black'
                          : 'border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                      Trending
                    </a>
                  </nav>
                </div>

                <div className="grid w-full grid-cols-3 gap-2.5 text-center text-xs sm:w-auto sm:shrink-0">
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 px-3 py-3 sm:px-4">
                    <div className="text-sm font-bold text-[#d8ff38]">
                      1. Browse
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-400">
                      Pick a style
                    </div>
                  </div>
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 px-3 py-3 sm:px-4">
                    <div className="text-sm font-bold text-[#d8ff38]">2. Copy</div>
                    <div className="mt-0.5 text-xs text-zinc-400">One click</div>
                  </div>
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 px-3 py-3 sm:px-4">
                    <div className="text-sm font-bold text-[#d8ff38]">3. Paste</div>
                    <div className="mt-0.5 text-xs text-zinc-400">
                      With your photo
                    </div>
                  </div>
                </div>
              </div>

              {/* Search & Model Chips */}
              <div className="mt-7 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div className="relative w-full max-w-xl flex-1">
                  <label className="sr-only" htmlFor="catalog-search">
                    Search prompt libraries
                  </label>
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                    aria-hidden="true"
                  />
                  <input
                    id="catalog-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search lighting, 35mm film, watercolor, headshot…"
                    enterKeyHint="search"
                    className="min-h-[44px] w-full rounded-2xl border border-zinc-700 bg-zinc-950 pl-10 pr-4 text-base text-white placeholder:text-zinc-500 focus:border-[#d8ff38] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d8ff38]/50 sm:text-sm"
                  />
                </div>

                <nav
                  aria-label="Filter prompts by model"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <span className="mr-1 font-mono text-xs font-bold uppercase tracking-[0.08em] text-zinc-400">
                    Model
                  </span>
                  <a
                    href={CATALOG_ROOT_PATH}
                    onClick={handleNavClick(CATALOG_ROOT_PATH)}
                    aria-current={route.kind === 'model' ? undefined : 'page'}
                    className={`inline-flex min-h-[44px] items-center rounded-full px-4 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8ff38] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b] ${
                      route.kind === 'model'
                        ? 'border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                        : 'bg-[#d8ff38] text-black'
                    }`}
                  >
                    All Models
                  </a>
                  {modelHubs.map(({ model, count }) => {
                    const isActive =
                      route.kind === 'model' && activeModel?.slug === model.slug;
                    return (
                      <a
                        key={model.slug}
                        href={catalogModelHubPath(model.slug)}
                        onClick={handleNavClick(catalogModelHubPath(model.slug))}
                        aria-current={isActive ? 'page' : undefined}
                        title={
                          count > 0
                            ? `${count} ${model.name} prompts`
                            : model.summary
                        }
                        className={`inline-flex min-h-[44px] items-center rounded-full px-4 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8ff38] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b] ${
                          isActive
                            ? 'bg-[#d8ff38] text-black'
                            : 'border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                        }`}
                      >
                        {model.name}
                      </a>
                    );
                  })}
                </nav>
              </div>
            </section>

            {/* Libraries Grid (catalog index + model hubs) */}
            {showLibraries && categories.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-xl font-bold tracking-[-0.02em] text-balance text-slate-950">
                    <Layers
                      className="h-4 w-4 text-[#343edb]"
                      aria-hidden="true"
                    />
                    <span>Prompt Libraries ({categories.length})</span>
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {categories.map((cat) => (
                    <CatalogLibraryCard
                      key={cat.id}
                      category={cat}
                      href={catalogCategoryPath(cat.slug)}
                      onOpen={(slug) =>
                        navigateCatalogPath(catalogCategoryPath(slug))
                      }
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Facet hubs */}
            {showFacets && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-xl font-bold tracking-[-0.02em] text-balance text-slate-950">
                    <Layers
                      className="h-4 w-4 text-[#343edb]"
                      aria-hidden="true"
                    />
                    <span>Prompt Hubs</span>
                  </h2>
                </div>

                {activeFacet && (
                  <div className="rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-7">
                    <p className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#343edb]">
                      {CATALOG_FACET_TYPE_META[activeFacet.type].label} hub
                    </p>
                    <p className="mt-2 max-w-[75ch] text-sm leading-[1.7] text-pretty text-slate-700">
                      {activeFacet.intro}
                    </p>
                    {activeFacet.howToUse.length > 0 && (
                      <div className="mt-4">
                        <h3 className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-slate-500">
                          How to use
                        </h3>
                        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-[1.6] text-slate-700">
                          {activeFacet.howToUse.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    )}
                    {activeFacet.faqs.length > 0 && (
                      <div className="mt-5">
                        <h3 className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-slate-500">
                          FAQ
                        </h3>
                        <CatalogFaqList faqs={activeFacet.faqs} />
                      </div>
                    )}
                  </div>
                )}

                <CatalogFacetLinks
                  prompts={prompts}
                  active={
                    activeFacet
                      ? { type: activeFacet.type, slug: activeFacet.slug }
                      : null
                  }
                  onOpen={navigateCatalogPath}
                  limitPerType={isIndex ? 8 : undefined}
                />
              </section>
            )}

            {/* Prompt packs */}
            {showPacks && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-xl font-bold tracking-[-0.02em] text-balance text-slate-950">
                    <Package
                      className="h-4 w-4 text-[#343edb]"
                      aria-hidden="true"
                    />
                    <span>Prompt Packs ({packs.length})</span>
                  </h2>
                </div>

                {activePack?.description && (
                  <p className="max-w-[75ch] text-sm leading-[1.7] text-pretty text-slate-700">
                    {activePack.description}
                  </p>
                )}

                {packs.length > 0 ? (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {packs.map((pack) => (
                      <CatalogPackCard
                        key={pack.id}
                        pack={pack}
                        href={catalogPackPath(pack.slug)}
                        onOpen={navigateCatalogPath}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="rounded-3xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-slate-500">
                    Prompt packs are being curated. Check back soon.
                  </p>
                )}
              </section>
            )}

            {/* Free tools */}
            {showTools && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-xl font-bold tracking-[-0.02em] text-balance text-slate-950">
                    <Wrench
                      className="h-4 w-4 text-[#343edb]"
                      aria-hidden="true"
                    />
                    <span>Free Prompt Tools ({listAllCatalogTools().length})</span>
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {listAllCatalogTools().map((tool) => (
                    <CatalogToolCard
                      key={tool.slug}
                      tool={tool}
                      href={catalogToolPath(tool.slug)}
                      onOpen={navigateCatalogPath}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Tool workbench + FAQ */}
            {activeTool && <CatalogToolWorkbench tool={activeTool} />}
            {activeTool && activeTool.faqs.length > 0 && (
              <section className="rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-7">
                <h2 className="text-xl font-bold tracking-[-0.02em] text-slate-950">
                  Frequently asked questions
                </h2>
                <CatalogFaqList faqs={activeTool.faqs} />
              </section>
            )}

            {/* Prompts Grid */}
            {showPromptsSection && (
            <section className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-xl font-bold leading-snug tracking-[-0.02em] text-balance text-slate-950">
                  {promptsHeading}
                </h2>
              </div>

              {/* Quick Category Filter Chips */}
              {categories.length > 0 && (
                <nav
                  aria-label="Filter prompts by library"
                  className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
                >
                  <a
                    href={CATALOG_ROOT_PATH}
                    onClick={handleNavClick(CATALOG_ROOT_PATH)}
                    aria-current={
                      !activeCategory && route.kind !== 'model'
                        ? 'page'
                        : undefined
                    }
                    className={`inline-flex min-h-[44px] shrink-0 items-center rounded-full px-4 text-xs font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#343edb] focus-visible:ring-offset-2 ${
                      !activeCategory && route.kind !== 'model'
                        ? 'bg-[#09090b] text-[#d8ff38]'
                        : 'border border-black/10 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    All Libraries
                  </a>
                  {categories.map((cat) => {
                    const isSelected = activeCategory?.id === cat.id;
                    return (
                      <a
                        key={cat.id}
                        href={catalogCategoryPath(cat.slug)}
                        onClick={handleNavClick(catalogCategoryPath(cat.slug))}
                        aria-current={isSelected ? 'page' : undefined}
                        className={`inline-flex min-h-[44px] shrink-0 items-center rounded-full px-4 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#343edb] focus-visible:ring-offset-2 ${
                          isSelected
                            ? 'bg-[#09090b] font-bold text-[#d8ff38]'
                            : 'border border-black/10 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {cat.badgeText || cat.name}
                      </a>
                    );
                  })}
                </nav>
              )}

              {loading ? (
                <div className="flex items-center justify-center py-20 text-sm text-slate-500">
                  <Loader2
                    className="mr-2 h-5 w-5 animate-spin"
                    aria-hidden="true"
                  />
                  Loading prompt libraries…
                </div>
              ) : visiblePrompts.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-black/15 bg-white p-12 text-center text-sm leading-[1.6] text-pretty text-slate-500">
                  No prompts matched your filter. Try clearing the search query
                  or switching models.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {visiblePrompts.map((prompt) => (
                    <CatalogPromptCard
                      key={prompt.id}
                      prompt={prompt}
                      copied={copiedId === prompt.id}
                      onOpen={openPromptModal}
                      onCopy={(item) => {
                        void handleCopyPrompt(item);
                      }}
                      onCategoryClick={(slug) =>
                        navigateCatalogPath(catalogCategoryPath(slug))
                      }
                      onModelClick={(slug) =>
                        navigateCatalogPath(catalogModelHubPath(slug))
                      }
                    />
                  ))}
                </div>
              )}
            </section>
            )}
          </>
        )}
      </main>

      <CatalogPromptModal
        prompt={activePromptModal}
        copied={!!activePromptModal && copiedId === activePromptModal.id}
        onClose={handleCloseModal}
        onCopy={(item) => {
          void handleCopyPrompt(item);
        }}
        onCategoryClick={(slug) => {
          navigateCatalogPath(catalogCategoryPath(slug));
        }}
        onModelClick={(slug) => {
          navigateCatalogPath(catalogModelHubPath(slug));
        }}
      />

      <Footer accent="cyan" />
      <GdprConsentBanner
        onOpenLegalPage={(p) => window.location.assign(`/${p}`)}
      />
    </div>
  );
};

export default PromptCatalogApp;
