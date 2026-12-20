import React, { useState, useMemo } from 'react';
import { Globe, ShieldCheck } from 'lucide-react';
import { useIndicatorsConfig } from '../../../stores/indicators_store';
import { ToolTab } from '../../lab/LabNavigation';
import { PhaseAccordion } from '../PhaseAccordion';
import { TradingPanelDataSettings } from '../../simulator/TradingPanelDataSettings';
import { IndicatorSettingsPanel } from '../../lab/IndicatorSettingsPanel';
import { VolatilitySettingsPanel } from '../../lab/VolatilitySettingsPanel';
import { VolatilityRegimeSettingsPanel } from '../../lab/VolatilityRegimeSettingsPanel';
import { TrendStrengthSettingsPanel } from '../../lab/TrendStrengthSettingsPanel';
import { StopLossIndicatorSettingsPanel } from '../../lab/StopLossIndicatorSettingsPanel';
import { ExitSignalRuleSettingsPanel } from '../../lab/ExitSignalRule/ExitSignalRuleSettingsPanel';
import { ProfitPipsStopControls } from '../../simulator/ProfitPipsStopControls';
import { TradingPanelTimeFilter } from '../../simulator/TradingPanelTimeFilter';
import { TradingPanelStopLossModifier } from '../../simulator/TradingPanelStopLossModifier';
import { activeClassicSystems } from '../../../functions/api/classicSystem/classicsystemController';
import { getBaseSystemId } from '../../../functions/api/conjunctionSystem/selfReplicationLabelManage';
import { defaultStopLossModifierConfig } from '../../../functions/api/stopLossModifier/stopLossModifierConfig';
import { getBaseInterval, formatInterval } from '../../../functions/api/rules/dataSourceRules';
import { Ohlc } from '../../../functions/api/indicators/baseline';
import {
  TradingSessionName,
  getSessionUtcWindowsForDate,
} from '../../../functions/api/indicators/integral/tradingSession';

interface ExecutionRulesPillarProps {
  activeTab: ToolTab;
  onTabChange: (tab: ToolTab) => void;
  alphaData: Ohlc[];
  betaData: Ohlc[];
  deltaData: Ohlc[];
}

const ALL_SESSIONS: { name: TradingSessionName; color: string; barColor: string }[] = [
  { name: 'Sydney',   color: 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300', barColor: 'bg-indigo-500/50' },
  { name: 'Tokyo',    color: 'border-amber-500/40 bg-amber-500/15 text-amber-300',   barColor: 'bg-amber-500/50' },
  { name: 'London',   color: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',     barColor: 'bg-cyan-500/55' },
  { name: 'New York', color: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300', barColor: 'bg-emerald-500/55' },
];

export const ExecutionRulesPillar: React.FC<ExecutionRulesPillarProps> = ({
  activeTab,
  onTabChange,
  alphaData,
  betaData,
  deltaData,
}) => {
  const { tradingConfig, setTradingConfig, dataSettings, indicatorSettings, setIndicatorSettings } =
    useIndicatorsConfig();

  const [showAdvancedModifiers, setShowAdvancedModifiers] = useState(false);
  const [showLegacyTimeFilter, setShowLegacyTimeFilter] = useState(false);

  const updateConfig = (updates: Partial<typeof tradingConfig>) => {
    setTradingConfig((prev) => ({ ...prev, ...updates }));
  };

  const systemMode = tradingConfig.activeSystemMode || 'classic';
  const allowedSessions = tradingConfig.allowedTradingSessions || ['London', 'New York'];

  const toggleAllowedSession = (session: TradingSessionName) => {
    const exists = allowedSessions.includes(session);
    const next = exists ? allowedSessions.filter((s) => s !== session) : [...allowedSessions, session];
    updateConfig({ allowedTradingSessions: next });
  };

  const alphaInterval = getBaseInterval(dataSettings.simulationMode);
  const betaInterval = alphaInterval * dataSettings.betaAggregateFactor;
  const deltaInterval =
    (dataSettings.deltaAggregateSource === 'beta' ? betaInterval : alphaInterval) * dataSettings.deltaAggregateFactor;

  const utcWindows = useMemo(() => getSessionUtcWindowsForDate(new Date()), []);

  const toggleMultiSystem = (listKey: 'activeConjunctionSystems' | 'activeDisjunctionSystems', sysId: string) => {
    const current = tradingConfig[listKey] || [];
    const exists = current.some((id) => getBaseSystemId(id) === sysId);
    if (exists) {
      updateConfig({ [listKey]: current.filter((id) => getBaseSystemId(id) !== sysId) });
    } else {
      if (listKey === 'activeConjunctionSystems' && current.length >= 3) return;
      updateConfig({ [listKey]: [...current, `${sysId}_alpha`] });
    }
  };

  return (
    <div className="space-y-3">
      {/* Phase 1: Environment & Asset Selection */}
      <PhaseAccordion
        phase="P1"
        title="Environment & Asset"
        subtitle={`${dataSettings.asset} · ${dataSettings.timeframe} · ${dataSettings.dataSourceType || 'simulation'}`}
        defaultOpen={false}
      >
        <TradingPanelDataSettings alphaData={alphaData} betaData={betaData} deltaData={deltaData} />
      </PhaseAccordion>

      {/* Phase 2: Core Logic (Entry & Exit Systems) */}
      <PhaseAccordion
        phase="P2"
        title="Core Logic (Entry & Exit)"
        subtitle={`${systemMode.toUpperCase()} · ${tradingConfig.entryOnSignal ? 'Auto Entry' : 'Manual'}`}
        defaultOpen={true}
      >
        {/* System Mode */}
        <div className="space-y-2">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            System Mode
          </label>
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1">
            {(['classic', 'conjunction', 'disjunction'] as const).map((mode) => (
              <button
                type="button"
                key={mode}
                onClick={() => {
                  updateConfig({ activeSystemMode: mode });
                  if (mode === 'conjunction') onTabChange('conjunction');
                  else if (mode === 'disjunction') onTabChange('disjunction');
                  else if (activeTab === 'conjunction' || activeTab === 'disjunction') onTabChange('stochastic');
                }}
                className={`py-1.5 rounded text-[10px] font-bold uppercase transition-colors ${
                  systemMode === mode
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Classic / Conjunction / Disjunction Selector */}
        {systemMode === 'classic' ? (
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Entry Indicator System
            </label>
            <select
              value={activeTab === 'conjunction' || activeTab === 'disjunction' ? 'stochastic' : activeTab}
              onChange={(e) => onTabChange(e.target.value as ToolTab)}
              className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-cyan-500 focus:outline-none"
            >
              {activeClassicSystems.map((sys) => (
                <option key={sys.id} value={sys.id}>
                  {sys.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase text-zinc-400">
              <span>{systemMode === 'conjunction' ? 'Conjunction Systems (Max 3)' : 'Disjunction Systems (OR)'}</span>
              <span className="text-cyan-400">
                {(systemMode === 'conjunction'
                  ? tradingConfig.activeConjunctionSystems?.length
                  : tradingConfig.activeDisjunctionSystems?.length) || 0}{' '}
                selected
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {activeClassicSystems.map((sys) => {
                const listKey =
                  systemMode === 'conjunction' ? 'activeConjunctionSystems' : 'activeDisjunctionSystems';
                const checked = (tradingConfig[listKey] || []).some((id) => getBaseSystemId(id) === sys.id);
                return (
                  <label
                    key={sys.id}
                    className={`flex items-center gap-1.5 rounded border px-2 py-1 text-[10px] cursor-pointer ${
                      checked
                        ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
                        : 'border-zinc-800 bg-zinc-950/60 text-zinc-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMultiSystem(listKey, sys.id)}
                      className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
                    />
                    <span className="truncate">{sys.name}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Entry & Standard Exit Toggles */}
        <div className="grid grid-cols-1 gap-2.5 pt-2 border-t border-zinc-800/70">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={tradingConfig.entryOnSignal}
                onChange={(e) => updateConfig({ entryOnSignal: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              <span>Auto-Entry on Signal</span>
            </label>
            {tradingConfig.entryOnSignal && systemMode !== 'conjunction' && (
              <div className="flex items-center gap-1 text-[10px]">
                <select
                  value={tradingConfig.entrySignalSource || 'alpha'}
                  onChange={(e) => updateConfig({ entrySignalSource: e.target.value as any })}
                  className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-zinc-200"
                >
                  <option value="alpha">α ({formatInterval(alphaInterval)})</option>
                  <option value="beta">β ({formatInterval(betaInterval)})</option>
                  <option value="delta">δ ({formatInterval(deltaInterval)})</option>
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={tradingConfig.exitOnSignalReversal}
                onChange={(e) => updateConfig({ exitOnSignalReversal: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              <span>Exit on Signal Reversal</span>
            </label>
            {tradingConfig.exitOnSignalReversal && (
              <select
                value={tradingConfig.exitSignalSource || 'alpha'}
                onChange={(e) => updateConfig({ exitSignalSource: e.target.value as any })}
                className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-200"
              >
                <option value="alpha">α ({formatInterval(alphaInterval)})</option>
                <option value="beta">β ({formatInterval(betaInterval)})</option>
                <option value="delta">δ ({formatInterval(deltaInterval)})</option>
              </select>
            )}
          </div>

          {/* Direction Restrictions & Flip Mode */}
          <div className="flex flex-wrap gap-3 text-[11px] text-zinc-300 pt-1">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={!!tradingConfig.flipModeActive}
                onChange={(e) => updateConfig({ flipModeActive: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              Flip Mode
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={!!tradingConfig.restrictLongTrades}
                onChange={(e) => updateConfig({ restrictLongTrades: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              Block Longs
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={!!tradingConfig.restrictShortTrades}
                onChange={(e) => updateConfig({ restrictShortTrades: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              Block Shorts
            </label>
          </div>

          {tradingConfig.flipModeActive && (
            <label className="flex items-center gap-2 pl-4 text-[10px] text-zinc-400 cursor-pointer">
              <input
                type="checkbox"
                checked={!!tradingConfig.flipModeUseExitRuleAsEntry}
                onChange={(e) => updateConfig({ flipModeUseExitRuleAsEntry: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              Use Active Exit Rule as Next Flip Entry
            </label>
          )}
        </div>

        {/* Independent Exit Signal Rule */}
        <ExitSignalRuleSettingsPanel entrySystemType={activeTab} />

        {/* Time & Pips-Based Exit Sub-Panel */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5 space-y-2.5">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-cyan-400">
            Time & Pips-Based Exits
          </span>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-zinc-400">Exit after N Pips</span>
              <input
                type="number"
                min="0"
                placeholder="0 = off"
                value={tradingConfig.exitAfterNPips || ''}
                onChange={(e) => updateConfig({ exitAfterNPips: parseInt(e.target.value, 10) || 0 })}
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-zinc-400">Exit Candles Source</span>
              <select
                value={tradingConfig.exitCandlesSource || 'alpha'}
                onChange={(e) => updateConfig({ exitCandlesSource: e.target.value as any })}
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200"
              >
                <option value="alpha">Alpha</option>
                <option value="beta">Beta</option>
                <option value="delta">Delta</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
            <input
              type="number"
              min="0"
              placeholder="Candles"
              value={tradingConfig.exitAfterNCandles || ''}
              onChange={(e) => updateConfig({ exitAfterNCandles: parseInt(e.target.value, 10) || 0 })}
              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-200"
              title="Exit after N candles"
            />
            <input
              type="number"
              min="0"
              placeholder="Minutes"
              value={tradingConfig.exitAfterNMinutes || ''}
              onChange={(e) => updateConfig({ exitAfterNMinutes: parseInt(e.target.value, 10) || 0 })}
              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-200"
              title="Exit after N minutes"
            />
            <input
              type="number"
              min="0"
              placeholder="Seconds"
              value={tradingConfig.exitAfterNSeconds || ''}
              onChange={(e) => updateConfig({ exitAfterNSeconds: parseInt(e.target.value, 10) || 0 })}
              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-200"
              title="Exit after N seconds"
            />
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
            <input
              type="number"
              min="0"
              placeholder="Min Cdl"
              value={tradingConfig.exitAfterNCandlesMin || ''}
              onChange={(e) => updateConfig({ exitAfterNCandlesMin: parseInt(e.target.value, 10) || 0 })}
              className="rounded border border-zinc-800 bg-zinc-900 px-2 py-1 text-zinc-300"
            />
            <input
              type="number"
              min="0"
              placeholder="Max Cdl"
              value={tradingConfig.exitAfterNCandlesMax || ''}
              onChange={(e) => updateConfig({ exitAfterNCandlesMax: parseInt(e.target.value, 10) || 0 })}
              className="rounded border border-zinc-800 bg-zinc-900 px-2 py-1 text-zinc-300"
            />
            <input
              type="number"
              min="0"
              placeholder="Max Sec"
              value={tradingConfig.exitAfterNSecondsMax || ''}
              onChange={(e) => updateConfig({ exitAfterNSecondsMax: parseInt(e.target.value, 10) || 0 })}
              className="rounded border border-zinc-800 bg-zinc-900 px-2 py-1 text-zinc-300"
            />
          </div>
        </div>
      </PhaseAccordion>

      {/* Phase 3: Engine Diagnostics (Indicators & Parameters) */}
      <PhaseAccordion
        phase="P3"
        title="Engine Diagnostics"
        subtitle="System parameters, Volatility, Trend Strength & SL indicator"
        defaultOpen={false}
      >
        <IndicatorSettingsPanel activeTab={activeTab} />
        <VolatilitySettingsPanel />
        <VolatilityRegimeSettingsPanel />
        <TrendStrengthSettingsPanel />
        <StopLossIndicatorSettingsPanel />
      </PhaseAccordion>

      {/* Phase 4: Risk Management & Guardrails (Trading Session, Filters, TP/SL) */}
      <PhaseAccordion
        phase="P4"
        title="Guardrails, Sessions & TP/SL"
        subtitle={
          tradingConfig.useTradingSessionFilter
            ? `Session Filter: ${allowedSessions.join(', ') || 'None'}`
            : 'Filters, DST Sessions, Take Profit & Stop Loss'
        }
        defaultOpen={false}
      >
        {/* DST-Aware Trading Session Filter */}
        <div className="rounded-lg border border-cyan-500/25 bg-cyan-950/15 p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
              <Globe className="w-3.5 h-3.5" />
              <span>Trading Session Guardrail (DST-Aware)</span>
            </div>
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300 cursor-pointer">
              <input
                type="checkbox"
                checked={!!tradingConfig.useTradingSessionFilter}
                onChange={(e) => updateConfig({ useTradingSessionFilter: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              Active
            </label>
          </div>

          <div className={`space-y-2.5 ${!tradingConfig.useTradingSessionFilter ? 'opacity-60' : ''}`}>
            <div className="grid grid-cols-2 gap-1.5">
              {ALL_SESSIONS.map(({ name, color }) => {
                const selected = allowedSessions.includes(name);
                return (
                  <button
                    type="button"
                    key={name}
                    onClick={() => toggleAllowedSession(name)}
                    className={`px-2.5 py-1.5 rounded border text-[11px] font-semibold transition-colors text-left flex items-center justify-between ${
                      selected ? color : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <span>{name}</span>
                    <span className="text-[9px] uppercase">{selected ? 'ON' : 'OFF'}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 text-[11px] text-zinc-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!tradingConfig.requireSessionOverlap}
                  onChange={(e) => updateConfig({ requireSessionOverlap: e.target.checked })}
                  className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
                />
                <span>Require Session Overlap (2+ active)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tradingConfig.blockForexWeekend !== false}
                  onChange={(e) => updateConfig({ blockForexWeekend: e.target.checked })}
                  className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
                />
                <span>Block Forex Weekend (Fri 17:00 – Sun 17:00 NY)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!tradingConfig.exitOnSessionClose}
                  onChange={(e) => updateConfig({ exitOnSessionClose: e.target.checked })}
                  className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
                />
                <span>Auto-Close Open Trades on Session End</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-[10px] text-zinc-400">
                <input
                  type="checkbox"
                  checked={indicatorSettings.tradingSession?.respectForexWeekend !== false}
                  onChange={(e) =>
                    setIndicatorSettings((prev) => ({
                      ...prev,
                      tradingSession: {
                        enabled: true,
                        showOverlapHighlight: true,
                        dataSource: 'alpha',
                        ...(prev.tradingSession || {}),
                        respectForexWeekend: e.target.checked,
                      },
                    }))
                  }
                  className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
                />
                <span>Respect Forex Weekend on Chart Overlay (Off for 24/7 Crypto)</span>
              </label>
            </div>

            {/* Compact 24h UTC DST-Adjusted Timeline */}
            <div className="pt-1.5 border-t border-zinc-800/80 space-y-1">
              <div className="flex justify-between text-[9px] font-mono text-zinc-500">
                <span>00 UTC</span>
                <span>Today&apos;s DST-Adjusted Session Windows</span>
                <span>24 UTC</span>
              </div>
              <div className="space-y-1">
                {utcWindows.map((win) => {
                  const meta = ALL_SESSIONS.find((s) => s.name === win.name)!;
                  const wraps = win.endUtcHour <= win.startUtcHour;
                  return (
                    <div key={win.name} className="flex items-center gap-2 text-[9px] font-mono">
                      <span className="w-14 text-zinc-400 truncate">{win.name}</span>
                      <div className="relative flex-1 h-2 rounded bg-zinc-900 overflow-hidden">
                        {!wraps ? (
                          <div
                            className={`absolute top-0 bottom-0 rounded ${meta.barColor}`}
                            style={{
                              left: `${(win.startUtcHour / 24) * 100}%`,
                              width: `${((win.endUtcHour - win.startUtcHour) / 24) * 100}%`,
                            }}
                          />
                        ) : (
                          <>
                            <div
                              className={`absolute top-0 bottom-0 rounded-l ${meta.barColor}`}
                              style={{
                                left: `${(win.startUtcHour / 24) * 100}%`,
                                width: `${((24 - win.startUtcHour) / 24) * 100}%`,
                              }}
                            />
                            <div
                              className={`absolute top-0 bottom-0 rounded-r ${meta.barColor}`}
                              style={{
                                left: '0%',
                                width: `${(win.endUtcHour / 24) * 100}%`,
                              }}
                            />
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Market Quality Filters */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Signal Quality Filters</span>
          </div>
          <div className="grid grid-cols-1 gap-1.5 text-[11px] text-zinc-300">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!tradingConfig.useADXFilter}
                  onChange={(e) => updateConfig({ useADXFilter: e.target.checked })}
                  className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
                />
                ADX Threshold (≥)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                disabled={!tradingConfig.useADXFilter}
                value={tradingConfig.adxThreshold ?? 20}
                onChange={(e) => updateConfig({ adxThreshold: parseInt(e.target.value, 10) || 0 })}
                className="w-16 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[11px] disabled:opacity-50"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!tradingConfig.useSlopePersistenceFilter}
                  onChange={(e) => updateConfig({ useSlopePersistenceFilter: e.target.checked })}
                  className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
                />
                Slope Persistence (≥)
              </label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                disabled={!tradingConfig.useSlopePersistenceFilter}
                value={tradingConfig.slopePersistenceThreshold ?? 0.7}
                onChange={(e) => updateConfig({ slopePersistenceThreshold: parseFloat(e.target.value) || 0 })}
                className="w-16 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[11px] disabled:opacity-50"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!tradingConfig.useTrendEfficiencyFilter}
                  onChange={(e) => updateConfig({ useTrendEfficiencyFilter: e.target.checked })}
                  className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
                />
                Trend Efficiency (≥)
              </label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                disabled={!tradingConfig.useTrendEfficiencyFilter}
                value={tradingConfig.trendEfficiencyThreshold ?? 0.6}
                onChange={(e) => updateConfig({ trendEfficiencyThreshold: parseFloat(e.target.value) || 0 })}
                className="w-16 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[11px] disabled:opacity-50"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!tradingConfig.useWickEfficiencyFilter}
                  onChange={(e) => updateConfig({ useWickEfficiencyFilter: e.target.checked })}
                  className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
                />
                Wick Efficiency (≥)
              </label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                disabled={!tradingConfig.useWickEfficiencyFilter}
                value={tradingConfig.wickEfficiencyThreshold ?? 0.55}
                onChange={(e) => updateConfig({ wickEfficiencyThreshold: parseFloat(e.target.value) || 0 })}
                className="w-16 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[11px] disabled:opacity-50"
              />
            </div>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={!!tradingConfig.useSqueezeFilter}
                onChange={(e) => updateConfig({ useSqueezeFilter: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              Filter by Squeeze Momentum
            </label>
            <div className="flex flex-wrap gap-3 pt-1">
              <label className="flex items-center gap-1.5 cursor-pointer text-[10px]">
                <input
                  type="checkbox"
                  checked={!!tradingConfig.useVolRegimeScenarioA}
                  onChange={(e) => updateConfig({ useVolRegimeScenarioA: e.target.checked })}
                  className="rounded bg-zinc-800 border-zinc-700 text-orange-400"
                />
                [Sc. A] High Z + Vol
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-[10px]">
                <input
                  type="checkbox"
                  checked={!!tradingConfig.useVolRegimeScenarioC}
                  onChange={(e) => updateConfig({ useVolRegimeScenarioC: e.target.checked })}
                  className="rounded bg-zinc-800 border-zinc-700 text-emerald-400"
                />
                [Sc. C] Low Z + Vol
              </label>
            </div>
          </div>
        </div>

        {/* Take Profit & Stop Loss Controls */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5 space-y-2.5">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            Take Profit & Stop Loss
          </span>
          <div className="flex items-center justify-between gap-2 text-xs">
            <label className="flex items-center gap-1.5 text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={tradingConfig.useStopLoss}
                onChange={(e) => updateConfig({ useStopLoss: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              Stop Loss
            </label>
            <label className="flex items-center gap-1.5 text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={tradingConfig.useTakeProfit}
                disabled={!tradingConfig.useStopLoss}
                onChange={(e) => updateConfig({ useTakeProfit: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              Take Profit
            </label>
          </div>

          <label className={`flex items-center gap-2 text-[11px] text-zinc-300 ${!tradingConfig.useTakeProfit || !tradingConfig.useStopLoss ? 'opacity-50' : ''}`}>
            <span>R/R</span>
            <input
              type="range"
              min="0.5"
              max="6"
              step="0.5"
              disabled={!tradingConfig.useTakeProfit || !tradingConfig.useStopLoss}
              value={tradingConfig.rewardRiskRatio}
              onChange={(e) => updateConfig({ rewardRiskRatio: parseFloat(e.target.value) })}
              className="flex-1 accent-cyan-500"
            />
            <span className="font-mono font-bold w-9 text-right">{tradingConfig.rewardRiskRatio}:1</span>
          </label>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-zinc-400">Fixed SL (Pips, 0=Ind)</span>
              <input
                type="number"
                min="0"
                value={tradingConfig.stopLossPips || ''}
                placeholder="0"
                onChange={(e) => updateConfig({ stopLossPips: parseInt(e.target.value, 10) || 0 })}
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-zinc-400">Fixed TP (Pips)</span>
              <input
                type="number"
                min="0"
                disabled={tradingConfig.useTakeProfit && tradingConfig.useStopLoss}
                value={tradingConfig.takeProfitPips || ''}
                placeholder="0"
                onChange={(e) => updateConfig({ takeProfitPips: parseInt(e.target.value, 10) || 0 })}
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 disabled:opacity-50"
              />
            </label>
          </div>

          {tradingConfig.useStopLoss && (
            <div className="space-y-1.5 pt-1 border-t border-zinc-800/60 text-[11px]">
              <label className="flex items-center gap-2 text-cyan-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!tradingConfig.useSmoothAtrStopLossTrailing}
                  onChange={(e) =>
                    updateConfig({
                      useSmoothAtrStopLossTrailing: e.target.checked,
                      ...(!e.target.checked && tradingConfig.stopLossModifier?.enableTrailAfterProfitPips
                        ? {
                            stopLossModifier: {
                              ...defaultStopLossModifierConfig,
                              ...tradingConfig.stopLossModifier,
                              enableTrailAfterProfitPips: false,
                            },
                          }
                        : {}),
                    })
                  }
                  className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
                />
                Trail SL with Smooth ATR Bands
              </label>
              {tradingConfig.useSmoothAtrStopLossTrailing && (
                <div className="flex flex-wrap gap-3 pl-5 text-[10px]">
                  <label className="flex items-center gap-1.5 text-purple-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!tradingConfig.trailRecurrentTradesWithAtr}
                      onChange={(e) => updateConfig({ trailRecurrentTradesWithAtr: e.target.checked })}
                      className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
                    />
                    Trail Recurrent
                  </label>
                  <label className="flex items-center gap-1.5 text-amber-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!tradingConfig.useVolatilityRegimeSlTrailing}
                      onChange={(e) => updateConfig({ useVolatilityRegimeSlTrailing: e.target.checked })}
                      className="rounded bg-zinc-800 border-zinc-700 text-amber-500"
                    />
                    Vol Regime Trail
                  </label>
                </div>
              )}
              <ProfitPipsStopControls
                config={{ ...defaultStopLossModifierConfig, ...tradingConfig.stopLossModifier }}
                onChange={(updates) =>
                  updateConfig({
                    stopLossModifier: {
                      ...defaultStopLossModifierConfig,
                      ...tradingConfig.stopLossModifier,
                      ...updates,
                    },
                    useSmoothAtrStopLossTrailing: updates.enableTrailAfterProfitPips
                      ? true
                      : tradingConfig.useSmoothAtrStopLossTrailing,
                  })
                }
              />
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-1 text-[10px]">
            <button
              type="button"
              onClick={() => setShowAdvancedModifiers((v) => !v)}
              className="text-purple-400 hover:text-purple-300 underline"
            >
              {showAdvancedModifiers ? 'Hide Advanced SL/TP Modifiers' : 'Advanced SL/TP Modifiers'}
            </button>
            <button
              type="button"
              onClick={() => setShowLegacyTimeFilter((v) => !v)}
              className="text-pink-400 hover:text-pink-300 underline"
            >
              {showLegacyTimeFilter ? 'Hide Custom GMT Slots' : 'Custom GMT Slots'}
            </button>
          </div>

          {showAdvancedModifiers && <TradingPanelStopLossModifier />}
          {showLegacyTimeFilter && <TradingPanelTimeFilter />}
        </div>
      </PhaseAccordion>
    </div>
  );
};
