import React, { useCallback, useEffect, useState } from 'react';
import {
  Copy,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  SvgVisualComponentResource,
  SvgVisualControlSpec,
} from '../../shared/cmsPluginContracts';
import { InteractiveSvgVisualRenderer } from '../../shared/components/cms/InteractiveSvgVisualRenderer';
import { cmsApiClient } from '../../services/cmsApiClient';

const STARTER_SVG_TEMPLATE = `<rect x="20" y="20" width="560" height="220" rx="16" fill="#18181b" stroke="#27272a"/>
<circle cx="300" cy="130" r="{{expr:30 + radius * 1.4}}" fill="#d8ff38" fill-opacity="0.22" stroke="#d8ff38" stroke-width="2.5"/>
<text x="300" y="135" text-anchor="middle" fill="#ffffff" font-size="14" font-family="monospace">Radius={{radius}}</text>`;

const STARTER_CONTROLS: SvgVisualControlSpec[] = [
  {
    id: 'radius',
    label: 'Signal Radius',
    type: 'slider',
    min: 5,
    max: 55,
    step: 1,
    defaultValue: 24,
    unit: 'px',
  },
];

export const AdminSvgPluginsPanel: React.FC = () => {
  const [components, setComponents] = useState<SvgVisualComponentResource[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [componentId, setComponentId] = useState('custom-signal-ring');
  const [title, setTitle] = useState('Custom Signal Radius Diagram');
  const [category, setCategory] = useState('ai-systems');
  const [viewBox, setViewBox] = useState('0 0 600 260');
  const [svgTemplate, setSvgTemplate] = useState(STARTER_SVG_TEMPLATE);
  const [controlsJson, setControlsJson] = useState(
    JSON.stringify(STARTER_CONTROLS, null, 2)
  );
  const [caption, setCaption] = useState(
    'Interactive GPTX.VIP diagram with safe {{expr:...}} binding.'
  );

  const loadComponents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await cmsApiClient.listSvgComponents();
      setComponents(res.components);
      if (res.components.length > 0 && !selectedId) {
        const first = res.components[0];
        selectForEdit(first);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load SVG visuals'
      );
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadComponents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectForEdit = (comp: SvgVisualComponentResource) => {
    setSelectedId(comp.componentId);
    setComponentId(comp.componentId);
    setTitle(comp.title);
    setCategory(comp.category);
    setViewBox(comp.viewBox);
    setSvgTemplate(comp.svgTemplate);
    setControlsJson(JSON.stringify(comp.controls, null, 2));
    setCaption(comp.caption);
  };

  const startNew = () => {
    setSelectedId(null);
    setComponentId('new-interactive-diagram');
    setTitle('New Interactive SVG Visual');
    setCategory('engineering');
    setViewBox('0 0 600 260');
    setSvgTemplate(STARTER_SVG_TEMPLATE);
    setControlsJson(JSON.stringify(STARTER_CONTROLS, null, 2));
    setCaption('');
  };

  const parsedControls = (() => {
    try {
      const val = JSON.parse(controlsJson);
      return Array.isArray(val) ? (val as SvgVisualControlSpec[]) : [];
    } catch {
      return [];
    }
  })();

  const previewSpec: SvgVisualComponentResource = {
    id: componentId,
    pluginName: 'interactive-svg-visuals',
    componentId,
    resourcePath: `/plugins/interactive-svg-visuals/resources/${componentId}.json`,
    title: title || 'Preview SVG',
    description: '',
    category,
    viewBox,
    svgTemplate,
    controls: parsedControls,
    caption,
    tags: [],
    sourceType: 'admin_ui',
    createdBy: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    let controls: SvgVisualControlSpec[] = [];
    try {
      const parsed = JSON.parse(controlsJson);
      if (!Array.isArray(parsed)) throw new Error('Controls must be JSON array');
      controls = parsed as SvgVisualControlSpec[];
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Invalid Controls JSON'
      );
      return;
    }

    setSaving(true);
    try {
      const saved = await cmsApiClient.upsertSvgComponent({
        pluginName: 'interactive-svg-visuals',
        componentId,
        title,
        category,
        viewBox,
        svgTemplate,
        controls,
        caption,
      });
      setComponents((prev) => {
        const exists = prev.some((c) => c.componentId === saved.componentId);
        return exists
          ? prev.map((c) => (c.componentId === saved.componentId ? saved : c))
          : [saved, ...prev];
      });
      selectForEdit(saved);
      toast.success(`Saved SVG Visual {{svg:${saved.componentId}}}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save SVG');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (comp: SvgVisualComponentResource) => {
    try {
      await cmsApiClient.deleteSvgComponent(comp.componentId);
      setComponents((prev) =>
        prev.filter((c) => c.componentId !== comp.componentId)
      );
      toast.success(`Removed custom SVG ${comp.componentId}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Built-in resources cannot be deleted'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#d8ff38]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Interactive SVG Visuals Warehouse</span>
          </div>
          <h2 className="mt-1 text-xl font-bold text-white">
            Parametric SVG Visuals Studio ({components.length})
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={startNew}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#d8ff38] px-3.5 text-xs font-bold text-black cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New SVG Visual</span>
          </button>
          <button
            type="button"
            onClick={() => void loadComponents()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-zinc-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading SVG Visual components…
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <div className="xl:col-span-2 space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
            {components.map((comp) => (
              <div
                key={comp.componentId}
                onClick={() => selectForEdit(comp)}
                className={`rounded-2xl border p-4 transition-colors cursor-pointer ${
                  selectedId === comp.componentId
                    ? 'border-[#d8ff38] bg-[#d8ff38]/10'
                    : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">
                      {comp.title}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-[#d8ff38]">
                      {`{{svg:${comp.componentId}}}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void navigator.clipboard.writeText(
                          `{{svg:${comp.componentId}}}`
                        );
                        toast.success(`Copied {{svg:${comp.componentId}}}`);
                      }}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
                      title="Copy shortcode"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {comp.sourceType !== 'plugin_builtin' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDelete(comp);
                        }}
                        className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-[10px] text-zinc-400">
                  <span>{comp.category}</span>
                  <span>·</span>
                  <span>{comp.controls.length} controls</span>
                  <span>·</span>
                  <span>{comp.sourceType}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="xl:col-span-3 space-y-6">
            <InteractiveSvgVisualRenderer
              componentId={componentId}
              spec={previewSpec}
              compact
            />

            <form
              onSubmit={handleSave}
              className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Component ID
                  </span>
                  <input
                    type="text"
                    value={componentId}
                    onChange={(e) => setComponentId(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Title
                  </span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Category
                  </span>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    ViewBox
                  </span>
                  <input
                    type="text"
                    value={viewBox}
                    onChange={(e) => setViewBox(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-white"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Inner SVG Template (supports {'{{var}}'} &amp; {'{{expr:...}}'})
                </span>
                <textarea
                  rows={5}
                  value={svgTemplate}
                  onChange={(e) => setSvgTemplate(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Controls JSON
                </span>
                <textarea
                  rows={4}
                  value={controlsJson}
                  onChange={(e) => setControlsJson(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Caption
                </span>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                />
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#d8ff38] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e5ff6e] cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>Save SVG Component</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
