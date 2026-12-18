import React, { useCallback, useEffect, useState } from 'react';
import {
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Sliders,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  CmsPluginSettingFieldSpec,
  CmsPluginSettingsDto,
} from '../../shared/cmsPluginContracts';
import { cmsApiClient } from '../../services/cmsApiClient';

export const AdminPluginSettingsPanel: React.FC = () => {
  const [plugins, setPlugins] = useState<CmsPluginSettingsDto[]>([]);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [draftEnabled, setDraftEnabled] = useState(true);
  const [draftValues, setDraftValues] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const hydrateDraft = useCallback((plugin: CmsPluginSettingsDto | undefined) => {
    if (!plugin) return;
    setSelectedName(plugin.pluginName);
    setDraftEnabled(plugin.enabled);
    setDraftValues({ ...plugin.defaultSettings, ...plugin.settings });
  }, []);

  const loadPlugins = useCallback(async () => {
    setLoading(true);
    try {
      const list = await cmsApiClient.listPluginSettings();
      setPlugins(list);
      const target =
        list.find((p) => p.pluginName === selectedName) ?? list[0];
      hydrateDraft(target);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load plugin settings'
      );
    } finally {
      setLoading(false);
    }
  }, [hydrateDraft, selectedName]);

  useEffect(() => {
    void loadPlugins();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activePlugin =
    plugins.find((p) => p.pluginName === selectedName) ?? null;

  const handleSave = async () => {
    if (!activePlugin) return;
    setSaving(true);
    try {
      const updated = await cmsApiClient.savePluginSettings(
        activePlugin.pluginName,
        {
          enabled: draftEnabled,
          settings: draftValues,
          merge: false,
        }
      );
      setPlugins((prev) =>
        prev.map((p) =>
          p.pluginName === updated.pluginName ? updated : p
        )
      );
      hydrateDraft(updated);
      toast.success(`Saved settings for ${updated.displayName}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save plugin settings'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!activePlugin) return;
    setSaving(true);
    try {
      const updated = await cmsApiClient.resetPluginSettings(
        activePlugin.pluginName
      );
      if (updated) {
        setPlugins((prev) =>
          prev.map((p) =>
            p.pluginName === updated.pluginName ? updated : p
          )
        );
        hydrateDraft(updated);
      }
      toast.success(`Restored defaults for ${activePlugin.displayName}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to reset plugin settings'
      );
    } finally {
      setSaving(false);
    }
  };

  const updateField = (key: string, value: unknown) => {
    setDraftValues((prev) => ({ ...prev, [key]: value }));
  };

  const renderSchemaField = (field: CmsPluginSettingFieldSpec) => {
    const val = draftValues[field.key] ?? field.defaultValue;

    if (field.type === 'boolean') {
      return (
        <label
          key={field.key}
          className="flex items-start justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 cursor-pointer"
        >
          <div className="space-y-1">
            <div className="text-xs font-bold text-white">{field.label}</div>
            {field.description && (
              <div className="text-[11px] text-zinc-400">
                {field.description}
              </div>
            )}
          </div>
          <input
            type="checkbox"
            checked={Boolean(val)}
            onChange={(e) => updateField(field.key, e.target.checked)}
            className="mt-1 h-4 w-4 accent-[#d8ff38]"
          />
        </label>
      );
    }

    if (field.type === 'select') {
      return (
        <label key={field.key} className="block space-y-1.5">
          <span className="text-xs font-bold text-white">{field.label}</span>
          {field.description && (
            <span className="block text-[11px] text-zinc-400">
              {field.description}
            </span>
          )}
          <select
            value={String(val ?? '')}
            onChange={(e) => updateField(field.key, e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white focus:border-[#d8ff38] focus:outline-none"
          >
            {(field.options ?? []).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      );
    }

    if (field.type === 'number') {
      return (
        <label key={field.key} className="block space-y-1.5">
          <span className="text-xs font-bold text-white">{field.label}</span>
          {field.description && (
            <span className="block text-[11px] text-zinc-400">
              {field.description}
            </span>
          )}
          <input
            type="number"
            min={field.min}
            max={field.max}
            step={field.step ?? 1}
            value={Number(val ?? 0)}
            onChange={(e) => updateField(field.key, Number(e.target.value))}
            className="min-h-[42px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white focus:border-[#d8ff38] focus:outline-none"
          />
        </label>
      );
    }

    if (field.type === 'textarea') {
      return (
        <label key={field.key} className="block space-y-1.5">
          <span className="text-xs font-bold text-white">{field.label}</span>
          {field.description && (
            <span className="block text-[11px] text-zinc-400">
              {field.description}
            </span>
          )}
          <textarea
            rows={4}
            value={String(val ?? '')}
            onChange={(e) => updateField(field.key, e.target.value)}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs text-white focus:border-[#d8ff38] focus:outline-none"
          />
        </label>
      );
    }

    if (field.type === 'string_array') {
      const strVal = Array.isArray(val) ? val.join(', ') : String(val ?? '');
      return (
        <label key={field.key} className="block space-y-1.5">
          <span className="text-xs font-bold text-white">{field.label}</span>
          {field.description && (
            <span className="block text-[11px] text-zinc-400">
              {field.description}
            </span>
          )}
          <input
            type="text"
            value={strVal}
            onChange={(e) =>
              updateField(
                field.key,
                e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              )
            }
            placeholder="Comma-separated values"
            className="min-h-[42px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white focus:border-[#d8ff38] focus:outline-none"
          />
        </label>
      );
    }

    if (field.type === 'json' || field.type === 'color_triplet') {
      const jsonText =
        typeof val === 'string' ? val : JSON.stringify(val ?? {}, null, 2);
      return (
        <label key={field.key} className="block space-y-1.5">
          <span className="text-xs font-bold text-white">{field.label}</span>
          {field.description && (
            <span className="block text-[11px] text-zinc-400">
              {field.description}
            </span>
          )}
          <textarea
            rows={4}
            value={jsonText}
            onChange={(e) => {
              try {
                updateField(field.key, JSON.parse(e.target.value));
              } catch {
                updateField(field.key, e.target.value);
              }
            }}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs text-white focus:border-[#d8ff38] focus:outline-none"
          />
        </label>
      );
    }

    return (
      <label key={field.key} className="block space-y-1.5">
        <span className="text-xs font-bold text-white">{field.label}</span>
        {field.description && (
          <span className="block text-[11px] text-zinc-400">
            {field.description}
          </span>
        )}
        <input
          type={field.type === 'color' ? 'color' : 'text'}
          value={String(val ?? '')}
          onChange={(e) => updateField(field.key, e.target.value)}
          className="min-h-[42px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white focus:border-[#d8ff38] focus:outline-none"
        />
      </label>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#d8ff38]">
            <Sliders className="h-3.5 w-3.5" />
            <span>Universal Plugin Registry</span>
          </div>
          <h2 className="mt-1 text-xl font-bold text-white">
            Installed CMS Plugins &amp; Runtime Settings
          </h2>
        </div>
        <button
          type="button"
          onClick={() => void loadPlugins()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-zinc-300 hover:bg-zinc-800 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Reload Registry</span>
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-zinc-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading CMS plugins…
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          <div className="space-y-2.5">
            {plugins.map((plugin) => {
              const selected = plugin.pluginName === activePlugin?.pluginName;
              return (
                <button
                  key={plugin.pluginName}
                  type="button"
                  onClick={() => hydrateDraft(plugin)}
                  className={`w-full rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#d8ff38] bg-[#d8ff38]/10 text-white'
                      : 'border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">{plugin.displayName}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        plugin.enabled
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {plugin.enabled ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-zinc-400">
                    {plugin.pluginName} · v{plugin.version}
                  </div>
                </button>
              );
            })}
          </div>

          {activePlugin && (
            <div className="lg:col-span-3 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800 pb-5">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-white">
                    {activePlugin.displayName}
                  </h3>
                  <p className="text-xs text-zinc-400">{activePlugin.description}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {activePlugin.capabilities.map((cap) => (
                      <span
                        key={cap}
                        className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[10px] text-[#d8ff38]"
                      >
                        {cap}
                      </span>
                    ))}
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-xs font-bold text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftEnabled}
                    onChange={(e) => setDraftEnabled(e.target.checked)}
                    className="accent-[#d8ff38]"
                  />
                  <span>Plugin Enabled</span>
                </label>
              </div>

              {activePlugin.settingsSchema.length === 0 ? (
                <p className="text-xs text-zinc-400">
                  This plugin exposes no configurable schema fields.
                </p>
              ) : (
                <div className="space-y-4">
                  {activePlugin.settingsSchema.map((field) =>
                    renderSchemaField(field)
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleReset()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Defaults</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#d8ff38] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e5ff6e] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>Save Plugin Settings</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
