import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import { Toaster } from 'sonner';
import type {
  PromptCatalogItemDto,
  PromptCategoryDto,
} from '../shared/mediaAndCatalogContracts';
import { cmsApiClient } from '../services/cmsApiClient';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { ContactForm } from '../shared/components/ContactForm';
import { GdprConsentBanner } from '../legal/GdprConsentBanner';
import { CatalogPromptCard } from '../components/catalog/CatalogPromptCard';
import { CatalogLibraryCard } from '../components/catalog/CatalogLibraryCard';
import { CatalogPromptModal } from '../components/catalog/CatalogPromptModal';
import { usePromptCopy } from '../components/catalog/usePromptCopy';

export interface RootHomePageProps {
  onNavigateFinhub?: () => void;
  onNavigateCodeConcepts?: () => void;
  onNavigateAlgoTrading?: () => void;
  onNavigateDevLush?: () => void;
  onNavigateAgents?: () => void;
  onNavigateAgentWorkspace?: () => void;
  onNavigateBlogs?: () => void;
  onNavigateSoftware?: () => void;
  onNavigateAgentArea?: () => void;
  onNavigateContact?: () => void;
}

const MODEL_FILTERS = ['all', 'Nano Banana', 'ChatGPT', 'Gemini', 'Midjourney', 'Flux'];

const FAQS = [
  {
    q: 'Which AI image tools do these prompts work with?',
    a: 'Every prompt is tuned for reference-photo editing and generation across Nano Banana, ChatGPT (GPT Image), Gemini, Midjourney, and Flux.',
  },
  {
    q: 'Are the prompt libraries free to copy and use commercially?',
    a: 'Yes. Browse any category, copy prompts in one click with zero signup, and adapt them for e-commerce stores, menus, lookbooks, ads, and client work.',
  },
  {
    q: 'How do I preserve my product label or facial likeness?',
    a: 'Attach a clear reference photo when pasting the prompt and keep the opening preservation clause intact (for example, "Preserve the exact product / facial features from the reference photo").',
  },
  {
    q: 'Can you create a custom prompt pack for my brand or store?',
    a: 'Yes. Use the request form below to share your product category, lighting mood, or brand style and we will publish or tailor a dedicated library.',
  },
];

export const RootHomePage: React.FC<RootHomePageProps> = ({
  onNavigateSoftware = () => window.location.assign('/guide'),
  onNavigateContact,
}) => {
  const [categories, setCategories] = useState<PromptCategoryDto[]>([]);
  const [prompts, setPrompts] = useState<PromptCatalogItemDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [heroQuery, setHeroQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [modelFilter, setModelFilter] = useState('all');
  const [activePromptModal, setActivePromptModal] =
    useState<PromptCatalogItemDto | null>(null);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'GPTX.VIP — Curated AI Photo Editing & Visual Prompt Catalog';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const data = await cmsApiClient.getPublicCatalog();
      setCategories(data.categories);
      setPrompts(data.prompts);
    } catch {
      // Quiet fallback; UI shows empty state gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const heroMosaicItems = useMemo(() => {
    const picked: PromptCatalogItemDto[] = [];
    const seenCats = new Set<string>();
    for (const p of prompts) {
      if (!p.previewImageUrl) continue;
      if (!seenCats.has(p.categoryId)) {
        picked.push(p);
        seenCats.add(p.categoryId);
      }
      if (picked.length === 4) break;
    }
    if (picked.length < 4) {
      for (const p of prompts) {
        if (!p.previewImageUrl || picked.some((item) => item.id === p.id)) continue;
        picked.push(p);
        if (picked.length === 4) break;
      }
    }
    return picked;
  }, [prompts]);

  const filteredPrompts = useMemo(() => {
    const q = heroQuery.trim().toLowerCase();
    return prompts
      .filter((p) => {
        if (categoryFilter !== 'all' && p.categorySlug !== categoryFilter) return false;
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
          p.promptText.toLowerCase().includes(q) ||
          (p.categoryName || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 9);
  }, [categoryFilter, heroQuery, modelFilter, prompts]);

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
  }, []);

  const handleHeroSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = heroQuery.trim();
    if (trimmed) {
      window.location.assign(`/catalog?q=${encodeURIComponent(trimmed)}`);
    } else {
      window.location.assign('/catalog');
    }
  };

  const scrollToCategories = () => {
    document.getElementById('categories')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  return (
    <div
      className="min-h-screen overflow-x-hidden bg-[#f8f9f7] text-slate-950 selection:bg-[#d8ff38] selection:text-black"
      style={{ fontFamily: "'DM Sans', sans-serif" }}
    >
      <Toaster position="top-center" />
      <Navbar
        variant="glass"
        showAreaBadge={false}
        onNavigateGuide={onNavigateSoftware}
        onBookDemo={onNavigateContact}
        searchPlaceholder="Search prompts…"
      />

      <main>
        {/* -------------------------------------------------- 1. Hero (Prompt Catalog First) */}
        <section
          className="relative overflow-hidden bg-[#09090b] text-white"
          style={{
            background:
              'radial-gradient(ellipse at 78% 18%, rgba(216, 255, 56, 0.12) 0, transparent 48%), radial-gradient(ellipse at 18% 85%, rgba(45, 212, 191, 0.12) 0, transparent 50%), #09090b',
          }}
          aria-labelledby="hero-heading"
        >
          <div className="mx-auto max-w-6xl px-5 pb-12 pt-10 sm:px-8 sm:pb-16 sm:pt-14">
            <div className="grid items-center gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
              <div className="space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#d8ff38]/30 bg-[#d8ff38]/10 px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8ff38]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>AI Photo &amp; Visual Prompt Libraries</span>
                </div>

                <h1
                  id="hero-heading"
                  className="max-w-xl text-balance text-4xl font-bold leading-[1.04] tracking-[-0.035em] text-white sm:text-5xl lg:text-[3.4rem]"
                  style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                >
                  Studio-grade AI photo prompts,{' '}
                  <span className="text-[#d8ff38]">ready in one click.</span>
                </h1>

                <p className="max-w-[60ch] text-[15px] leading-[1.6] text-zinc-300 sm:text-base">
                  Curated libraries for e-commerce products, food photography, cinematic portraits,
                  brand packaging, and 3D art—built for Nano Banana, ChatGPT, Gemini, Midjourney,
                  and Flux.
                </p>

                <form
                  onSubmit={handleHeroSearch}
                  role="search"
                  className="flex max-w-lg flex-col gap-2.5 sm:flex-row"
                >
                  <div className="relative flex-1">
                    <label className="sr-only" htmlFor="hero-prompt-search">
                      Search AI photo prompts
                    </label>
                    <Search
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                      aria-hidden="true"
                    />
                    <input
                      id="hero-prompt-search"
                      type="search"
                      value={heroQuery}
                      onChange={(e) => setHeroQuery(e.target.value)}
                      placeholder="Try skincare, ramen, 35mm, packaging…"
                      className="min-h-[48px] w-full rounded-full border border-zinc-700 bg-zinc-950 pl-10 pr-4 text-base text-white placeholder:text-zinc-500 focus:border-[#d8ff38] focus:outline-none sm:text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#d8ff38] px-6 text-xs font-bold uppercase tracking-[0.08em] text-black transition-[background-color,transform] duration-150 hover:bg-[#e5ff6e] active:scale-[0.96] cursor-pointer"
                  >
                    <span>Explore Catalog</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/10 pt-5 text-xs text-zinc-400">
                  <span className="flex items-baseline gap-1.5">
                    <strong className="font-mono text-lg text-[#d8ff38] tabular-nums">
                      {categories.length || 6}
                    </strong>
                    <span>curated libraries</span>
                  </span>
                  <span className="flex items-baseline gap-1.5">
                    <strong className="font-mono text-lg text-white tabular-nums">
                      {prompts.length || 24}
                    </strong>
                    <span>ready-to-copy prompts</span>
                  </span>
                  <button
                    type="button"
                    onClick={scrollToCategories}
                    className="inline-flex min-h-[44px] items-center gap-1 font-semibold text-zinc-200 hover:text-[#d8ff38] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8ff38] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b] cursor-pointer"
                  >
                    <span>Browse categories</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Right: 2x2 Visual Showcase Mosaic */}
              <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-3.5 lg:mx-0 lg:max-w-none">
                {heroMosaicItems.length > 0
                  ? heroMosaicItems.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActivePromptModal(item)}
                        className={`group relative overflow-hidden rounded-2xl bg-zinc-900 text-left outline-1 outline-white/10 -outline-offset-1 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-2xl active:scale-[0.98] cursor-pointer ${
                          idx % 2 === 1 ? 'sm:translate-y-4' : ''
                        }`}
                      >
                        <img
                          src={item.previewImageUrl!}
                          alt={item.previewImageAlt || item.title}
                          className="aspect-[4/5] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3.5 pt-10">
                          <span className="inline-block rounded-full bg-[#d8ff38] px-2 py-0.5 text-[10px] font-bold text-black">
                            {item.categoryName?.split('&')[0]?.trim() || 'Featured'}
                          </span>
                          <p className="mt-1.5 line-clamp-1 text-xs font-semibold text-white">
                            {item.title}
                          </p>
                        </div>
                      </button>
                    ))
                  : Array.from({ length: 4 }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`aspect-[4/5] animate-pulse rounded-2xl bg-zinc-900/90 outline-1 outline-white/10 ${
                          idx % 2 === 1 ? 'sm:translate-y-4' : ''
                        }`}
                      />
                    ))}
              </div>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------- 2. Browse by Category */}
        <section id="categories" className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#0F766E]">
                01 / Curated Libraries
              </p>
              <h2
                className="mt-1.5 text-3xl font-bold tracking-[-0.03em] text-slate-950 sm:text-4xl"
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              >
                Browse by visual category
              </h2>
            </div>
            <a
              href="/catalog"
              className="inline-flex min-h-[44px] items-center gap-1.5 self-start rounded-full border border-black/15 bg-white px-4 text-xs font-bold text-slate-900 hover:bg-slate-50 active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2"
            >
              <span>View all libraries</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          {loading ? (
            <div className="mt-8 flex items-center justify-center py-14 text-sm text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Loading categories…
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => (
                <CatalogLibraryCard
                  key={cat.id}
                  category={cat}
                  href={`/catalog/${encodeURIComponent(cat.slug)}`}
                  accent="teal"
                />
              ))}
            </div>
          )}
        </section>

        {/* -------------------------------------------------- 3. Live Copyable Prompt Showcase */}
        <section className="border-y border-black/10 bg-white py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#0F766E]">
                  02 / One-Click Copy
                </p>
                <h2
                  className="mt-1.5 text-3xl font-bold tracking-[-0.03em] text-slate-950 sm:text-4xl"
                  style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                >
                  Latest &amp; popular prompts
                </h2>
              </div>
              <div
                role="group"
                aria-label="Filter prompts by model"
                className="flex flex-wrap gap-1.5"
              >
                {MODEL_FILTERS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={modelFilter === m}
                    onClick={() => setModelFilter(m)}
                    className={`min-h-[44px] rounded-full px-4 text-xs font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 cursor-pointer ${
                      modelFilter === m
                        ? 'bg-[#09090b] text-[#d8ff38]'
                        : 'border border-black/10 bg-[#f8f9f7] text-slate-700 hover:bg-slate-200/70'
                    }`}
                  >
                    {m === 'all' ? 'All Models' : m}
                  </button>
                ))}
              </div>
            </div>

            {categories.length > 0 && (
              <div
                role="group"
                aria-label="Filter prompts by library"
                className="no-scrollbar mt-5 flex items-center gap-2 overflow-x-auto pb-1"
              >
                <button
                  type="button"
                  aria-pressed={categoryFilter === 'all'}
                  onClick={() => setCategoryFilter('all')}
                  className={`min-h-[44px] shrink-0 rounded-full px-4 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 cursor-pointer ${
                    categoryFilter === 'all'
                      ? 'bg-[#d8ff38] font-bold text-black'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  All Categories
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={categoryFilter === cat.slug}
                    onClick={() => setCategoryFilter(cat.slug)}
                    className={`min-h-[44px] shrink-0 rounded-full px-4 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 cursor-pointer ${
                      categoryFilter === cat.slug
                        ? 'bg-[#d8ff38] font-bold text-black'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {cat.badgeText || cat.name}
                  </button>
                ))}
              </div>
            )}

            {filteredPrompts.length === 0 ? (
              <div className="mt-8 rounded-3xl border border-dashed border-black/15 bg-[#f8f9f7] p-12 text-center text-sm text-slate-500">
                No prompts match that filter. Try clearing the search or selecting another model.
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {filteredPrompts.map((prompt) => (
                  <CatalogPromptCard
                    key={prompt.id}
                    prompt={prompt}
                    copied={copiedId === prompt.id}
                    onOpen={setActivePromptModal}
                    onCopy={(item) => {
                      void handleCopyPrompt(item);
                    }}
                    accent="teal"
                  />
                ))}
              </div>
            )}

            <div className="mt-10 text-center">
              <a
                href="/catalog"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#09090b] px-7 text-xs font-bold uppercase tracking-wider text-[#d8ff38] transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.96]"
              >
                <span>Open Full Prompt Catalog</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------- 4. How It Works + Companion Tools */}
        <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-7 space-y-5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#0F766E]">
                03 / How It Works
              </p>
              <h2
                className="text-3xl font-bold tracking-[-0.03em] text-slate-950 sm:text-4xl"
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              >
                From phone snap to studio campaign in three steps.
              </h2>
              <div className="grid gap-4 sm:grid-cols-3 pt-2">
                {[
                  {
                    step: '01',
                    title: 'Pick a library',
                    body: 'Choose e-commerce, food, portrait, packaging, headshot, or 3D art.',
                  },
                  {
                    step: '02',
                    title: 'Copy in one click',
                    body: 'Grab the full prompt plus negative guardrails and aspect-ratio tips.',
                  },
                  {
                    step: '03',
                    title: 'Paste with photo',
                    body: 'Attach your reference shot in Nano Banana, ChatGPT, or Gemini and run.',
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-black/10 bg-white p-5 shadow-xs"
                  >
                    <span className="font-mono text-xs font-bold text-[#0F766E]">
                      {item.step}
                    </span>
                    <h3 className="mt-2 text-sm font-bold text-slate-950">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {item.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 grid gap-4">
              <a
                href="https://remove.gptx.vip"
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-3xl bg-[#09090b] p-6 text-white shadow-lg transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#d8ff38] text-black">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-zinc-400 group-hover:text-[#d8ff38]" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-bold">Remove AI Watermarks</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                  Clean visible Gemini marks and AI metadata directly in your browser at
                  remove.gptx.vip before publishing store or campaign visuals.
                </p>
              </a>

              <a
                href="/blog"
                className="group rounded-3xl border border-black/10 bg-white p-6 shadow-xs transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-black/25"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
                    <BookOpen className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-slate-950" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-950">
                  Prompt Engineering Journal
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Lighting breakdowns, identity-lock formulas, and e-commerce workflow guides.
                </p>
              </a>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------- 5. FAQ + Custom Pack Request */}
        <section className="border-t border-black/10 bg-white py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-5 sm:px-8 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-4">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#0F766E]">
                04 / FAQ
              </p>
              <h2
                className="text-3xl font-bold tracking-[-0.03em] text-slate-950"
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              >
                Common questions
              </h2>
              <div className="space-y-2.5 pt-2">
                {FAQS.map((faq) => (
                  <details
                    key={faq.q}
                    className="group rounded-2xl border border-black/10 bg-[#f8f9f7] px-5 py-4"
                  >
                    <summary className="cursor-pointer list-none text-sm font-bold text-slate-950 flex items-center justify-between gap-4">
                      <span>{faq.q}</span>
                      <span className="text-lg font-normal text-slate-400 group-open:rotate-45 transition-transform">
                        +
                      </span>
                    </summary>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                      {faq.a}
                    </p>
                  </details>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 rounded-3xl bg-[#09090b] p-6 text-white sm:p-8 shadow-xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#d8ff38]/30 bg-[#d8ff38]/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#d8ff38]">
                Custom Prompt Packs
              </span>
              <h2
                className="mt-3 text-2xl font-bold tracking-[-0.025em] text-white sm:text-3xl"
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              >
                Need prompts for a specific product or niche?
              </h2>
              <p className="mt-2 mb-5 text-xs leading-relaxed text-zinc-300">
                Tell us what you shoot—apparel, jewelry, food delivery, real estate, or ads—and
                we will build a tailored library or add it to the catalog.
              </p>
              <ContactForm
                variant="compact"
                tone="dark"
                accent="warm"
                subject="Custom Prompt Pack Request"
                submitLabel="Request Prompt Pack"
              />
            </div>
          </div>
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

      <Footer accent="warm" />
      <GdprConsentBanner onOpenLegalPage={(p) => window.location.assign(`/${p}`)} />
    </div>
  );
};

export default RootHomePage;
