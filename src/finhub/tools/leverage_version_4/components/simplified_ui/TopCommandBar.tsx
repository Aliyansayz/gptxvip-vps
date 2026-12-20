import React, { useState, useEffect } from 'react';
import { Globe, Layers, MonitorPlay, PanelRightClose, PanelRightOpen, Sparkles, Info, Bookmark } from 'lucide-react';
import { StatusBadge, SystemButton } from '../../../../../components/designSystem';
import { useIndicatorsConfig } from '../../stores/indicators_store';
import { ToolTab } from '../lab/LabNavigation';
import { activeClassicSystems } from '../../functions/api/classicSystem/classicsystemController';
import { TradingSessionState } from '../../functions/api/indicators/integral/tradingSession';
import { STARTER_STRATEGY_PRESETS, StarterPreset } from './resolveSimulatorConfig';
import { IndicatorAndTradePreset } from '../lab/CollapsiblePresetMenu';
import { toast } from 'sonner';

interface TopCommandBarProps {
  activeTab: ToolTab;
  onTabChange: (tab: ToolTab) => void;
  currentSessionState: TradingSessionState | null;
  isParallelModeActive?: boolean;
  onToggleParallelMode?: () => void;
}

const QUICK_ASSETS = [
  'Gold',
  'Silver',
  'Oil',
  'Nasdaq100',
  'EURUSD',
  'GBPJPY',
  'USDJPY',
  'EURJPY',
  'AUDUSD',
  'USDCAD',
  'EURCAD',
  'Anonymous',
];

const QUICK_TIMEFRAMES = ['1s', '2s', '3s', '5s', '1m', '5m', '1h'];

export const TopCommandBar: React.FC<TopCommandBarProps> = ({
  activeTab,
  onTabChange,
  currentSessionState,
  isParallelModeActive,
  onToggleParallelMode,
}) => {
  const {
    dataSettings,
    setDataSettings,
    tradingConfig,
    setTradingConfig,
    setIndicatorSettings,
    uiMode,
    setUIMode,
    inspectorOpen,
    setInspectorOpen,
    setActivePillar,
  } = useIndicatorsConfig();

  const [presetsOpen, setPresetsOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [userPresets, setUserPresets] = useState<IndicatorAndTradePreset[]>([]);

  useEffect(() => {
    const load = () => {
      try {
        const raw =
          sessionStorage.getItem('leveragetrading_v4_presets') ??
          sessionStorage.getItem('leveragetrading_v3_presets');
        setUserPresets(raw ? JSON.parse(raw) : []);
      } catch {
        setUserPresets([]);
      }
    };
    load();
    window.addEventListener('leveragetrading:presets:updated', load);
    return () => window.removeEventListener('leveragetrading:presets:updated', load);
  }, []);

  const applyStarterPreset = (preset: StarterPreset) => {
    setDataSettings((prev) => ({
      ...prev,
      asset: preset.asset,
      timeframe: preset.timeframe,
      simulationMode: `${preset.asset}_${preset.timeframe}`,
    }));
    setTradingConfig((prev) => ({
      ...prev,
      ...preset.tradingPatch,
    }));
    onTabChange(preset.systemTab);
    setPresetsOpen(false);
    toast.success(`Applied "${preset.name}"`, {
      description: `${preset.asset} · ${preset.timeframe}`,
    });
  };

  const applyUserPreset = (preset: IndicatorAndTradePreset) => {
    setIndicatorSettings(preset.config.indicators);
    setTradingConfig(preset.config.tradeControl);
    setPresetsOpen(false);
    toast.success(`Loaded preset "${preset.name}"`);
  };

  const sessionBadgeStatus = !currentSessionState
    ? 'neutral'
    : currentSessionState.isWeekend
      ? 'warning'
      : currentSessionState.isOverlap
        ? 'success'
        : currentSessionState.sessionCount > 0
          ? 'info'
          : 'neutral';

  const systemMode = tradingConfig.activeSystemMode || 'classic';

  return (
    <header className="relative z-30 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/95 px-3 py-2 shrink-0">
      {/* Left: Brand + Asset/TF + Strategy + Session */}
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <div className="flex items-center gap-1.5 pr-2 border-r border-zinc-800">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 px-2 py-1 text-[11px] font-black uppercase tracking-wider text-cyan-300">
            <Sparkles className="w-3 h-3" />
            Leverage v4
          </span>
          <button
            type="button"
            onClick={() => setInfoOpen((v) => !v)}
            aria-label="Engine information"
            className="p-1 text-zinc-400 hover:text-cyan-300 rounded transition-colors"
            title="About Leverage Trading v4"
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Asset & Timeframe Quick Controls */}
        <div className="flex items-center gap-1 bg-zinc-900/90 border border-zinc-800 rounded-md p-0.5">
          <select
            aria-label="Select asset"
            value={dataSettings.asset as string}
            onChange={(e) => {
              const asset = e.target.value;
              setDataSettings((p) => ({
                ...p,
                asset,
                simulationMode: `${asset}_${p.timeframe}`,
              }));
            }}
            className="bg-transparent text-xs font-semibold text-zinc-100 px-2 py-1 rounded focus:outline-none cursor-pointer"
          >
            {QUICK_ASSETS.map((a) => (
              <option key={a} value={a} className="bg-zinc-900 text-zinc-100">
                {a}
              </option>
            ))}
          </select>
          <span className="text-zinc-700">/</span>
          <select
            aria-label="Select timeframe"
            value={dataSettings.timeframe}
            onChange={(e) => {
              const timeframe = e.target.value;
              setDataSettings((p) => ({
                ...p,
                timeframe,
                simulationMode: `${p.asset}_${timeframe}`,
              }));
            }}
            className="bg-transparent text-xs font-mono text-cyan-300 px-1.5 py-1 rounded focus:outline-none cursor-pointer"
          >
            {QUICK_TIMEFRAMES.map((tf) => (
              <option key={tf} value={tf} className="bg-zinc-900 text-zinc-100">
                {tf}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setActivePillar('execution');
              setInspectorOpen(true);
            }}
            className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-zinc-800 text-zinc-300 hover:text-cyan-300 transition-colors"
            title="Configure data source (Sim / Live / CSV)"
          >
            {dataSettings.dataSourceType === 'live'
              ? 'LIVE'
              : dataSettings.dataSourceType === 'csv'
                ? 'CSV'
                : 'SIM'}
          </button>
        </div>

        {/* Strategy Mode & System Pill */}
        <div className="flex items-center gap-1 bg-zinc-900/90 border border-zinc-800 rounded-md p-0.5">
          <Layers className="w-3.5 h-3.5 text-cyan-400 ml-1.5 shrink-0" />
          <select
            aria-label="Core trading mode"
            value={systemMode}
            onChange={(e) => {
              const mode = e.target.value as 'classic' | 'conjunction' | 'disjunction';
              setTradingConfig((prev) => ({ ...prev, activeSystemMode: mode }));
              if (mode === 'conjunction') onTabChange('conjunction');
              else if (mode === 'disjunction') onTabChange('disjunction');
              else if (activeTab === 'conjunction' || activeTab === 'disjunction') onTabChange('stochastic');
            }}
            className="bg-transparent text-[11px] font-bold uppercase text-zinc-300 px-1.5 py-1 focus:outline-none cursor-pointer"
          >
            <option value="classic" className="bg-zinc-900">Classic</option>
            <option value="conjunction" className="bg-zinc-900">Conjunction</option>
            <option value="disjunction" className="bg-zinc-900">Disjunction</option>
          </select>
          {systemMode === 'classic' && (
            <>
              <span className="text-zinc-700">·</span>
              <select
                aria-label="Classic indicator system"
                value={activeTab === 'conjunction' || activeTab === 'disjunction' ? 'stochastic' : activeTab}
                onChange={(e) => onTabChange(e.target.value as ToolTab)}
                className="bg-transparent text-xs font-semibold text-cyan-300 px-1.5 py-1 focus:outline-none cursor-pointer max-w-[165px]"
              >
                {activeClassicSystems.map((sys) => (
                  <option key={sys.id} value={sys.id} className="bg-zinc-900 text-zinc-100">
                    {sys.name}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        {/* Live Trading Session Pill */}
        <button
          type="button"
          onClick={() => {
            setActivePillar('execution');
            setInspectorOpen(true);
          }}
          className="cursor-pointer transition-transform active:scale-[0.96]"
          title="Live DST-aware Forex Session (Click to configure Session Guardrails)"
        >
          <StatusBadge status={sessionBadgeStatus}>
            <span className="inline-flex items-center gap-1 font-mono text-[11px]">
              <Globe className="w-3 h-3" />
              {currentSessionState ? currentSessionState.label : 'Session Ready'}
            </span>
          </StatusBadge>
        </button>
      </div>

      {/* Right: Quick Presets + Minimal/Complex Switch + Inspector + Workspaces */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Quick Presets Popover */}
        <div className="relative">
          <SystemButton
            variant="secondary"
            size="sm"
            onClick={() => setPresetsOpen((v) => !v)}
            className="!min-h-[32px] !px-2.5 !py-1 !text-xs"
          >
            <Bookmark className="w-3.5 h-3.5 text-emerald-400" />
            <span>Presets</span>
          </SystemButton>
          {presetsOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-zinc-800 bg-zinc-950 p-3 shadow-2xl z-50 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  Starter Strategy Templates
                </span>
                <button
                  type="button"
                  onClick={() => setPresetsOpen(false)}
                  className="text-[10px] text-zinc-500 hover:text-zinc-200"
                >
                  Close
                </button>
              </div>
              <div className="space-y-1.5">
                {STARTER_STRATEGY_PRESETS.map((preset) => (
                  <button
                    type="button"
                    key={preset.id}
                    onClick={() => applyStarterPreset(preset)}
                    className="w-full text-left p-2 rounded-lg border border-zinc-800 bg-zinc-900/60 hover:border-cyan-500/40 hover:bg-zinc-900 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-100">{preset.name}</span>
                      <span className="text-[10px] font-mono text-cyan-400">
                        {preset.asset} · {preset.timeframe}
                      </span>
                    </div>
                    <p className="text-[10px] text-zinc-400 mt-0.5 leading-snug">{preset.description}</p>
                  </button>
                ))}
              </div>
              {userPresets.length > 0 && (
                <div className="pt-2 border-t border-zinc-800 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Saved Custom Presets
                  </span>
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {userPresets.map((up) => (
                      <button
                        type="button"
                        key={up.id}
                        onClick={() => applyUserPreset(up)}
                        className="w-full text-left px-2.5 py-1.5 rounded bg-zinc-900 hover:bg-emerald-950/30 border border-zinc-800 text-xs text-zinc-200 truncate"
                      >
                        {up.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Minimal | Complex UI Mode Switch */}
        <div
          role="group"
          aria-label="UI complexity mode"
          className="flex items-center rounded-md border border-zinc-800 bg-zinc-900 p-0.5"
        >
          <button
            type="button"
            onClick={() => setUIMode('simplified')}
            className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase tracking-wider transition-colors ${
              uiMode === 'simplified'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            Minimal
          </button>
          <button
            type="button"
            onClick={() => setUIMode('complex')}
            className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase tracking-wider transition-colors ${
              uiMode === 'complex'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            Complex
          </button>
        </div>

        {/* Inspector Toggle */}
        <SystemButton
          variant="secondary"
          size="sm"
          onClick={() => setInspectorOpen((v) => !v)}
          title="Toggle Right Configuration Inspector ([)"
          className="!min-h-[32px] !px-2.5 !py-1 !text-xs"
        >
          {inspectorOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{inspectorOpen ? 'Hide Panel' : 'Configure'}</span>
        </SystemButton>

        {/* Multi-Sandbox Workspaces */}
        {onToggleParallelMode && (
          <SystemButton
            variant="secondary"
            size="sm"
            onClick={onToggleParallelMode}
            className="!min-h-[32px] !px-2.5 !py-1 !text-xs !border-emerald-500/30 !text-emerald-300"
          >
            <MonitorPlay className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden md:inline">{isParallelModeActive ? 'Exit Workspaces' : 'Workspaces'}</span>
          </SystemButton>
        )}
      </div>

      {infoOpen && (
        <div className="w-full mt-1 rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 py-2 text-xs text-zinc-300 flex items-center justify-between gap-4">
          <span>
            <strong className="text-cyan-300">Leverage Trading v4:</strong> Chart-first backtesting & simulation engine with 3-pillar progressive controls, DST-aware Forex Trading Sessions, multi-timeframe α/β/δ streams, and serial/parallel account topologies.
          </span>
          <button type="button" onClick={() => setInfoOpen(false)} className="text-zinc-400 hover:text-zinc-100 text-[11px]">
            Dismiss
          </button>
        </div>
      )}
    </header>
  );
};
