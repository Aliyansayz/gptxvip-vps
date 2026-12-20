import React, { useState } from 'react';
import { ShieldAlert, Plus, Trash2, Download, Upload, FileSpreadsheet } from 'lucide-react';
import { useIndicatorsConfig, ParallelAccount, TradeExecutionMode } from '../../../stores/indicators_store';
import { PhaseAccordion } from '../PhaseAccordion';
import { LEVERAGE_ARCHITECTURE_INFO } from '../../../functions/api/leveragedAccount/leverageType';
import { getContractSize } from '../../../functions/api/position_sizing/leveragedPositionSizeMetals';
import { getLeverageAccountInfo } from '../../../functions/api/leveragedAccount/getLeverageAccountInfo';
import { TradingPanelHFTMode } from '../../simulator/TradingPanelHFTMode';
import { CollapsiblePresetMenu } from '../../lab/CollapsiblePresetMenu';
import { Ohlc } from '../../../functions/api/indicators/baseline';
import { Trade } from '../../../../types/trading';
import { saveDataIntoCsv } from '../../../functions/api/utility/saveDataIntoCsv';
import { formatInterval } from '../../../functions/api/rules/dataSourceRules';
import { SystemButton } from '../../../../../../components/designSystem';

interface AccountBalanceSettingsPillarProps {
  alphaData: Ohlc[];
  alphaInterval: number;
  displayTrades: Trade[];
  onLoadConfig: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportConfig: () => void;
}

export const AccountBalanceSettingsPillar: React.FC<AccountBalanceSettingsPillarProps> = ({
  alphaData,
  alphaInterval,
  displayTrades,
  onLoadConfig,
  onExportConfig,
}) => {
  const {
    leverageSettings,
    setLeverageSettings,
    parallelAccounts,
    setParallelAccounts,
    serialTradingEnabled,
    setSerialTradingEnabled,
    tradingConfig,
    setTradingConfig,
    visibilitySettings,
    setVisibilitySettings,
    heikinAshiSettings,
    setHeikinAshiSettings,
    dataSettings,
    isFeatureLogActive,
    setIsFeatureLogActive,
    isVisibilityLogActive,
    setIsVisibilityLogActive,
    setFeatureLog,
  } = useIndicatorsConfig();

  const [showHftPanel, setShowHftPanel] = useState(!!tradingConfig.isHftModeActive);

  const topologyMode: 'single' | 'serial' | 'parallel' = serialTradingEnabled
    ? 'serial'
    : parallelAccounts.length > 0
      ? 'parallel'
      : 'single';

  const setTopology = (mode: 'single' | 'serial' | 'parallel') => {
    if (mode === 'single') {
      setSerialTradingEnabled(false);
    } else if (mode === 'serial') {
      setSerialTradingEnabled(true);
    } else {
      setSerialTradingEnabled(false);
      if (parallelAccounts.length === 0) {
        setParallelAccounts([{ id: 'A2', simultaneousTradeState: true, tradeExecutionMode: 'normal' }]);
      }
    }
  };

  const addParallelAccount = () => {
    if (parallelAccounts.length >= 14) return;
    const existing = parallelAccounts.map((a) => parseInt(a.id.replace('A', ''), 10));
    let nextId = 2;
    while (existing.includes(nextId)) nextId++;
    const next: ParallelAccount = { id: `A${nextId}`, simultaneousTradeState: true, tradeExecutionMode: 'normal' };
    setParallelAccounts(
      [...parallelAccounts, next].sort((a, b) => parseInt(a.id.replace('A', ''), 10) - parseInt(b.id.replace('A', ''), 10))
    );
  };

  const apply10AccountPreset = () => {
    const preset: ParallelAccount[] = [];
    for (let i = 2; i <= 11; i++) {
      let mode: TradeExecutionMode = 'normal';
      if (i >= 8 && i <= 9) mode = 'hedge';
      if (i >= 10 && i <= 11) mode = 'invert';
      preset.push({ id: `A${i}`, simultaneousTradeState: true, tradeExecutionMode: mode });
    }
    setSerialTradingEnabled(false);
    setParallelAccounts(preset);
  };

  const acctHealth = getLeverageAccountInfo(displayTrades, leverageSettings);
  const leverageTypeInfo = LEVERAGE_ARCHITECTURE_INFO[leverageSettings.leverageType || 'CROSS_MARGIN'];

  return (
    <div className="space-y-3">
      {/* Phase 1: Core Capital & Margin Engine (A1) */}
      <PhaseAccordion
        phase="P1"
        title="Core Capital & Margin (A1)"
        subtitle={`${leverageSettings.currency}${leverageSettings.balance} · 1:${leverageSettings.leverage} · ${
          leverageSettings.enabled ? 'Enabled' : 'Spot'
        }`}
        defaultOpen={true}
      >
        <label className="flex items-center justify-between rounded-lg border border-cyan-500/30 bg-cyan-950/15 px-3 py-2 cursor-pointer">
          <div>
            <span className="text-xs font-bold text-cyan-300">Enable Leverage Mode</span>
            <p className="text-[10px] text-zinc-400">Apply margin & dynamic lot sizing to A1</p>
          </div>
          <input
            type="checkbox"
            checked={leverageSettings.enabled}
            onChange={(e) => setLeverageSettings((p) => ({ ...p, enabled: e.target.checked }))}
            className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
          />
        </label>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase text-zinc-400">
            <span>Initial Capital</span>
            <div className="flex gap-1">
              {[100, 1000, 10000, 100000].map((amt) => (
                <button
                  type="button"
                  key={amt}
                  onClick={() => setLeverageSettings((p) => ({ ...p, balance: amt }))}
                  className={`px-1.5 py-0.5 rounded border text-[9px] font-mono ${
                    leverageSettings.balance === amt
                      ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {leverageSettings.currency}
                  {amt >= 1000 ? `${amt / 1000}k` : amt}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <select
              value={leverageSettings.currency}
              onChange={(e) => setLeverageSettings((p) => ({ ...p, currency: e.target.value as '$' | '€' }))}
              className="w-14 rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
            >
              <option value="$">$</option>
              <option value="€">€</option>
            </select>
            <input
              type="number"
              min="0"
              value={leverageSettings.balance}
              onChange={(e) => setLeverageSettings((p) => ({ ...p, balance: Math.max(0, Number(e.target.value) || 0) }))}
              className="flex-1 rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase text-zinc-400">Leverage</span>
            <select
              value={leverageSettings.leverage}
              onChange={(e) => setLeverageSettings((p) => ({ ...p, leverage: parseInt(e.target.value, 10) }))}
              className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
            >
              {[1, 10, 50, 100, 500].map((lv) => (
                <option key={lv} value={lv}>
                  1:{lv}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase text-zinc-400">Margin Architecture</span>
            <select
              value={leverageSettings.leverageType || 'CROSS_MARGIN'}
              onChange={(e) => setLeverageSettings((p) => ({ ...p, leverageType: e.target.value as any }))}
              className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
            >
              <option value="CROSS_MARGIN">Cross Margin</option>
              <option value="ISOLATED_MARGIN">Isolated Margin</option>
            </select>
          </label>
        </div>

        {leverageTypeInfo && (
          <p className="text-[10px] text-zinc-400 bg-zinc-950/60 border border-zinc-800 rounded p-2 leading-snug">
            <strong className="text-cyan-300">{leverageTypeInfo.title}:</strong> {leverageTypeInfo.description}
          </p>
        )}

        <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 bg-zinc-950/60 border border-zinc-800 rounded px-2.5 py-1.5">
          <span>Contract ({dataSettings.asset})</span>
          <span className="text-zinc-200">{getContractSize(dataSettings.asset as string)} units / lot</span>
        </div>

        {leverageSettings.enabled && (
          <div className="grid grid-cols-2 gap-2 pt-1 text-[10px] font-mono tabular-nums">
            <div className="rounded border border-zinc-800 bg-zinc-950 p-2">
              <span className="text-zinc-500 block">Equity</span>
              <span className="text-cyan-300 font-bold">
                {acctHealth.currency}
                {acctHealth.totalEquity.toFixed(2)}
              </span>
            </div>
            <div className="rounded border border-zinc-800 bg-zinc-950 p-2">
              <span className="text-zinc-500 block">Free Margin</span>
              <span className="text-zinc-100 font-bold">
                {acctHealth.currency}
                {acctHealth.freeMargin.toFixed(2)}
              </span>
            </div>
          </div>
        )}
      </PhaseAccordion>

      {/* Phase 2: Multi-Account Topologies */}
      <PhaseAccordion
        phase="P2"
        title="Account Topologies"
        subtitle={
          topologyMode === 'single'
            ? 'Single Root Account (A1)'
            : topologyMode === 'serial'
              ? 'Serial Reserve Chain (S1–S10)'
              : `Parallel Copy Grid (${parallelAccounts.length}/14)`
        }
        defaultOpen={topologyMode !== 'single'}
      >
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1">
          {[
            { id: 'single', label: 'Single (A1)' },
            { id: 'serial', label: 'Serial (S1–S10)' },
            { id: 'parallel', label: 'Parallel Grid' },
          ].map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => setTopology(item.id as any)}
              className={`py-1.5 px-1 rounded text-[10px] font-bold uppercase transition-colors ${
                topologyMode === item.id
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {topologyMode === 'serial' && (
          <div className="rounded border border-cyan-500/25 bg-cyan-950/15 p-2.5 text-[11px] text-zinc-300">
            Serial Reserve Active: When A1 drains, reserve accounts S1–S10 take over sequentially.
          </div>
        )}

        {topologyMode === 'parallel' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={addParallelAccount}
                disabled={parallelAccounts.length >= 14}
                className="flex items-center gap-1 rounded border border-purple-500/30 bg-purple-500/15 px-2 py-1 text-[10px] font-bold text-purple-300 disabled:opacity-40"
              >
                <Plus className="w-3 h-3" /> Add ({parallelAccounts.length}/14)
              </button>
              <button
                type="button"
                onClick={apply10AccountPreset}
                className="rounded border border-indigo-500/30 bg-indigo-500/15 px-2 py-1 text-[10px] font-bold text-indigo-300"
              >
                10-Account Preset
              </button>
              {parallelAccounts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setParallelAccounts([])}
                  className="ml-auto rounded border border-rose-500/30 bg-rose-950/25 px-2 py-1 text-[10px] font-bold text-rose-300"
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              {parallelAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-2 rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs"
                >
                  <span className="font-mono font-bold text-purple-300 w-8">{acc.id}</span>
                  <select
                    value={acc.tradeExecutionMode}
                    onChange={(e) =>
                      setParallelAccounts(
                        parallelAccounts.map((a) =>
                          a.id === acc.id ? { ...a, tradeExecutionMode: e.target.value as TradeExecutionMode } : a
                        )
                      )
                    }
                    className="flex-1 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[11px] text-zinc-200"
                  >
                    <option value="normal">Normal</option>
                    <option value="hedge">Hedge 50/50</option>
                    <option value="invert">Invert</option>
                  </select>
                  <input
                    type="checkbox"
                    checked={acc.simultaneousTradeState}
                    onChange={() =>
                      setParallelAccounts(
                        parallelAccounts.map((a) =>
                          a.id === acc.id ? { ...a, simultaneousTradeState: !a.simultaneousTradeState } : a
                        )
                      )
                    }
                    title="Active"
                    className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
                  />
                  <button
                    type="button"
                    onClick={() => setParallelAccounts(parallelAccounts.filter((a) => a.id !== acc.id))}
                    className="text-zinc-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </PhaseAccordion>

      {/* Phase 3: Capital Guardrails, Breakers & HFT Hedge */}
      <PhaseAccordion
        phase="P3"
        title="Capital Guardrails & HFT Hedge"
        subtitle={tradingConfig.tradeBreaker ? 'TRADE BREAKER ENGAGED' : 'Circuit Breakers & Hedge'}
        defaultOpen={!!tradingConfig.tradeBreaker}
      >
        <div className="space-y-2 rounded-lg border border-rose-500/25 bg-rose-950/15 p-2.5">
          <label className="flex items-center justify-between text-xs font-bold text-rose-300 cursor-pointer">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              Manual Trade Breaker (Freeze Entries)
            </span>
            <input
              type="checkbox"
              checked={!!tradingConfig.tradeBreaker}
              onChange={(e) => setTradingConfig((p) => ({ ...p, tradeBreaker: e.target.checked }))}
              className="rounded bg-zinc-800 border-rose-500/50 text-rose-500"
            />
          </label>
          <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-300">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={!!tradingConfig.autoTradeBreakerByEquityPct}
                onChange={(e) => setTradingConfig((p) => ({ ...p, autoTradeBreakerByEquityPct: e.target.checked }))}
                className="rounded bg-zinc-800 border-zinc-700 text-rose-500"
              />
              Auto-Break Equity Growth %
            </label>
            {tradingConfig.autoTradeBreakerByEquityPct && (
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={tradingConfig.autoTradeBreakerEquityPctValue || ''}
                onChange={(e) =>
                  setTradingConfig((p) => ({ ...p, autoTradeBreakerEquityPctValue: parseFloat(e.target.value) || 0 }))
                }
                className="w-16 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-xs"
              />
            )}
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-300">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={!!tradingConfig.autoTradeBreakerByCount}
                onChange={(e) => setTradingConfig((p) => ({ ...p, autoTradeBreakerByCount: e.target.checked }))}
                className="rounded bg-zinc-800 border-zinc-700 text-rose-500"
              />
              Auto-Break Closed Count
            </label>
            {tradingConfig.autoTradeBreakerByCount && (
              <input
                type="number"
                min="1"
                value={tradingConfig.autoTradeBreakerCountValue ?? 200}
                onChange={(e) =>
                  setTradingConfig((p) => ({ ...p, autoTradeBreakerCountValue: parseInt(e.target.value, 10) || 200 }))
                }
                className="w-16 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-xs"
              />
            )}
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowHftPanel((v) => !v)}
            className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 underline"
          >
            {showHftPanel ? 'Hide HFT Hedge Replication Settings' : 'Configure HFT Hedge Replication'}
          </button>
          {showHftPanel && (
            <div className="mt-2">
              <TradingPanelHFTMode />
            </div>
          )}
        </div>
      </PhaseAccordion>

      {/* Phase 4: Chart Visibility, Session Overlay & Styling */}
      <PhaseAccordion phase="P4" title="Visibility & Chart Styling" subtitle="Streams, Session Bands, HUD & Colors">
        <div className="grid grid-cols-2 gap-2 text-[11px] text-zinc-300">
          {[
            { key: 'alphaVisible', label: 'Alpha Chart' },
            { key: 'betaVisible', label: 'Beta Chart' },
            { key: 'deltaVisible', label: 'Delta Chart' },
            { key: 'secondaryChartsVisible', label: 'Secondary Panes' },
            { key: 'mainIndicatorVisible', label: 'Entry Overlay' },
            { key: 'subplotsVisible', label: 'Subplots' },
            { key: 'trendStrengthVisible', label: 'Trend HUD' },
            { key: 'volatilityRegimeMonitorVisible', label: 'Vol Regime HUD' },
            { key: 'atrValueBoxVisible', label: 'ATR Box HUD' },
            { key: 'tradingSessionVisible', label: 'Session Bands' },
          ].map((item) => (
            <label key={item.key} className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={
                  item.key === 'secondaryChartsVisible' || item.key === 'tradingSessionVisible'
                    ? (visibilitySettings as any)[item.key] !== false
                    : !!(visibilitySettings as any)[item.key]
                }
                onChange={(e) => setVisibilitySettings((p) => ({ ...p, [item.key]: e.target.checked }))}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>

        {visibilitySettings.tradingSessionVisible !== false && (
          <label className="flex items-center gap-2 text-[11px] text-zinc-300">
            <span className="whitespace-nowrap">Session Opacity</span>
            <input
              type="range"
              min="0.03"
              max="0.25"
              step="0.01"
              value={visibilitySettings.tradingSessionBandOpacity ?? 0.09}
              onChange={(e) =>
                setVisibilitySettings((p) => ({ ...p, tradingSessionBandOpacity: parseFloat(e.target.value) }))
              }
              className="flex-1 accent-cyan-500"
            />
            <span className="font-mono w-8 text-right">
              {Math.round((visibilitySettings.tradingSessionBandOpacity ?? 0.09) * 100)}%
            </span>
          </label>
        )}

        {/* Heikin Ashi Display Smoothing */}
        <div className="border-t border-zinc-800 pt-2 space-y-2 text-[11px]">
          <span className="block text-[10px] font-bold uppercase text-zinc-400">Heikin Ashi Display Smoothing</span>
          <div className="flex flex-wrap items-center gap-3 text-zinc-300">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={heikinAshiSettings.alphaEnabled}
                onChange={(e) => setHeikinAshiSettings((p) => ({ ...p, alphaEnabled: e.target.checked }))}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              Alpha
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={heikinAshiSettings.betaEnabled}
                onChange={(e) => setHeikinAshiSettings((p) => ({ ...p, betaEnabled: e.target.checked }))}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              Beta
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={heikinAshiSettings.deltaEnabled}
                onChange={(e) => setHeikinAshiSettings((p) => ({ ...p, deltaEnabled: e.target.checked }))}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              Delta
            </label>
            <label className="flex items-center gap-1 ml-auto">
              <span className="text-zinc-500">Len</span>
              <input
                type="number"
                min="1"
                max="50"
                value={heikinAshiSettings.smoothLen}
                onChange={(e) =>
                  setHeikinAshiSettings((p) => ({ ...p, smoothLen: Math.max(1, parseInt(e.target.value, 10) || 1) }))
                }
                className="w-12 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-xs"
              />
            </label>
          </div>
        </div>

        {/* Candle Colors */}
        <div className="border-t border-zinc-800 pt-2 grid grid-cols-4 gap-2 text-[10px] text-zinc-400">
          {[
            { key: 'candleUpColor', label: 'Bull' },
            { key: 'candleDownColor', label: 'Bear' },
            { key: 'wickUpColor', label: 'Wick+' },
            { key: 'wickDownColor', label: 'Wick-' },
          ].map((c) => (
            <label key={c.key} className="flex flex-col items-center gap-1 cursor-pointer">
              <span>{c.label}</span>
              <input
                type="color"
                value={(visibilitySettings as any)[c.key]}
                onChange={(e) => setVisibilitySettings((p) => ({ ...p, [c.key]: e.target.value }))}
                className="w-8 h-7 rounded bg-zinc-900 border border-zinc-700 cursor-pointer"
              />
            </label>
          ))}
        </div>
      </PhaseAccordion>

      {/* Phase 5: Presets, Config Portability & Diagnostics */}
      <PhaseAccordion phase="P5" title="Presets, JSON/CSV & ML Logs" subtitle="Import/Export & Feature Log settings">
        <CollapsiblePresetMenu />

        <div className="flex flex-wrap gap-2">
          <input id="v4-load-config-input" type="file" accept=".json" className="hidden" onChange={onLoadConfig} />
          <SystemButton
            variant="secondary"
            size="sm"
            onClick={() => document.getElementById('v4-load-config-input')?.click()}
            className="!min-h-[32px] !px-2.5 !py-1 !text-xs flex-1"
          >
            <Upload className="w-3.5 h-3.5" />
            Load JSON
          </SystemButton>
          <SystemButton
            variant="secondary"
            size="sm"
            onClick={onExportConfig}
            className="!min-h-[32px] !px-2.5 !py-1 !text-xs flex-1"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </SystemButton>
          <SystemButton
            variant="secondary"
            size="sm"
            onClick={() => saveDataIntoCsv(alphaData, dataSettings.asset as string, 'alpha', formatInterval(alphaInterval))}
            className="!min-h-[32px] !px-2.5 !py-1 !text-xs w-full"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            Export Alpha Candles (.csv)
          </SystemButton>
        </div>

        <div className="border-t border-zinc-800 pt-2 space-y-1.5 text-[11px] text-zinc-300">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isFeatureLogActive}
              onChange={(e) => setIsFeatureLogActive(e.target.checked)}
              className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
            />
            Record ML Feature Log on Closed Main Trades
          </label>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isVisibilityLogActive}
                onChange={(e) => setIsVisibilityLogActive(e.target.checked)}
                className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
              />
              Show Feature Log Table in Dock
            </label>
            <button
              type="button"
              onClick={() => setFeatureLog([])}
              className="text-[10px] text-rose-400 hover:text-rose-300 underline"
            >
              Clear
            </button>
          </div>
        </div>
      </PhaseAccordion>
    </div>
  );
};
