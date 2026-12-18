import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Blocks,
  Copy,
  FlaskConical,
  HelpCircle,
  Loader2,
  RefreshCw,
  Save,
  Sigma,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  renderHybridWidgetHtml,
  type HybridWidget,
  type HybridWidgetCategory,
} from '../../shared/cmsPluginContracts';
import {
  handleHybridWidgetInteraction,
  hydrateHybridWidgetMath,
} from '../../shared/components/cms/hybridWidgetRuntime';
import { cmsApiClient } from '../../services/cmsApiClient';

type AuthorMode = 'raw' | 'equation' | 'experiment' | 'quiz-svg';

export const AdminHybridWidgetsPanel: React.FC = () => {
  const [widgets, setWidgets] = useState<HybridWidget[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [authorMode, setAuthorMode] = useState<AuthorMode>('raw');

  // Raw HTML/SVG mode
  const [widgetId, setWidgetId] = useState('custom-callout-card');
  const [name, setName] = useState('Custom Architecture Callout');
  const [category, setCategory] = useState<HybridWidgetCategory>('panel');
  const [description, setDescription] = useState('');
  const [htmlMarkup, setHtmlMarkup] = useState(
    `<div class="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 text-zinc-100"><div class="text-xs font-mono uppercase tracking-wider text-[#d8ff38]">{{badge}}</div><div class="mt-1 text-base font-bold">{{headline}}</div><p class="mt-2 text-xs text-zinc-300">{{body}}</p></div>`
  );
  const [defaultsJson, setDefaultsJson] = useState(
    JSON.stringify(
      {
        badge: 'GPTX.VIP BRIEF',
        headline: 'Zero-Trust Agent Orchestration',
        body: 'Scoped MCP keys isolate autonomous tool execution.',
      },
      null,
      2
    )
  );

  // Educational equation builder
  const [eqTitle, setEqTitle] = useState('Ornstein-Uhlenbeck Spread Mean Reversion');
  const [eqLatex, setEqLatex] = useState('dX_t = \\theta (\\mu - X_t)\\,dt + \\sigma\\,dW_t');
  const [eqIntuition, setEqIntuition] = useState(
    'Models continuous-time mean reversion speed theta toward equilibrium mu.'
  );

  // Educational experiment builder
  const [expTitle, setExpTitle] = useState('MCP Latency & Token Budget Benchmark');
  const [expObjective, setExpObjective] = useState(
    'Measure p95 latency and token cost across deterministic tool calls.'
  );
  const [expLatex, setExpLatex] = useState('L_{p95} = T_{auth} + T_{d1} + T_{serialize}');

  // Educational SVG MCQ quiz builder
  const [quizPrompt, setQuizPrompt] = useState(
    'Which SVG topology depicts zero-trust scoped MCP delegation?'
  );
  const [quizOptALabel, setQuizOptALabel] = useState('Direct Root DB Key');
  const [quizOptBLabel, setQuizOptBLabel] = useState('Scoped MCP Key -> Policy Guard -> D1');

  const previewRef = useRef<HTMLDivElement | null>(null);

  const loadWidgets = useCallback(async () => {
    setLoading(true);
    try {
      const list = await cmsApiClient.listHybridWidgets();
      setWidgets(list);
      if (list.length > 0 && !selectedId) {
        selectWidget(list[0]);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load hybrid widgets'
      );
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadWidgets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectWidget = (w: HybridWidget) => {
    setSelectedId(w.widgetId);
    setAuthorMode('raw');
    setWidgetId(w.widgetId);
    setName(w.name);
    setCategory(w.category);
    setDescription(w.description);
    setHtmlMarkup(w.htmlMarkup);
    setDefaultsJson(JSON.stringify(w.defaultValues, null, 2));
  };

  const renderedPreviewHtml = useMemo(() => {
    let defaults: Record<string, string> = {};
    try {
      const parsed = JSON.parse(defaultsJson);
      if (parsed && typeof parsed === 'object') {
        defaults = parsed as Record<string, string>;
      }
    } catch {
      defaults = {};
    }
    return renderHybridWidgetHtml(
      {
        htmlMarkup,
        defaultValues: defaults,
      },
      undefined
    );
  }, [defaultsJson, htmlMarkup]);

  useEffect(() => {
    hydrateHybridWidgetMath(previewRef.current);
  }, [renderedPreviewHtml]);

  const handleSaveRaw = async (e: React.FormEvent) => {
    e.preventDefault();
    let defaults: Record<string, string> = {};
    try {
      const parsed = JSON.parse(defaultsJson);
      if (parsed && typeof parsed === 'object') {
        defaults = Object.fromEntries(
          Object.entries(parsed).map(([k, v]) => [k, String(v)])
        );
      }
    } catch {
      toast.error('Default values must be valid JSON');
      return;
    }

    setSaving(true);
    try {
      const saved = await cmsApiClient.upsertHybridWidget({
        widgetId,
        name,
        description,
        category,
        htmlMarkup,
        defaultValues: defaults,
      });
      setWidgets((prev) => {
        const exists = prev.some((w) => w.widgetId === saved.widgetId);
        return exists
          ? prev.map((w) => (w.widgetId === saved.widgetId ? saved : w))
          : [saved, ...prev];
      });
      selectWidget(saved);
      toast.success(`Saved Hybrid Widget {{widget:${saved.widgetId}}}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save hybrid widget'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateEducational = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let payload: Record<string, unknown>;
      if (authorMode === 'equation') {
        payload = {
          kind: 'equation',
          widgetId,
          name: name || eqTitle,
          domain: 'Quantitative & Systems',
          title: eqTitle,
          latex: eqLatex,
          intuition: eqIntuition,
        };
      } else if (authorMode === 'experiment') {
        payload = {
          kind: 'experiment',
          widgetId,
          name: name || expTitle,
          level: 'Production Benchmark',
          title: expTitle,
          objective: expObjective,
          governingLatex: expLatex,
          apparatus: ['Cloudflare Worker', 'D1 SQLite Edge', 'MCP Bearer Auth'],
          procedureSteps: [
            'Send authenticated JSON-RPC call to /mcp',
            'Record D1 query timings and response size',
            'Verify audit log and security headers',
          ],
        };
      } else {
        payload = {
          kind: 'quiz-svg',
          widgetId,
          name: name || 'Visual Architecture Check',
          topicBadge: 'GPTX.VIP Interactive Check',
          questionPrompt: quizPrompt,
          options: [
            {
              label: quizOptALabel,
              svgMarkup: `<svg viewBox="0 0 220 72" class="w-full h-auto"><rect x="8" y="16" width="84" height="40" rx="8" fill="#1f2937" stroke="#f43f5e"/><text x="50" y="40" text-anchor="middle" fill="#fda4af" font-size="10">Agent</text><line x1="94" y1="36" x2="128" y2="36" stroke="#f43f5e" stroke-width="2"/><rect x="130" y="16" width="82" height="40" rx="8" fill="#1f2937" stroke="#f43f5e"/><text x="171" y="40" text-anchor="middle" fill="#fda4af" font-size="10">Root DB</text></svg>`,
              explanation: 'Direct root keys bypass scope & origin controls.',
            },
            {
              label: quizOptBLabel,
              svgMarkup: `<svg viewBox="0 0 220 72" class="w-full h-auto"><rect x="6" y="18" width="54" height="36" rx="8" fill="#18181b" stroke="#d8ff38"/><text x="33" y="40" text-anchor="middle" fill="#d8ff38" font-size="9">Agent</text><rect x="82" y="18" width="56" height="36" rx="8" fill="#18181b" stroke="#34d399"/><text x="110" y="40" text-anchor="middle" fill="#6ee7b7" font-size="9">Policy</text><rect x="158" y="18" width="54" height="36" rx="8" fill="#18181b" stroke="#38bdf8"/><text x="185" y="40" text-anchor="middle" fill="#7dd3fc" font-size="9">D1</text></svg>`,
              explanation: 'Correct — Policy Guard verifies MCP scopes before hitting D1.',
            },
          ],
          correctIndex: 1,
        };
      }

      const saved = await cmsApiClient.createEducationalWidget(payload);
      setWidgets((prev) => [
        saved,
        ...prev.filter((w) => w.widgetId !== saved.widgetId),
      ]);
      selectWidget(saved);
      toast.success(`Generated {{widget:${saved.widgetId}}}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to build widget'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#d8ff38]">
            <Blocks className="h-3.5 w-3.5" />
            <span>Hybrid Widgets Warehouse (KaTeX + SVG + Interactive)</span>
          </div>
          <h2 className="mt-1 text-xl font-bold text-white">
            Hybrid Widgets Studio ({widgets.length})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['raw', 'Raw HTML/SVG', Blocks],
              ['equation', 'Equation Card', Sigma],
              ['experiment', 'Lab Protocol', FlaskConical],
              ['quiz-svg', 'Visual MCQ', HelpCircle],
            ] as Array<[AuthorMode, string, React.ElementType]>
          ).map(([mode, label, Icon]) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                setAuthorMode(mode);
                if (mode !== 'raw') {
                  setWidgetId(`${mode}-demo-${Date.now().toString(36).slice(-4)}`);
                }
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold cursor-pointer ${
                authorMode === mode
                  ? 'bg-[#d8ff38] text-black'
                  : 'border border-zinc-700 bg-zinc-950 text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadWidgets()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-zinc-200 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-zinc-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading Hybrid Widgets…
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <div className="xl:col-span-2 space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
            {widgets.map((w) => (
              <div
                key={w.widgetId}
                onClick={() => selectWidget(w)}
                className={`rounded-2xl border p-4 cursor-pointer transition-colors ${
                  selectedId === w.widgetId
                    ? 'border-[#d8ff38] bg-[#d8ff38]/10'
                    : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">{w.name}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-[#d8ff38]">
                      {`{{widget:${w.widgetId}}}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void navigator.clipboard.writeText(
                          `{{widget:${w.widgetId}}}`
                        );
                        toast.success(`Copied {{widget:${w.widgetId}}}`);
                      }}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {w.sourceType !== 'app_builtin' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void cmsApiClient
                            .deleteHybridWidget(w.widgetId)
                            .then(() =>
                              setWidgets((prev) =>
                                prev.filter((item) => item.widgetId !== w.widgetId)
                              )
                            )
                            .catch((err) =>
                              toast.error(
                                err instanceof Error ? err.message : 'Delete failed'
                              )
                            );
                        }}
                        className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-1 text-[10px] text-zinc-400">
                  {w.category} · {w.sourceType}
                </div>
              </div>
            ))}
          </div>

          <div className="xl:col-span-3 space-y-6">
            <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-2">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Interactive Widget Live Preview (click tabs / checkboxes / quiz options)
              </div>
              <div
                ref={previewRef}
                onClick={(e) =>
                  handleHybridWidgetInteraction(
                    e.target as HTMLElement,
                    previewRef.current
                  )
                }
                dangerouslySetInnerHTML={{ __html: renderedPreviewHtml }}
              />
            </div>

            {authorMode === 'raw' ? (
              <form
                onSubmit={handleSaveRaw}
                className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={widgetId}
                    onChange={(e) => setWidgetId(e.target.value)}
                    placeholder="widget-id"
                    className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-white"
                  />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Widget Name"
                    className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                  />
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as HybridWidgetCategory)
                    }
                    className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                  >
                    {(
                      [
                        'panel',
                        'banner',
                        'checklist',
                        'callout',
                        'stat',
                        'ornament',
                        'equation',
                        'experiment',
                        'quiz-svg',
                      ] as HybridWidgetCategory[]
                    ).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  rows={6}
                  value={htmlMarkup}
                  onChange={(e) => setHtmlMarkup(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs text-white"
                />

                <textarea
                  rows={3}
                  value={defaultsJson}
                  onChange={(e) => setDefaultsJson(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs text-white"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#d8ff38] px-5 text-xs font-bold uppercase tracking-wider text-black cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save Hybrid Widget</span>
                  </button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={handleCreateEducational}
                className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={widgetId}
                    onChange={(e) => setWidgetId(e.target.value)}
                    placeholder="widget-id"
                    className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-white"
                  />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Widget display name"
                    className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                  />
                </div>

                {authorMode === 'equation' ? (
                  <>
                    <input
                      type="text"
                      value={eqTitle}
                      onChange={(e) => setEqTitle(e.target.value)}
                      placeholder="Equation Card Title"
                      className="min-h-[40px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={eqLatex}
                      onChange={(e) => setEqLatex(e.target.value)}
                      placeholder="LaTeX expression"
                      className="min-h-[40px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-white"
                    />
                    <textarea
                      rows={2}
                      value={eqIntuition}
                      onChange={(e) => setEqIntuition(e.target.value)}
                      placeholder="Physical / quantitative intuition"
                      className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-xs text-white"
                    />
                  </>
                ) : authorMode === 'experiment' ? (
                  <>
                    <input
                      type="text"
                      value={expTitle}
                      onChange={(e) => setExpTitle(e.target.value)}
                      placeholder="Experiment / Protocol Title"
                      className="min-h-[40px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                    />
                    <textarea
                      rows={2}
                      value={expObjective}
                      onChange={(e) => setExpObjective(e.target.value)}
                      placeholder="Objective"
                      className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={expLatex}
                      onChange={(e) => setExpLatex(e.target.value)}
                      placeholder="Governing LaTeX formula"
                      className="min-h-[40px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-white"
                    />
                  </>
                ) : (
                  <>
                    <input
                      type="text"
                      value={quizPrompt}
                      onChange={(e) => setQuizPrompt(e.target.value)}
                      placeholder="Question prompt"
                      className="min-h-[40px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        value={quizOptALabel}
                        onChange={(e) => setQuizOptALabel(e.target.value)}
                        placeholder="Option A label"
                        className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={quizOptBLabel}
                        onChange={(e) => setQuizOptBLabel(e.target.value)}
                        placeholder="Option B (Correct) label"
                        className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                      />
                    </div>
                  </>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#d8ff38] px-5 text-xs font-bold uppercase tracking-wider text-black cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Generate Interactive Widget</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
