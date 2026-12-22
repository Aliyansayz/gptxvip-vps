import React from 'react';
import type { PromptCatalogItemDto } from '../../shared/mediaAndCatalogContracts';
import {
  CATALOG_FACET_TYPE_META,
  listCatalogFacetHubs,
  promptMatchesFacetHub,
  type CatalogFacetType,
} from '../../shared/catalogFacets';
import { catalogFacetHubPath } from '../../shared/catalogRouting';

const TYPE_ORDER: CatalogFacetType[] = [
  'use-case',
  'style',
  'subject',
  'occasion',
];

export interface CatalogFacetLinksProps {
  prompts: PromptCatalogItemDto[];
  active?: { type: CatalogFacetType; slug: string } | null;
  onOpen?: (path: string) => void;
  limitPerType?: number;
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

export const CatalogFacetLinks: React.FC<CatalogFacetLinksProps> = ({
  prompts,
  active,
  onOpen,
  limitPerType,
}) => {
  const groups = TYPE_ORDER.map((type) => {
    const hubs = listCatalogFacetHubs(type)
      .map((hub) => ({
        hub,
        count: prompts.filter((prompt) => promptMatchesFacetHub(prompt, hub))
          .length,
      }))
      .filter((entry) => entry.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, limitPerType ?? undefined);
    return { type, hubs };
  }).filter((group) => group.hubs.length > 0);

  if (groups.length === 0) return null;

  return (
    <div className="space-y-5">
      {groups.map(({ type, hubs }) => {
        const meta = CATALOG_FACET_TYPE_META[type];
        return (
          <div key={type}>
            <h3 className="mb-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-slate-500">
              {meta.heading}
            </h3>
            <ul className="flex flex-wrap gap-2">
              {hubs.map(({ hub, count }) => {
                const path = catalogFacetHubPath(hub.type, hub.slug);
                const isActive =
                  active?.type === hub.type && active?.slug === hub.slug;
                return (
                  <li key={`${hub.type}:${hub.slug}`}>
                    <a
                      href={path}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={(event) => {
                        if (!onOpen || isModifiedClick(event)) return;
                        event.preventDefault();
                        onOpen(path);
                      }}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#343edb] focus-visible:ring-offset-2 ${
                        isActive
                          ? 'bg-[#09090b] text-[#d8ff38]'
                          : 'border border-black/10 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{hub.name}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isActive ? 'text-[#d8ff38]/70' : 'text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
};
