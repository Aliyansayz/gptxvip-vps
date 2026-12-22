import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Layers,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import type {
  PromptCatalogItemDto,
  PromptCategoryDto,
} from '../shared/mediaAndCatalogContracts';
import { cmsApiClient } from '../services/cmsApiClient';
import { Navbar } from '../rootHomePage/Navbar';
import { Footer } from '../rootHomePage/Footer';
import { GdprConsentBanner } from '../legal/GdprConsentBanner';
import { CatalogPromptCard } from '../components/catalog/CatalogPromptCard';
import { CatalogLibraryCard } from '../components/catalog/CatalogLibraryCard';
import { CatalogPromptModal } from '../components/catalog/CatalogPromptModal';
import { usePromptCopy } from '../components/catalog/usePromptCopy';

const MODEL_FILTERS = ['all', 'ChatGPT', 'Gemini', 'Midjourney', 'Nano Banana', 'Flux'];

function readCatalogRoute(pathname: string): {
  categorySlug: string | null;
  promptSlug: string | null;
} {
  const clean = pathname.replace(/\/+$/, '');
  if (!clean.startsWith('/catalog')) {
    return { categorySlug: null, promptSlug: null };
  }
  const rest = clean.slice('/catalog'.length).split('/').filter(Boolean);
  return {
    categorySlug: rest[0] ? decodeURIComponent(rest[0]).toLowerCase() : null,
    promptSlug: rest[1] ? decodeURIComponent(rest[1]).toLowerCase() : null,
  };
}

export const PromptCatalogApp: React.FC = () => {
  const [route, setRoute] = useState(() =>
    readCatalogRoute(window.location.pathname)
  );
  const [categories, setCategories] = useState<PromptCategoryDto[]>([]);
  const [prompts, setPrompts] = useState<PromptCatalogItemDto[]>([]);
  const [activePromptModal, setActivePromptModal] =
    useState<PromptCatalogItemDto | null>(null);

  const [search, setSearch] = useState(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('q') || '';
  });
  const [modelFilter, setModelFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const sync = () => setRoute(readCatalogRoute(window.location.pathname));
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const navigateCatalog = useCallback(
    (categorySlug: string | null, promptSlug: string | null = null) => {
      const nextPath =
        promptSlug && categorySlug
          ? `/catalog/${encodeURIComponent(categorySlug)}/${encodeURIComponent(promptSlug)}`
          : categorySlug
            ? `/catalog/${encodeURIComponent(categorySlug)}`
            : '/catalog';
      if (window.location.pathname !== nextPath) {
        window.history.pushState({}, '', nextPath);
      }
      setRoute({ categorySlug, promptSlug });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const data = await cmsApiClient.getPublicCatalog();
      setCategories(data.categories);
      setPrompts(data.prompts);

      if (data.jsonLd) {
        const prev = document.getElementById('gptx-catalog-jsonld');
        prev?.remove();
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.id = 'gptx-catalog-jsonld';
        script.textContent = JSON.stringify(data.jsonLd);
        document.head.appendChild(script);
      }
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

  useEffect(() => {
    if (!route.promptSlug || activePromptModal) return;
    const found = prompts.find((p) => p.slug === route.promptSlug);
    if (found) setActivePromptModal(found);
  }, [route.promptSlug, prompts, activePromptModal]);

  useEffect(() => {
    if (activeCategory) {
      document.title =
        activeCategory.seoTitle ||
        `${activeCategory.name} — AI Prompt Library | GPTX.VIP`;
    } else {
      document.title = 'AI Photo Editing Prompt Libraries — GPTX.VIP Catalog';
    }
  }, [activeCategory]);

  const visiblePrompts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prompts.filter((p) => {
      if (activeCategory && p.categoryId !== activeCategory.id) return false;
      if (
        modelFilter !== 'all' &&
        !p.modelTags.some((m) => m.toLowerCase() === modelFilter.toLowerCase())
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.promptText.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, modelFilter, prompts, search]);

  const handleCopyCountUpdate = useCallback(
    (promptId: string, copyCount: number) => {
      setPrompts((prev) =>
        prev.map((item) =>
          item.id === promptId ? { ...item, copyCount } : item
        )
      );
      setActivePromptModal((prev) =>
        prev && prev.id === promptId ? { ...prev, copyCount } : prev
      );
    },
    []
  );

  const { copiedId, handleCopyPrompt } = usePromptCopy(handleCopyCountUpdate);

  const handleCloseModal = useCallback(() => {
    setActivePromptModal(null);
    if (route.promptSlug) {
      const nextPath = route.categorySlug
        ? `/catalog/${encodeURIComponent(route.categorySlug)}`
        : '/catalog';
      window.history.replaceState({}, '', nextPath);
      setRoute({ categorySlug: route.categorySlug, promptSlug: null });
    }
  }, [route.categorySlug, route.promptSlug]);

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
        {/* Hero Header */}
        <section className="rounded-3xl bg-[#09090b] p-6 text-white shadow-xl sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-2xl space-y-3.5">
              {activeCategory ? (
                <button
                  type="button"
                  onClick={() => navigateCatalog(null)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-4 text-xs font-semibold text-zinc-200 transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8ff38] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>All Prompt Libraries</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-2 rounded-full border border-[#d8ff38]/30 bg-[#d8ff38]/10 px-3.5 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#d8ff38]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>AI Photo Editing Prompt Libraries</span>
                </div>
              )}

              <h1 className="font-serif text-[clamp(2rem,4.5vw,3.1rem)] font-bold leading-[1.12] tracking-[-0.025em] text-balance">
                {activeCategory
                  ? activeCategory.name
                  : 'Curated AI Photo Editing Prompts, Ready in One Tap.'}
              </h1>

              <p className="max-w-[65ch] text-[15px] leading-[1.6] text-pretty text-zinc-300 sm:text-base">
                {activeCategory
                  ? activeCategory.description
                  : 'Identity-locked prompts engineered for ChatGPT, Gemini, Midjourney, and Nano Banana. Pick a library, copy a prompt, attach your reference photo, and generate.'}
              </p>
            </div>

            <div className="grid w-full grid-cols-3 gap-2.5 text-center text-xs sm:w-auto sm:shrink-0">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 px-3 py-3 sm:px-4">
                <div className="text-sm font-bold text-[#d8ff38]">1. Browse</div>
                <div className="mt-0.5 text-xs text-zinc-400">Pick a style</div>
              </div>
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 px-3 py-3 sm:px-4">
                <div className="text-sm font-bold text-[#d8ff38]">2. Copy</div>
                <div className="mt-0.5 text-xs text-zinc-400">One click</div>
              </div>
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 px-3 py-3 sm:px-4">
                <div className="text-sm font-bold text-[#d8ff38]">3. Paste</div>
                <div className="mt-0.5 text-xs text-zinc-400">With your photo</div>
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

            <div
              role="group"
              aria-label="Filter prompts by model"
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="mr-1 font-mono text-xs font-bold uppercase tracking-[0.08em] text-zinc-400">
                Model
              </span>
              {MODEL_FILTERS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={modelFilter === m}
                  onClick={() => setModelFilter(m)}
                  className={`min-h-[44px] rounded-full px-4 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8ff38] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b] cursor-pointer ${
                    modelFilter === m
                      ? 'bg-[#d8ff38] text-black'
                      : 'border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  {m === 'all' ? 'All Models' : m}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Libraries Grid (on main /catalog index) */}
        {!activeCategory && categories.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-xl font-bold tracking-[-0.02em] text-balance text-slate-950">
                <Layers className="h-4 w-4 text-[#343edb]" aria-hidden="true" />
                <span>Prompt Libraries ({categories.length})</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => (
                <CatalogLibraryCard
                  key={cat.id}
                  category={cat}
                  onOpen={(slug) => navigateCatalog(slug)}
                />
              ))}
            </div>
          </section>
        )}

        {/* Prompts Grid */}
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-xl font-bold leading-snug tracking-[-0.02em] text-balance text-slate-950">
              {activeCategory
                ? `${activeCategory.name} Prompts (${visiblePrompts.length})`
                : `Latest Prompts (${visiblePrompts.length})`}
            </h2>
          </div>

          {/* Quick Category Filter Chips */}
          {categories.length > 0 && (
            <div
              role="group"
              aria-label="Filter prompts by library"
              className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
            >
              <button
                type="button"
                aria-pressed={!activeCategory}
                onClick={() => navigateCatalog(null)}
                className={`min-h-[44px] shrink-0 rounded-full px-4 text-xs font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#343edb] focus-visible:ring-offset-2 cursor-pointer ${
                  !activeCategory
                    ? 'bg-[#09090b] text-[#d8ff38]'
                    : 'border border-black/10 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                All Libraries
              </button>
              {categories.map((cat) => {
                const isSelected = activeCategory?.id === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => navigateCatalog(cat.slug)}
                    className={`min-h-[44px] shrink-0 rounded-full px-4 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#343edb] focus-visible:ring-offset-2 cursor-pointer ${
                      isSelected
                        ? 'bg-[#09090b] font-bold text-[#d8ff38]'
                        : 'border border-black/10 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {cat.badgeText || cat.name}
                  </button>
                );
              })}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-20 text-sm text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
              Loading prompt libraries…
            </div>
          ) : visiblePrompts.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-black/15 bg-white p-12 text-center text-sm leading-[1.6] text-pretty text-slate-500">
              No prompts matched your filter. Try clearing the search query or switching models.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {visiblePrompts.map((prompt) => (
                <CatalogPromptCard
                  key={prompt.id}
                  prompt={prompt}
                  copied={copiedId === prompt.id}
                  onOpen={setActivePromptModal}
                  onCopy={(item) => {
                    void handleCopyPrompt(item);
                  }}
                  onCategoryClick={(slug) => navigateCatalog(slug)}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <CatalogPromptModal
        prompt={activePromptModal}
        copied={!!activePromptModal && copiedId === activePromptModal.id}
        onClose={handleCloseModal}
        onCopy={(item) => {
          void handleCopyPrompt(item);
        }}
      />

      <Footer accent="cyan" />
      <GdprConsentBanner onOpenLegalPage={(p) => window.location.assign(`/${p}`)} />
    </div>
  );
};

export default PromptCatalogApp;
