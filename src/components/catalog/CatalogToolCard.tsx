import React from 'react';
import { ArrowRight, Wrench } from 'lucide-react';
import type { CatalogToolDefinition } from '../../shared/catalogFacets';

export interface CatalogToolCardProps {
  tool: CatalogToolDefinition;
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

export const CatalogToolCard: React.FC<CatalogToolCardProps> = ({
  tool,
  href,
  onOpen,
}) => {
  return (
    <a
      href={href}
      onClick={(event) => {
        if (!onOpen || isModifiedClick(event)) return;
        event.preventDefault();
        onOpen(href);
      }}
      className="group/card flex h-full flex-col rounded-2xl bg-white p-5 text-left shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_1px_2px_-1px_rgba(15,23,42,0.06),0_2px_4px_0_rgba(15,23,42,0.04)] transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(15,23,42,0.09),0_10px_28px_-14px_rgba(15,23,42,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#343edb] focus-visible:ring-offset-2"
    >
      <span
        className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-800"
        style={{ backgroundColor: `${tool.accentColor}33` }}
      >
        <Wrench className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="mt-3 block text-lg font-bold leading-[1.3] tracking-[-0.01em] text-slate-950 transition-colors group-hover/card:text-[#343edb]">
        {tool.name}
      </span>
      <span className="mt-1.5 line-clamp-2 max-w-[65ch] text-sm leading-[1.6] text-pretty text-slate-600">
        {tool.summary}
      </span>
      <span className="mt-auto flex items-center gap-1.5 pt-4 text-sm font-semibold text-[#343edb]">
        Open tool
        <ArrowRight
          className="h-4 w-4 transition-transform duration-200 group-hover/card:translate-x-0.5"
          aria-hidden="true"
        />
      </span>
    </a>
  );
};
