import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Menu, Search, Sparkles, X } from 'lucide-react';
import { Logo } from '../shared/components/Logo';

interface NavbarProps {
  onNavigateFinhub?: () => void;
  onNavigateCodeConcepts?: () => void;
  onNavigateDevLush?: () => void;
  onNavigateAgents?: () => void;
  onNavigateAgentWorkspace?: () => void;
  onNavigateUseCases?: () => void;
  onNavigateProjectSurfaces?: () => void;
  onNavigateGuide?: () => void;
  onNavigateSoftware?: () => void;
  onNavigateBlogs?: () => void;
  onBookDemo?: () => void;
  ctaLabel?: string;
  onSearch?: (query: string) => void;
  searchPlaceholder?: string;
  variant?: 'default' | 'glass';
  showPrototypesSubnav?: boolean;
  showAreaBadge?: boolean;
}

/**
 * Single sleek top navigation bar centered on the GPTX.VIP Prompt Catalog.
 * Sub navbar and legacy dropdown menus have been intentionally removed.
 */
export const Navbar: React.FC<NavbarProps> = ({
  onNavigateGuide,
  onNavigateSoftware,
  onBookDemo,
  ctaLabel,
  onSearch,
  searchPlaceholder = 'Search prompts…',
  variant = 'default',
  showAreaBadge = false,
}) => {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);

  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const isHome = pathname === '/' || pathname === '';
  const isCatalog = pathname === '/catalog' || pathname.startsWith('/catalog/');
  const isBlog = pathname === '/blog' || pathname.startsWith('/blog/');
  const isGuide =
    pathname.startsWith('/guide') ||
    pathname.startsWith('/software_manual') ||
    pathname.startsWith('/software-manual') ||
    pathname.startsWith('/software');

  const currentArea = isCatalog
    ? 'Prompt Catalog'
    : isBlog
      ? 'Blog'
      : isGuide
        ? 'Guide'
        : pathname.startsWith('/contact')
          ? 'Contact'
          : 'Catalog';

  const navigateHome = () => window.location.assign('/');
  const navigateCatalog = () => window.location.assign('/catalog');
  const navigateCategories = () => {
    if (isHome) {
      const el = document.getElementById('categories');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.location.assign('/#categories');
  };
  const navigateBlog = () => window.location.assign('/blog');
  const navigateGuide =
    onNavigateGuide || onNavigateSoftware || (() => window.location.assign('/guide'));

  const resolvedCtaLabel = ctaLabel || 'Explore Catalog';
  const handleCta = () => {
    if (onBookDemo && ctaLabel && ctaLabel !== 'Start a conversation') {
      onBookDemo();
      return;
    }
    navigateCatalog();
  };

  const glass = variant === 'glass';
  const skin = glass
    ? {
        header: 'border-white/10 bg-[#09090b]/85 text-white backdrop-blur-xl',
        pill: 'border-white/15 bg-white/10 text-zinc-200',
        navIdle: 'text-zinc-300 hover:bg-white/10 hover:text-white',
        navActive: 'bg-white/15 text-[#d8ff38]',
        ring: 'focus-visible:ring-[#d8ff38]',
        cta: 'bg-[#d8ff38] text-black hover:bg-[#e5ff6e]',
        search:
          'border-white/15 bg-zinc-900/90 text-white placeholder:text-zinc-400 focus:border-[#d8ff38]',
        menu: 'border-white/10 bg-[#09090b]/98 text-white',
        menuLink: 'text-zinc-200 hover:bg-white/10 hover:text-white',
        trigger: 'border-white/15 bg-white/10 text-white',
      }
    : {
        header: 'border-black/10 bg-white/92 text-slate-950 backdrop-blur-xl',
        pill: 'border-black/10 bg-slate-100 text-slate-700',
        navIdle: 'text-slate-600 hover:bg-slate-100 hover:text-slate-950',
        navActive: 'bg-slate-950 text-[#d8ff38]',
        ring: 'focus-visible:ring-slate-950',
        cta: 'bg-[#09090b] text-[#d8ff38] hover:bg-zinc-800',
        search:
          'border-black/10 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-slate-950 focus:bg-white',
        menu: 'border-black/10 bg-white text-slate-950',
        menuLink: 'text-slate-700 hover:bg-slate-100 hover:text-slate-950',
        trigger: 'border-black/10 bg-slate-50 text-slate-800',
      };

  const navClass = (selected: boolean) =>
    `inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 cursor-pointer ${
      selected ? skin.navActive : skin.navIdle
    } ${skin.ring}`;

  const menuLinkClass = `flex w-full min-h-[44px] items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 cursor-pointer ${skin.menuLink} ${skin.ring}`;

  const navigate = (action: () => void) => {
    setOpen(false);
    action();
  };

  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (onSearch) {
      onSearch(trimmed);
    } else if (trimmed) {
      window.location.assign(`/catalog?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigateCatalog();
    }
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      mobileTriggerRef.current?.focus();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  return (
    <header className={`sticky top-0 z-40 border-b ${skin.header}`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={navigateHome}
            className={`flex min-h-[44px] items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 cursor-pointer ${skin.ring}`}
            aria-label="GPTX.VIP home"
          >
            <Logo size="md" variant="default" wordmarkClassName={glass ? 'text-white' : ''} />
          </button>
          {showAreaBadge && (
            <span
              className={`hidden rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:inline-flex ${skin.pill}`}
              aria-label={`Current area: ${currentArea}`}
            >
              {currentArea}
            </span>
          )}
        </div>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
          <button
            type="button"
            onClick={navigateCatalog}
            aria-current={isCatalog ? 'page' : undefined}
            className={navClass(isCatalog)}
          >
            Catalog
          </button>
          <button
            type="button"
            onClick={navigateCategories}
            className={navClass(false)}
          >
            Categories
          </button>
          <a
            href="https://remove.gptx.vip"
            target="_blank"
            rel="noopener noreferrer"
            className={navClass(false)}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Remove Watermark</span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={navigateBlog}
            aria-current={isBlog ? 'page' : undefined}
            className={navClass(isBlog)}
          >
            Blog
          </button>
          <button
            type="button"
            onClick={navigateGuide}
            aria-current={isGuide ? 'page' : undefined}
            className={navClass(isGuide)}
          >
            Guide
          </button>
        </nav>

        <div className="flex items-center gap-2.5">
          {onSearch && (
            <form onSubmit={submitSearch} role="search" className="relative hidden md:block">
              <label className="sr-only" htmlFor="gptx-nav-search">
                Search prompts
              </label>
              <Search
                className={`pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${
                  glass ? 'text-zinc-400' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <input
                id="gptx-nav-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={searchPlaceholder}
                className={`h-10 w-44 rounded-full border pl-9 pr-3.5 text-xs outline-none transition-colors xl:w-52 ${skin.search} ${skin.ring}`}
              />
            </form>
          )}
          <button
            type="button"
            onClick={handleCta}
            className={`hidden min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-[background-color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 cursor-pointer lg:inline-flex ${skin.cta} ${skin.ring}`}
          >
            <span>{resolvedCtaLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            ref={mobileTriggerRef}
            type="button"
            onClick={() => setOpen((value) => !value)}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-[background-color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 cursor-pointer lg:hidden ${skin.trigger} ${skin.ring}`}
            aria-expanded={open}
            aria-controls="root-mobile-navigation"
            aria-label={open ? 'Close navigation' : 'Open navigation'}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="root-mobile-navigation"
          className={`border-t px-5 py-3.5 lg:hidden ${skin.menu}`}
          aria-label="Mobile navigation"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-1">
            {onSearch && (
              <form onSubmit={submitSearch} role="search" className="relative mb-2">
                <label className="sr-only" htmlFor="gptx-mobile-search">
                  Search prompts
                </label>
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="gptx-mobile-search"
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder={searchPlaceholder}
                  className={`h-11 w-full rounded-xl border pl-10 pr-4 text-base outline-none ${skin.search} ${skin.ring}`}
                />
              </form>
            )}
            <button type="button" onClick={() => navigate(navigateCatalog)} className={menuLinkClass}>
              <span>Prompt Catalog</span>
            </button>
            <button type="button" onClick={() => navigate(navigateCategories)} className={menuLinkClass}>
              <span>Categories</span>
            </button>
            <a
              href="https://remove.gptx.vip"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className={menuLinkClass}
            >
              <span>Remove Watermark</span>
              <ArrowUpRight className="h-4 w-4 opacity-60" aria-hidden="true" />
            </a>
            <button type="button" onClick={() => navigate(navigateBlog)} className={menuLinkClass}>
              <span>Blog</span>
            </button>
            <button type="button" onClick={() => navigate(navigateGuide)} className={menuLinkClass}>
              <span>Guide</span>
            </button>
            <button
              type="button"
              onClick={() => navigate(handleCta)}
              className={`mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-4 text-sm font-bold active:scale-[0.96] cursor-pointer ${skin.cta}`}
            >
              <span>{resolvedCtaLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}
    </header>
  );
};

export default Navbar;
