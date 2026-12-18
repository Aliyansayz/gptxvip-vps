import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Sliders, Sparkles } from 'lucide-react';
import {
  decodeWidgetParamsAttr,
  normalizeHybridWidgetId,
  normalizeSvgComponentId,
  renderHybridWidgetHtml,
  renderInterpolatedSvgTemplate,
  sanitizeCmsHtml,
  type HybridWidget,
  type SvgVisualComponentResource,
} from '../../cmsPluginContracts';
import { getBuiltinSvgResourceById } from '../../../cms/plugins/registry';
import { getBuiltinHybridWidget } from '../../../cms/plugins/hybrid-widgets/catalog';
import {
  handleHybridWidgetInteraction,
  hydrateHybridWidgetMath,
} from './hybridWidgetRuntime';

export interface InteractiveSvgVisualRendererProps {
  componentId: string;
  spec?: SvgVisualComponentResource | null;
  compact?: boolean;
  plain?: boolean;
  className?: string;
}

export const InteractiveSvgVisualRenderer: React.FC<
  InteractiveSvgVisualRendererProps
> = ({
  componentId,
  spec: providedSpec,
  compact = false,
  plain = false,
  className = '',
}) => {
  const normalizedId = normalizeSvgComponentId(componentId);
  const [fetchedSpec, setFetchedSpec] =
    useState<SvgVisualComponentResource | null>(
      () => providedSpec ?? getBuiltinSvgResourceById(normalizedId)
    );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeSpec = providedSpec ?? fetchedSpec;

  useEffect(() => {
    if (providedSpec) {
      setFetchedSpec(providedSpec);
      setError(null);
      return;
    }
    const builtin = getBuiltinSvgResourceById(normalizedId);
    if (builtin) {
      setFetchedSpec(builtin);
    }
    let cancelled = false;
    setLoading(true);
    fetch(`/api/plugins/svg-components/${encodeURIComponent(normalizedId)}`, {
      credentials: 'same-origin',
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Component "${normalizedId}" not found`);
        const data = (await res.json()) as {
          component?: SvgVisualComponentResource;
        };
        if (!cancelled && data.component) {
          setFetchedSpec(data.component);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled && !builtin) {
          setError(
            err instanceof Error
              ? err.message
              : `Could not load SVG component "${normalizedId}"`
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [normalizedId, providedSpec]);

  const initialValues = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ctrl of activeSpec?.controls ?? []) {
      map[ctrl.id] = ctrl.defaultValue;
    }
    return map;
  }, [activeSpec]);

  const [values, setValues] = useState<Record<string, number>>(initialValues);

  useEffect(() => {
    setValues(initialValues);
  }, [initialValues]);

  const renderedInnerSvg = useMemo(() => {
    if (!activeSpec?.svgTemplate) return '';
    return renderInterpolatedSvgTemplate(activeSpec.svgTemplate, values);
  }, [activeSpec?.svgTemplate, values]);

  if (!activeSpec && loading) {
    return (
      <div
        data-testid={`svg-visual-loading-${normalizedId}`}
        className={`rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-center font-mono text-xs text-zinc-400 ${className}`}
      >
        Loading interactive SVG visual &ldquo;{normalizedId}&rdquo;…
      </div>
    );
  }

  if (!activeSpec) {
    return (
      <div
        data-testid={`svg-visual-missing-${normalizedId}`}
        className={`rounded-2xl border border-amber-500/40 bg-amber-950/30 p-4 text-xs font-mono text-amber-200 ${className}`}
      >
        Interactive SVG component <code>{normalizedId}</code> not found in CMS
        plugins. {error ? `(${error})` : ''}
      </div>
    );
  }

  if (plain) {
    return (
      <div
        data-testid={`interactive-svg-visual-${activeSpec.componentId}`}
        className={`my-7 w-full ${className}`}
      >
        <svg
          viewBox={activeSpec.viewBox || '0 0 600 260'}
          className="block h-auto w-full rounded-2xl select-none"
          role="img"
          aria-label={activeSpec.title}
          dangerouslySetInnerHTML={{ __html: renderedInnerSvg }}
        />

        {activeSpec.controls.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            {activeSpec.controls.map((ctrl) => {
              const val = values[ctrl.id] ?? ctrl.defaultValue;
              if (ctrl.type === 'toggle') {
                return (
                  <button
                    key={ctrl.id}
                    type="button"
                    onClick={() =>
                      setValues((prev) => ({
                        ...prev,
                        [ctrl.id]: val >= 0.5 ? 0 : 1,
                      }))
                    }
                    className="rounded-lg border border-ink/15 bg-white px-3 py-1 font-mono text-xs font-semibold text-slate-800 cursor-pointer"
                  >
                    {ctrl.label}: {val >= 0.5 ? 'ON' : 'OFF'}
                  </button>
                );
              }
              return (
                <label
                  key={ctrl.id}
                  className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-slate-700"
                >
                  <span>{ctrl.label}</span>
                  <input
                    type="range"
                    aria-label={ctrl.label}
                    min={ctrl.min}
                    max={ctrl.max}
                    step={ctrl.step}
                    value={val}
                    onChange={(e) =>
                      setValues((prev) => ({
                        ...prev,
                        [ctrl.id]: Number(e.target.value),
                      }))
                    }
                    className="w-28 accent-[#343edb]"
                  />
                  <span className="tabular-nums">
                    {val}
                    {ctrl.unit ? ` ${ctrl.unit}` : ''}
                  </span>
                </label>
              );
            })}
          </div>
        )}

        {activeSpec.caption && (
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            {activeSpec.caption}
          </p>
        )}
      </div>
    );
  }

  return (
    <figure
      data-testid={`interactive-svg-visual-${activeSpec.componentId}`}
      className={`my-6 rounded-3xl border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-lg overflow-hidden ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-zinc-800 bg-zinc-900/70">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#d8ff38]">
            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Interactive SVG Plugin</span>
            <span className="opacity-50">·</span>
            <code className="normal-case">{activeSpec.componentId}</code>
          </div>
          <div className="text-sm sm:text-base font-bold text-white leading-snug">
            {activeSpec.title}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!compact && (
            <span className="hidden sm:inline-block font-mono text-[10px] px-2 py-0.5 rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-400">
              {activeSpec.resourcePath}
            </span>
          )}
          {activeSpec.controls.length > 0 && (
            <button
              type="button"
              onClick={() => setValues(initialValues)}
              title="Reset visual controls"
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 font-mono text-xs font-semibold cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-3 sm:p-4 bg-[#09090b]">
        <svg
          viewBox={activeSpec.viewBox || '0 0 600 260'}
          className={`w-full h-auto block select-none rounded-xl ${
            compact ? 'max-h-56' : 'sm:min-h-[220px]'
          }`}
          role="img"
          aria-label={activeSpec.title}
          dangerouslySetInnerHTML={{ __html: renderedInnerSvg }}
        />
      </div>

      {activeSpec.controls.length > 0 && (
        <div className="px-4 py-3 border-t border-zinc-800 bg-zinc-900/60 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {activeSpec.controls.map((ctrl) => {
            const val = values[ctrl.id] ?? ctrl.defaultValue;
            if (ctrl.type === 'toggle') {
              const isOn = val >= 0.5;
              return (
                <button
                  key={ctrl.id}
                  type="button"
                  onClick={() =>
                    setValues((prev) => ({
                      ...prev,
                      [ctrl.id]: isOn ? 0 : 1,
                    }))
                  }
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl border font-mono text-xs font-bold cursor-pointer transition-colors ${
                    isOn
                      ? 'bg-[#d8ff38]/15 border-[#d8ff38]/50 text-[#d8ff38]'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-300'
                  }`}
                >
                  {ctrl.label}: {isOn ? 'ON' : 'OFF'}
                </button>
              );
            }
            return (
              <div
                key={ctrl.id}
                className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200">
                    <Sliders
                      className="w-3 h-3 text-[#d8ff38]"
                      aria-hidden="true"
                    />
                    <span>{ctrl.label}</span>
                  </span>
                  <span className="font-bold tabular-nums text-[#d8ff38]">
                    {val}
                    {ctrl.unit ? ` ${ctrl.unit}` : ''}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label={ctrl.label}
                  min={ctrl.min}
                  max={ctrl.max}
                  step={ctrl.step}
                  value={val}
                  onChange={(e) =>
                    setValues((prev) => ({
                      ...prev,
                      [ctrl.id]: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#d8ff38]"
                />
              </div>
            );
          })}
        </div>
      )}

      {activeSpec.caption && (
        <figcaption className="px-4 py-2.5 border-t border-zinc-800/80 text-xs text-zinc-400 leading-relaxed">
          {activeSpec.caption}
        </figcaption>
      )}
    </figure>
  );
};

const HybridWidgetBlock: React.FC<{
  widgetId: string;
  widget?: HybridWidget | null;
  params?: Record<string, string>;
}> = ({ widgetId, widget: providedWidget, params }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [fetchedWidget, setFetchedWidget] = useState<HybridWidget | null>(
    () => providedWidget ?? getBuiltinHybridWidget(widgetId)
  );

  useEffect(() => {
    if (providedWidget) {
      setFetchedWidget(providedWidget);
      return;
    }
    const builtin = getBuiltinHybridWidget(widgetId);
    if (builtin) setFetchedWidget(builtin);
    let cancelled = false;
    fetch(`/api/plugins/hybrid-widgets/${encodeURIComponent(widgetId)}`, {
      credentials: 'same-origin',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.widget) setFetchedWidget(data.widget);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [widgetId, providedWidget]);

  const html = useMemo(
    () => (fetchedWidget ? renderHybridWidgetHtml(fetchedWidget, params) : ''),
    [fetchedWidget, params]
  );

  useEffect(() => {
    if (html) {
      hydrateHybridWidgetMath(rootRef.current);
    }
  }, [html]);

  const handleToggleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    handleHybridWidgetInteraction(event.target as HTMLElement, rootRef.current);
  };

  if (!html) return null;

  return (
    <div
      ref={rootRef}
      data-hybrid-widget={widgetId}
      onClick={handleToggleClick}
      className="my-8 hybrid-widget-block"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

export interface ArticleRichBodyRendererProps {
  contentHtml: string;
  preloadedSvgMap?: Readonly<Record<string, SvgVisualComponentResource>>;
  preloadedHybridWidgets?: Readonly<Record<string, HybridWidget>>;
  className?: string;
}

export const ArticleRichBodyRenderer: React.FC<ArticleRichBodyRendererProps> = ({
  contentHtml,
  preloadedSvgMap = {},
  preloadedHybridWidgets = {},
  className = '',
}) => {
  const segments = useMemo(() => {
    const clean = sanitizeCmsHtml(contentHtml || '');

    const normalized = clean.replace(
      /<div[^>]*data-svg-component=["']([a-zA-Z0-9_-]{2,64})["'][^>]*>[\s\S]*?<\/div>/gi,
      (_m, id: string) => `{{svg:${normalizeSvgComponentId(id)}}}`
    );

    const widgetInstances: Array<{
      widgetId: string;
      params?: Record<string, string>;
    }> = [];

    const withWidgetWrappers = normalized.replace(
      /<div\b([^>]*)data-hybrid-widget=["']([a-zA-Z0-9_-]{2,64})["']([^>]*)>[\s\S]*?<\/div>/gi,
      (_m, beforeAttrs: string, id: string, afterAttrs: string) => {
        const combinedAttrs = `${beforeAttrs} ${afterAttrs}`;
        const paramsMatch = combinedAttrs.match(
          /data-widget-params=["']([^"']*)["']/i
        );
        const params = paramsMatch
          ? decodeWidgetParamsAttr(paramsMatch[1])
          : undefined;
        const idx = widgetInstances.length;
        widgetInstances.push({
          widgetId: normalizeHybridWidgetId(id),
          params:
            params && Object.keys(params).length > 0 ? params : undefined,
        });
        return `{{__wref:${idx}}}`;
      }
    );

    const tokenRegex =
      /(?:\{\{\s*(svg|widget)\s*:\s*([a-zA-Z0-9_-]{2,64})\s*\}\}|\[\s*(svg|widget)\s*:\s*([a-zA-Z0-9_-]{2,64})\s*\]|\{\{__wref:(\d+)\}\})/g;
    const parts: Array<
      | { kind: 'html'; html: string }
      | { kind: 'svg'; componentId: string }
      | { kind: 'widget'; widgetId: string; params?: Record<string, string> }
    > = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = tokenRegex.exec(withWidgetWrappers)) !== null) {
      if (match.index > lastIndex) {
        parts.push({
          kind: 'html',
          html: withWidgetWrappers.slice(lastIndex, match.index),
        });
      }
      if (match[5] !== undefined) {
        const inst = widgetInstances[Number(match[5])];
        if (inst) {
          parts.push({
            kind: 'widget',
            widgetId: inst.widgetId,
            params: inst.params,
          });
        }
      } else {
        const kind = (match[1] || match[3] || 'svg').toLowerCase();
        const rawId = match[2] || match[4] || '';
        if (kind === 'widget') {
          parts.push({
            kind: 'widget',
            widgetId: normalizeHybridWidgetId(rawId),
          });
        } else {
          parts.push({
            kind: 'svg',
            componentId: normalizeSvgComponentId(rawId),
          });
        }
      }
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < withWidgetWrappers.length) {
      parts.push({ kind: 'html', html: withWidgetWrappers.slice(lastIndex) });
    }

    return parts;
  }, [contentHtml]);

  return (
    <div className={`medium-prose ${className}`}>
      {segments.map((seg, idx) =>
        seg.kind === 'svg' ? (
          <InteractiveSvgVisualRenderer
            key={`svg-${seg.componentId}-${idx}`}
            componentId={seg.componentId}
            spec={preloadedSvgMap[seg.componentId] ?? null}
            plain
          />
        ) : seg.kind === 'widget' ? (
          <HybridWidgetBlock
            key={`widget-${seg.widgetId}-${idx}`}
            widgetId={seg.widgetId}
            widget={preloadedHybridWidgets[seg.widgetId] ?? null}
            params={seg.params}
          />
        ) : (
          <div
            key={`html-${idx}`}
            dangerouslySetInnerHTML={{ __html: seg.html }}
          />
        )
      )}
    </div>
  );
};
