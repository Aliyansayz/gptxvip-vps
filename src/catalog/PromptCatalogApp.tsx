import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Layers,
  Loader2,
  Search,
  Sparkles,
  Tag,
  X,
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
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setRoute(readCatalogRoute(window.location.pathname));
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const navigateCatalog = (
    categorySlug: string | null,
    promptSlug: string | null = null
  ) => {
    const nextPath = promptSlug && categorySlug
      ? `/catalog/${encodeURIComponent(categorySlug)}/${encodeURIComponent(promptSlug)}`
      : categorySlug
        ? `/catalog/${encodeURIComponent(categorySlug)}`
        : '/catalog';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute({ categorySlug, promptSlug });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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

      if (route.promptSlug) {
        const found = data.prompts.find((p) => p.slug === route.promptSlug);
        if (found) setActivePromptModal(found);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load prompt catalog'
      );
    } finally {
      setLoading(false);
    }
  }, [route.promptSlug]);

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

  const handleCopyPrompt = async (prompt: PromptCatalogItemDto) => {
    try {
      await navigator.clipboard.writeText(prompt.promptText);
      setCopiedId(prompt.id);
      toast.success(`Copied "${prompt.title}" — paste with a reference photo in ChatGPT or Gemini!`);
      setTimeout(() => setCopiedId(null), 1800);
      const res = await cmsApiClient
        .trackPromptCopy(prompt.slug)
        .catch(() => null);
      if (res) {
        setPrompts((prev) =>
          prev.map((item) =>
            item.id === prompt.id ? { ...item, copyCount: res.copyCount } : item
          )
        );
      }
    } catch {
      toast.error('Clipboard permission unavailable');
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9f7] text-slate-950 flex flex-col">
      <Toaster position="top-center" />
      <Navbar
        variant="default"
        showAreaBadge={true}
        onSearch={(q) => setSearch(q)}
        searchPlaceholder="Search prompts…"
      />

      <main className="flex-1 mx-auto w-full max-w-6xl px-5 py-10 sm:px-8 space-y-10">
        {/* Hero Header */}
        <section className="rounded-3xl bg-[#09090b] p-7 text-white sm:p-10 shadow-xl">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              {activeCategory ? (
                <button
                  type="button"
                  onClick={() => navigateCatalog(null)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>All Prompt Libraries</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-2 rounded-full border border-[#d8ff38]/30 bg-[#d8ff38]/10 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8ff38]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>AI Photo Editing Prompt Libraries</span>
                </div>
              )}

              <h1 className="font-serif text-[clamp(2rem,4.5vw,3.1rem)] font-bold leading-[1.08] tracking-[-0.025em]">
                {activeCategory
                  ? activeCategory.name
                  : 'Curated AI Photo Editing Prompts, Ready in One Tap.'}
              </h1>

              <p className="text-sm leading-relaxed text-zinc-300">
                {activeCategory
                  ? activeCategory.description
                  : 'Identity-locked prompts engineered for ChatGPT, Gemini, Midjourney, and Nano Banana. Pick a library, copy a prompt, attach your reference photo, and generate.'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center text-xs shrink-0">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3">
                <div className="font-bold text-[#d8ff38]">1. Browse</div>
                <div className="mt-0.5 text-[11px] text-zinc-400">Pick style</div>
              </div>
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3">
                <div className="font-bold text-[#d8ff38]">2. Copy</div>
                <div className="mt-0.5 text-[11px] text-zinc-400">1-click copy</div>
              </div>
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3">
                <div className="font-bold text-[#d8ff38]">3. Paste</div>
                <div className="mt-0.5 text-[11px] text-zinc-400">With photo</div>
              </div>
            </div>
          </div>

          {/* Search & Model Chips */}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search lighting, 35mm film, watercolor, headshot…"
                className="min-h-[44px] w-full rounded-2xl border border-zinc-700 bg-zinc-950 pl-10 pr-4 text-xs text-white placeholder:text-zinc-500 focus:border-[#d8ff38] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {MODEL_FILTERS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModelFilter(m)}
                  className={`min-h-[36px] rounded-full px-3.5 text-xs font-bold transition-colors cursor-pointer ${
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
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950">
                <Layers className="h-4 w-4 text-[#343edb]" />
                <span>Prompt Libraries ({categories.length})</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigateCatalog(cat.slug)}
                  className="group flex flex-col justify-between rounded-3xl border border-black/10 bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-black/25 hover:shadow-md cursor-pointer"
                >
                  {cat.coverImageUrl && (
                    <img
                      src={cat.coverImageUrl}
                      alt={cat.coverImageAlt || cat.name}
                      className="mb-4 aspect-[4/3] w-full rounded-2xl object-cover outline-1 outline-black/10 -outline-offset-1"
                      loading="lazy"
                    />
                  )}
                  <div className="space-y-2">
                    <span
                      className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold text-black"
                      style={{ backgroundColor: cat.accentColor || '#d8ff38' }}
                    >
                      {cat.badgeText}
                    </span>
                    <div className="text-base font-bold text-slate-950 group-hover:text-[#343edb]">
                      {cat.name}
                    </div>
                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {cat.description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-black/5 pt-3 text-xs font-semibold text-slate-700">
                    <span>{cat.promptCount ?? 0} prompts</span>
                    <span className="text-[#343edb]">Open library -&gt;</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Prompts Grid */}
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-bold text-slate-950">
              {activeCategory
                ? `${activeCategory.name} Prompts (${visiblePrompts.length})`
                : `Featured & Popular Prompts (${visiblePrompts.length})`}
            </h2>
          </div>

          {/* Quick Category Filter Chips */}
          {categories.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              <button
                type="button"
                onClick={() => navigateCatalog(null)}
                className={`shrink-0 min-h-[36px] rounded-full px-3.5 text-xs font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer ${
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
                    onClick={() => navigateCatalog(cat.slug)}
                    className={`shrink-0 min-h-[36px] rounded-full px-3.5 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer ${
                      isSelected
                        ? 'bg-[#09090b] text-[#d8ff38] font-bold'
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
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Loading prompt libraries…
            </div>
          ) : visiblePrompts.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-black/15 bg-white p-12 text-center text-sm text-slate-500">
              No prompts matched your filter. Try clearing the search query or switching models.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {visiblePrompts.map((prompt) => (
                <article
                  key={prompt.id}
                  className="flex flex-col justify-between rounded-3xl border border-black/10 bg-white p-5 shadow-xs transition-shadow hover:shadow-md"
                >
                  <div className="space-y-3">
                    {prompt.previewImageUrl && (
                      <img
                        src={prompt.previewImageUrl}
                        alt={prompt.previewImageAlt || prompt.title}
                        className="aspect-[4/5] w-full rounded-2xl object-cover outline-1 outline-black/10 -outline-offset-1 cursor-pointer"
                        onClick={() => setActivePromptModal(prompt)}
                        loading="lazy"
                      />
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() =>
                          prompt.categorySlug && navigateCatalog(prompt.categorySlug)
                        }
                        className="font-mono font-bold uppercase text-[#343edb] hover:underline cursor-pointer"
                      >
                        {prompt.categoryName}
                      </button>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                        {prompt.aspectRatio} · {prompt.copyCount} copies
                      </span>
                    </div>

                    <h3
                      onClick={() => setActivePromptModal(prompt)}
                      className="text-base font-bold text-slate-950 hover:text-[#343edb] cursor-pointer"
                    >
                      {prompt.title}
                    </h3>

                    {prompt.summary && (
                      <p className="text-xs leading-relaxed text-slate-600">
                        {prompt.summary}
                      </p>
                    )}

                    <pre className="max-h-28 overflow-hidden rounded-2xl border border-black/8 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-800 whitespace-pre-wrap">
                      {prompt.promptText}
                    </pre>

                    <div className="flex flex-wrap gap-1">
                      {prompt.modelTags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-700"
                        >
                          <Tag className="h-2.5 w-2.5 text-[#343edb]" />
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-black/5 pt-3.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyPrompt(prompt)}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#09090b] px-4 text-xs font-bold text-[#d8ff38] hover:bg-zinc-800 active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                    >
                      {copiedId === prompt.id ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedId === prompt.id ? 'Copied!' : 'Copy Prompt'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePromptModal(prompt)}
                      className="min-h-[40px] rounded-xl border border-black/15 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      Details
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {activePromptModal && (
        <div
          role="dialog"
          aria-label={activePromptModal.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-zinc-800 bg-[#09090b] p-6 text-zinc-100 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8ff38]">
                  {activePromptModal.categoryName} · {activePromptModal.aspectRatio}
                </div>
                <h2 className="mt-1 font-serif text-2xl font-bold text-white">
                  {activePromptModal.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePromptModal(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activePromptModal.previewImageUrl && (
              <img
                src={activePromptModal.previewImageUrl}
                alt={activePromptModal.previewImageAlt || activePromptModal.title}
                className="max-h-72 w-full rounded-2xl object-cover"
              />
            )}

            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Full Prompt
              </div>
              <pre className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-100 whitespace-pre-wrap">
                {activePromptModal.promptText}
              </pre>
            </div>

            {activePromptModal.negativePrompt && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Negative Prompt / Avoid
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-rose-300">
                  {activePromptModal.negativePrompt}
                </div>
              </div>
            )}

            {activePromptModal.usageNotes && (
              <div className="rounded-2xl border border-[#d8ff38]/30 bg-[#d8ff38]/10 p-3.5 text-xs text-zinc-200">
                <strong className="text-[#d8ff38]">Tip: </strong>
                {activePromptModal.usageNotes}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap gap-1.5">
                {activePromptModal.modelTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs text-zinc-200"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleCopyPrompt(activePromptModal)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#d8ff38] px-5 text-xs font-bold text-black hover:bg-[#e5ff6e] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Prompt</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer accent="cyan" />
      <GdprConsentBanner onOpenLegalPage={(p) => window.location.assign(`/${p}`)} />
    </div>
  );
};

export default PromptCatalogApp;
