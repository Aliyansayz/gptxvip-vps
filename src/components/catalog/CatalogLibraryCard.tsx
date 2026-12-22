import React from 'react';
import { ArrowRight, Layers } from 'lucide-react';
import type { PromptCategoryDto } from '../../shared/mediaAndCatalogContracts';
import { CatalogImageFrame } from './CatalogImageFrame';
import type { CatalogAccent } from './CatalogPromptCard';

const ACCENT = {
  indigo: {
    ring: 'focus-visible:ring-[#343edb]',
    hoverText: 'group-hover/card:text-[#343edb]',
    openText: 'text-[#343edb]',
  },
  teal: {
    ring: 'focus-visible:ring-[#0F766E]',
    hoverText: 'group-hover/card:text-[#0F766E]',
    openText: 'text-[#0F766E]',
  },
} as const;

export interface CatalogLibraryCardProps {
  category: PromptCategoryDto;
  /** Renders a button that calls onOpen when clicked. */
  onOpen?: (slug: string) => void;
  /** Renders an anchor instead of a button when provided. */
  href?: string;
  accent?: CatalogAccent;
}

export const CatalogLibraryCard: React.FC<CatalogLibraryCardProps> = ({
  category,
  onOpen,
  href,
  accent = 'indigo',
}) => {
  const theme = ACCENT[accent];
  const promptCount = category.promptCount ?? 0;
  const accentColor = category.accentColor || '#d8ff38';

  const cardClass = `group/card flex h-full w-full flex-col overflow-hidden rounded-2xl bg-white text-left shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_1px_2px_-1px_rgba(15,23,42,0.06),0_2px_4px_0_rgba(15,23,42,0.04)] transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(15,23,42,0.09),0_10px_28px_-14px_rgba(15,23,42,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${theme.ring} cursor-pointer`;

  const inner = (
    <>
      <span className="relative block w-full overflow-hidden border-b border-slate-100">
        {category.coverImageUrl ? (
          <CatalogImageFrame
            src={category.coverImageUrl}
            alt={category.coverImageAlt || category.name}
            fallbackRatio={16 / 10}
            maxHeight={240}
            imageClassName="transition-transform duration-300 group-hover/card:scale-[1.03]"
          />
        ) : (
          <span
            className="flex w-full items-center justify-center bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200/70"
            style={{ aspectRatio: '16 / 10', maxHeight: 240 }}
          >
            <span
              className="flex h-12 w-12 items-center justify-center rounded-2xl text-slate-700"
              style={{ backgroundColor: `${accentColor}40` }}
            >
              <Layers className="h-6 w-6" aria-hidden="true" />
            </span>
          </span>
        )}
        {category.badgeText && (
          <span
            className="absolute left-3 top-3 inline-flex rounded-full px-2.5 py-1 text-xs font-bold tracking-[0.02em] text-slate-950 shadow-sm"
            style={{ backgroundColor: accentColor }}
          >
            {category.badgeText}
          </span>
        )}
      </span>

      <span className="flex flex-1 flex-col p-5">
        <span className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 tabular-nums">
            {promptCount} {promptCount === 1 ? 'prompt' : 'prompts'}
          </span>
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          />
        </span>

        <span
          className={`mt-2 block text-lg font-bold leading-[1.3] tracking-[-0.01em] text-slate-950 transition-colors ${theme.hoverText}`}
        >
          {category.name}
        </span>
        <span className="mt-1.5 line-clamp-2 max-w-[65ch] text-sm leading-[1.6] text-pretty text-slate-600">
          {category.description}
        </span>
        <span
          className={`mt-auto flex items-center gap-1.5 border-t border-slate-100 pt-4 text-sm font-semibold ${theme.openText}`}
        >
          Open library
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover/card:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </span>
    </>
  );

  if (href) {
    return (
      <a
        href={href}
        className={cardClass}
        onClick={(event) => {
          if (!onOpen) return;
          if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          ) {
            return;
          }
          event.preventDefault();
          onOpen(category.slug);
        }}
      >
        {inner}
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        if (onOpen) onOpen(category.slug);
      }}
      className={cardClass}
    >
      {inner}
    </button>
  );
};
