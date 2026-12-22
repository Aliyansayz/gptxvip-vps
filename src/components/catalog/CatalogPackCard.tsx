import React from 'react';
import { ArrowRight, Package } from 'lucide-react';
import type { PromptPackDto } from '../../shared/mediaAndCatalogContracts';
import { CatalogImageFrame } from './CatalogImageFrame';

export interface CatalogPackCardProps {
  pack: PromptPackDto;
  href: string;
  onOpen?: (path: string) => void;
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

export const CatalogPackCard: React.FC<CatalogPackCardProps> = ({
  pack,
  href,
  onOpen,
}) => {
  const promptCount = pack.promptCount ?? pack.promptSlugs.length;
  const accentColor = pack.accentColor || '#d8ff38';

  return (
    <a
      href={href}
      onClick={(event) => {
        if (!onOpen || isModifiedClick(event)) return;
        event.preventDefault();
        onOpen(href);
      }}
      className="group/card flex h-full flex-col overflow-hidden rounded-2xl bg-white text-left shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_1px_2px_-1px_rgba(15,23,42,0.06),0_2px_4px_0_rgba(15,23,42,0.04)] transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(15,23,42,0.09),0_10px_28px_-14px_rgba(15,23,42,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#343edb] focus-visible:ring-offset-2"
    >
      {pack.coverImageUrl ? (
        <CatalogImageFrame
          src={pack.coverImageUrl}
          alt={pack.coverImageAlt || pack.title}
          fallbackRatio={16 / 10}
          maxHeight={220}
          imageClassName="transition-transform duration-300 group-hover/card:scale-[1.03]"
        />
      ) : (
        <span
          className="flex w-full items-center justify-center bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200/70"
          style={{ aspectRatio: '16 / 10', maxHeight: 220 }}
        >
          <span
            className="flex h-12 w-12 items-center justify-center rounded-2xl text-slate-700"
            style={{ backgroundColor: `${accentColor}40` }}
          >
            <Package className="h-6 w-6" aria-hidden="true" />
          </span>
        </span>
      )}

      <span className="flex flex-1 flex-col p-5">
        <span className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 tabular-nums">
            {promptCount} {promptCount === 1 ? 'prompt' : 'prompts'}
          </span>
          {pack.badgeText && (
            <span
              className="inline-flex rounded-full px-2.5 py-1 text-xs font-bold text-slate-950"
              style={{ backgroundColor: accentColor }}
            >
              {pack.badgeText}
            </span>
          )}
        </span>
        <span className="mt-2 block text-lg font-bold leading-[1.3] tracking-[-0.01em] text-slate-950 transition-colors group-hover/card:text-[#343edb]">
          {pack.title}
        </span>
        <span className="mt-1.5 line-clamp-2 max-w-[65ch] text-sm leading-[1.6] text-pretty text-slate-600">
          {pack.summary}
        </span>
        <span className="mt-auto flex items-center gap-1.5 border-t border-slate-100 pt-4 text-sm font-semibold text-[#343edb]">
          Open pack
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover/card:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </span>
    </a>
  );
};
