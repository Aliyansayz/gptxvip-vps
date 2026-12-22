import React from 'react';
import { Check, Copy } from 'lucide-react';
import type { PromptCatalogItemDto } from '../../shared/mediaAndCatalogContracts';
import { CatalogImageFrame } from './CatalogImageFrame';

export type CatalogAccent = 'indigo' | 'teal';

const ACCENT = {
  indigo: {
    link: 'text-[#343edb]',
    ring: 'focus-visible:ring-[#343edb]',
  },
  teal: {
    link: 'text-[#0F766E]',
    ring: 'focus-visible:ring-[#0F766E]',
  },
} as const;

export interface CatalogPromptCardProps {
  prompt: PromptCatalogItemDto;
  copied: boolean;
  onOpen: (prompt: PromptCatalogItemDto) => void;
  onCopy: (prompt: PromptCatalogItemDto) => void;
  onCategoryClick?: (categorySlug: string) => void;
  accent?: CatalogAccent;
}

export const CatalogPromptCard: React.FC<CatalogPromptCardProps> = ({
  prompt,
  copied,
  onOpen,
  onCopy,
  onCategoryClick,
  accent = 'indigo',
}) => {
  const theme = ACCENT[accent];
  const focusRing = `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${theme.ring}`;
  const categorySlug = prompt.categorySlug || '';
  const visibleTags = prompt.modelTags.slice(0, 3);
  const extraTags = prompt.modelTags.length - visibleTags.length;
  const copyCountLabel = `${prompt.copyCount} ${
    prompt.copyCount === 1 ? 'copy' : 'copies'
  }`;

  return (
    <article
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest('button, a')) return;
        onOpen(prompt);
      }}
      className="group/card flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl bg-white shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_1px_2px_-1px_rgba(15,23,42,0.06),0_2px_4px_0_rgba(15,23,42,0.04)] transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(15,23,42,0.09),0_10px_28px_-14px_rgba(15,23,42,0.3)]"
    >
      <button
        type="button"
        onClick={() => onOpen(prompt)}
        aria-label={`Open prompt details for ${prompt.title}`}
        className={`relative block w-full cursor-pointer overflow-hidden border-b border-slate-100 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset ${theme.ring}`}
      >
        {prompt.previewImageUrl ? (
          <CatalogImageFrame
            src={prompt.previewImageUrl}
            alt={prompt.previewImageAlt || prompt.title}
            aspectRatio={prompt.aspectRatio}
            fallbackRatio={4 / 5}
            maxHeight={360}
            imageClassName="transition-transform duration-300 group-hover/card:scale-[1.03]"
          />
        ) : (
          <span
            className="flex w-full items-center justify-center bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200/70 text-sm text-slate-400"
            style={{ aspectRatio: '4 / 5' }}
          >
            No preview image
          </span>
        )}
        {prompt.previewImageUrl && prompt.aspectRatio && (
          <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-slate-950/75 px-2.5 py-1 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-white backdrop-blur-sm">
            {prompt.aspectRatio}
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          {prompt.categoryName &&
            (categorySlug ? (
              <a
                href={`/catalog/${encodeURIComponent(categorySlug)}`}
                onClick={(event) => {
                  if (!onCategoryClick) return;
                  event.preventDefault();
                  onCategoryClick(categorySlug);
                }}
                className={`-m-1 rounded-sm p-1 font-mono text-xs font-bold uppercase tracking-[0.08em] ${theme.link} hover:underline ${focusRing}`}
              >
                {prompt.categoryName}
              </a>
            ) : (
              <span
                className={`font-mono text-xs font-bold uppercase tracking-[0.08em] ${theme.link}`}
              >
                {prompt.categoryName}
              </span>
            ))}
          <span className="font-mono text-xs font-medium tabular-nums text-slate-500">
            {copyCountLabel}
          </span>
        </div>

        <div>
          <h3 className="text-lg font-bold leading-[1.3] tracking-[-0.01em] text-slate-950">
            <button
              type="button"
              onClick={() => onOpen(prompt)}
              className={`line-clamp-2 cursor-pointer rounded-sm text-left text-pretty transition-colors hover:text-slate-600 ${focusRing}`}
            >
              {prompt.title}
            </button>
          </h3>

          {prompt.summary && (
            <p className="mt-1.5 line-clamp-2 max-w-[65ch] text-sm leading-[1.6] text-pretty text-slate-600">
              {prompt.summary}
            </p>
          )}
        </div>

        {/* Prompt preview with the copy action right beside it */}
        <div className="rounded-xl bg-slate-50/80 p-3 ring-1 ring-inset ring-slate-200/80">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-slate-500">
              Prompt
            </span>
            <button
              type="button"
              onClick={() => onCopy(prompt)}
              aria-label={
                copied ? 'Prompt copied' : `Copy prompt: ${prompt.title}`
              }
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.96] sm:min-h-9 ${focusRing} ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#09090b] text-[#d8ff38] hover:bg-zinc-800'
              }`}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <p className="line-clamp-3 whitespace-pre-wrap break-words font-mono text-[0.8125rem] leading-[1.65] text-slate-700">
            {prompt.promptText}
          </p>
        </div>

        {visibleTags.length > 0 && (
          <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-0.5">
            {visibleTags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600"
              >
                {tag}
              </span>
            ))}
            {extraTags > 0 && (
              <span className="inline-flex items-center rounded-md px-1.5 py-1 text-xs font-semibold text-slate-400">
                +{extraTags} more
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
