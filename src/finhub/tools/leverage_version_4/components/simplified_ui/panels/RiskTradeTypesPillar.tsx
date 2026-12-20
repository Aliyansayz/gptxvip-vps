import React from 'react';
import { useIndicatorsConfig } from '../../../stores/indicators_store';
import { PhaseAccordion } from '../PhaseAccordion';
import { Ohlc } from '../../../functions/api/indicators/baseline';
import { getContractSize } from '../../../functions/api/position_sizing/leveragedPositionSizeMetals';
import { evaluateDynamicPositionSize } from '../../../functions/api/position_sizing/leveragedDynamicPositionSize';

interface RiskTradeTypesPillarProps {
  alphaData: Ohlc[];
}

export const RiskTradeTypesPillar: React.FC<RiskTradeTypesPillarProps> = ({ alphaData: _alphaData }) => {
  const { leverageSettings, setLeverageSettings, tradingConfig, setTradingConfig, dataSettings } =
    useIndicatorsConfig();

  const isRecurrent = !!tradingConfig.isRecurrentTradeActive;
  const sizingType = leverageSettings.positionSizingType;
  const recurrentSizing = leverageSettings.recurrentPositionSizingMode || 'WEIGHT_FACTOR';
  const rParams = tradingConfig.recurrentTradeParams || { countToExecute: 1 };

  const updateRecurrent = (updates: Partial<NonNullable<typeof tradingConfig.recurrentTradeParams>>) => {
    setTradingConfig((prev) => ({
      ...prev,
      recurrentTradeParams: {
        countToExecute: prev.recurrentTradeParams?.countToExecute || 1,
        ...prev.recurrentTradeParams,
        ...updates,
      },
    }));
  };

  const mockPrice = 2000;
  const marginPreview = evaluateDynamicPositionSize(
    leverageSettings.balance,
    mockPrice,
    leverageSettings.leverage,
    leverageSettings.dynamicMarginType || 'percentage',
    leverageSettings.dynamicMarginType === 'value'
      ? leverageSettings.dynamicMarginValue || 100
      : leverageSettings.dynamicMarginPercentage || 5,
    leverageSettings.useExplicitLiquidationPips ? leverageSettings.explicitLiquidationPips : undefined,
    getContractSize(dataSettings.asset),
    dataSettings.asset
  );

  return (
    <div className="space-y-3">
      {/* Phase 1: Risk Allocation Models */}
      <PhaseAccordion
        phase="P1"
        title="Risk Allocation Models"
        subtitle={`Main: ${sizingType.replace(/_/g, ' ')} · Recurrent: ${recurrentSizing.replace(/_/g, ' ')}`}
        defaultOpen={true}
      >
        {!leverageSettings.enabled && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-2.5 py-2 text-[11px] text-amber-300">
            Leverage Mode is off (configured in Pillar 3: Account & Settings). Enabling it activates dynamic lot sizing.
          </div>
        )}

        {/* Main Trade Risk Model */}
        <div className={`space-y-2.5 ${!leverageSettings.enabled ? 'opacity-60' : ''}`}>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-cyan-400">
            Main Trade Position Sizing Model
          </label>
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1">
            {[
              { id: 'fix', label: 'Fixed Lot' },
              { id: 'dynamic_margin', label: 'Dynamic Margin' },
              { id: 'dynamic_risk_per_pip', label: 'Risk / Pip' },
              { id: 'dynamic_risk_atr_pips', label: 'Risk ATR Pips' },
            ].map((opt) => (
              <button
                type="button"
                key={opt.id}
                onClick={() => setLeverageSettings((p) => ({ ...p, positionSizingType: opt.id as any }))}
                className={`py-1.5 px-2 rounded text-[10px] font-bold uppercase transition-colors ${
                  sizingType === opt.id
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {sizingType === 'fix' && (
            <label className="flex items-center justify-between gap-2 text-xs text-zinc-300">
              <span>Fixed Lot Size</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={leverageSettings.positionSize}
                onChange={(e) =>
                  setLeverageSettings((p) => ({ ...p, positionSize: Math.max(0.01, parseFloat(e.target.value) || 0.01) }))
                }
                className="w-24 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
              />
            </label>
          )}

          {sizingType === 'dynamic_margin' && (
            <div className="space-y-2 rounded border border-zinc-800 bg-zinc-950/60 p-2.5 text-[11px]">
              <div className="flex gap-2">
                <select
                  value={leverageSettings.dynamicMarginType}
                  onChange={(e) =>
                    setLeverageSettings((p) => ({ ...p, dynamicMarginType: e.target.value as 'percentage' | 'value' }))
                  }
                  className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200"
                >
                  <option value="percentage">% of Balance</option>
                  <option value="value">Fixed Amount</option>
                </select>
                {leverageSettings.dynamicMarginType === 'percentage' ? (
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={leverageSettings.dynamicMarginPercentage}
                    onChange={(e) =>
                      setLeverageSettings((p) => ({ ...p, dynamicMarginPercentage: parseFloat(e.target.value) || 1 }))
                    }
                    className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-100"
                  />
                ) : (
                  <input
                    type="number"
                    min="1"
                    value={leverageSettings.dynamicMarginValue}
                    onChange={(e) =>
                      setLeverageSettings((p) => ({ ...p, dynamicMarginValue: parseFloat(e.target.value) || 1 }))
                    }
                    className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-100"
                  />
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={leverageSettings.useExplicitLiquidationPips}
                    onChange={(e) => setLeverageSettings((p) => ({ ...p, useExplicitLiquidationPips: e.target.checked }))}
                    className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
                  />
                  Explicit Liquidation Pips
                </label>
                <input
                  type="number"
                  min="1"
                  disabled={!leverageSettings.useExplicitLiquidationPips}
                  value={leverageSettings.explicitLiquidationPips}
                  onChange={(e) =>
                    setLeverageSettings((p) => ({ ...p, explicitLiquidationPips: Math.max(1, parseFloat(e.target.value) || 1) }))
                  }
                  className="w-20 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-xs disabled:opacity-50"
                />
              </div>
              <div className="text-[10px] font-mono text-zinc-400 flex justify-between pt-1 border-t border-zinc-800/70">
                <span>Est. Lot (@{mockPrice}): {marginPreview.possibleLotSize.toFixed(2)}</span>
                <span className="text-rose-400">Liq: {marginPreview.pipsToLiquidation.toFixed(1)}p</span>
              </div>
            </div>
          )}

          {sizingType === 'dynamic_risk_per_pip' && (
            <div className="flex gap-2">
              <select
                value={leverageSettings.dynamicRiskPerPipType || 'value'}
                onChange={(e) =>
                  setLeverageSettings((p) => ({ ...p, dynamicRiskPerPipType: e.target.value as 'percentage' | 'value' }))
                }
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200"
              >
                <option value="percentage">% of Bal</option>
                <option value="value">Fixed Amt</option>
              </select>
              {leverageSettings.dynamicRiskPerPipType === 'percentage' ? (
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={leverageSettings.dynamicRiskPerPipPercentage ?? 1}
                  onChange={(e) =>
                    setLeverageSettings((p) => ({ ...p, dynamicRiskPerPipPercentage: Math.max(0.1, parseFloat(e.target.value) || 0.1) }))
                  }
                  className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-100"
                />
              ) : (
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={leverageSettings.dynamicRiskPerPipValue ?? 1}
                  onChange={(e) =>
                    setLeverageSettings((p) => ({ ...p, dynamicRiskPerPipValue: Math.max(0, parseFloat(e.target.value) || 0) }))
                  }
                  className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-100"
                />
              )}
            </div>
          )}

          {sizingType === 'dynamic_risk_atr_pips' && (
            <div className="space-y-2 rounded border border-purple-500/25 bg-purple-950/15 p-2.5 text-[11px]">
              <label className="flex items-center justify-between gap-2">
                <span className="text-zinc-300">Max Tolerable Loss (% at ATR Stop)</span>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="100"
                  value={leverageSettings.dynamicRiskAtrPipsPercentage ?? 2}
                  onChange={(e) =>
                    setLeverageSettings((p) => ({ ...p, dynamicRiskAtrPipsPercentage: Math.max(0.1, parseFloat(e.target.value) || 0.1) }))
                  }
                  className="w-20 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-100"
                />
              </label>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={leverageSettings.useExplicitLiquidationPips}
                    onChange={(e) => setLeverageSettings((p) => ({ ...p, useExplicitLiquidationPips: e.target.checked }))}
                    className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
                  />
                  Custom ATR Pips
                </label>
                {leverageSettings.useExplicitLiquidationPips && (
                  <input
                    type="number"
                    min="1"
                    value={leverageSettings.explicitLiquidationPips || 20}
                    onChange={(e) =>
                      setLeverageSettings((p) => ({ ...p, explicitLiquidationPips: Math.max(1, parseInt(e.target.value, 10) || 1) }))
                    }
                    className="w-20 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-xs"
                  />
                )}
              </div>
            </div>
          )}

          {(sizingType === 'dynamic_risk_per_pip' || sizingType === 'dynamic_risk_atr_pips') && (
            <div className="space-y-1.5 pt-2 border-t border-zinc-800/70">
              <label className="flex items-center justify-between text-[11px] text-zinc-300">
                <span>Adaptive Sizing Basis</span>
                <select
                  value={leverageSettings.adaptivePositionSizingMode || 'none'}
                  onChange={(e) => setLeverageSettings((p) => ({ ...p, adaptivePositionSizingMode: e.target.value as any }))}
                  className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs"
                >
                  <option value="none">Disabled</option>
                  <option value="trend_based">Trend Strength</option>
                  <option value="volatility_based">Volatility</option>
                </select>
              </label>
              {leverageSettings.adaptivePositionSizingMode && leverageSettings.adaptivePositionSizingMode !== 'none' && (
                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <label className="flex items-center justify-between rounded border border-zinc-800 bg-zinc-950 px-2 py-1">
                    <span className="text-zinc-400">Min %</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={leverageSettings.adaptiveMinPercentage ?? 0.5}
                      onChange={(e) =>
                        setLeverageSettings((p) => ({ ...p, adaptiveMinPercentage: Math.max(0.1, parseFloat(e.target.value) || 0.1) }))
                      }
                      className="w-12 bg-transparent text-right text-zinc-100 focus:outline-none"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded border border-zinc-800 bg-zinc-950 px-2 py-1">
                    <span className="text-zinc-400">Max %</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={leverageSettings.adaptiveMaxPercentage ?? 2.0}
                      onChange={(e) =>
                        setLeverageSettings((p) => ({ ...p, adaptiveMaxPercentage: Math.max(0.1, parseFloat(e.target.value) || 0.1) }))
                      }
                      className="w-12 bg-transparent text-right text-zinc-100 focus:outline-none"
                    />
                  </label>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Main Trade Execution Count & Partial Exit */}
        <div className="pt-2 border-t border-zinc-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-zinc-300">Main Trade Spawn Count</span>
            <input
              type="number"
              min="1"
              value={tradingConfig.mainTradeParams?.countToExecute || 1}
              onChange={(e) => {
                const count = Math.max(1, parseInt(e.target.value, 10) || 1);
                setTradingConfig((prev) => ({
                  ...prev,
                  mainTradeParams: {
                    executionType: prev.mainTradeParams?.executionType || 'market execution',
                    ...prev.mainTradeParams,
                    countToExecute: count,
                  },
                }));
              }}
              className="w-20 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
            />
          </div>
          {tradingConfig.exitOnSignalReversal && (
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <label className="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!tradingConfig.partialTradeExitOnReversal}
                  onChange={(e) => setTradingConfig((p) => ({ ...p, partialTradeExitOnReversal: e.target.checked }))}
                  className="rounded bg-zinc-800 border-zinc-700 text-cyan-500"
                />
                Partial Reversal Exit (%)
              </label>
              {tradingConfig.partialTradeExitOnReversal && (
                <input
                  type="number"
                  min="1"
                  max="99"
                  value={tradingConfig.partialExitPercentage ?? 70}
                  onChange={(e) =>
                    setTradingConfig((p) => ({ ...p, partialExitPercentage: parseInt(e.target.value, 10) || 70 }))
                  }
                  className="w-16 rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-xs"
                />
              )}
            </div>
          )}
        </div>

        {/* Recurrent Trade Risk Model */}
        <div className="pt-2 border-t border-zinc-800 space-y-2">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-purple-400">
            Recurrent Trade Sizing Model
          </label>
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1">
            {[
              { id: 'WEIGHT_FACTOR', label: 'Weight Factor' },
              { id: 'FLOATING_GAIN_PERCENTAGE', label: 'Floating Gain %' },
              { id: 'DYNAMIC_RISK_ATR_PIPS', label: 'Risk ATR Pips' },
              { id: 'DYNAMIC_RISK_PER_PIP', label: 'Risk / Pip' },
            ].map((opt) => (
              <button
                type="button"
                key={opt.id}
                onClick={() => setLeverageSettings((p) => ({ ...p, recurrentPositionSizingMode: opt.id as any }))}
                className={`py-1 px-2 rounded text-[10px] font-bold uppercase transition-colors ${
                  recurrentSizing === opt.id
                    ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {recurrentSizing === 'WEIGHT_FACTOR' && (
            <label className="flex items-center justify-between text-xs text-zinc-300">
              <span>Main Lot Multiplier (x)</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={leverageSettings.recurrentTradeWeightFactor ?? 0.33}
                onChange={(e) =>
                  setLeverageSettings((p) => ({
                    ...p,
                    recurrentTradeWeightFactor: Math.max(0.01, parseFloat(e.target.value) || 0.33),
                  }))
                }
                className="w-20 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs"
              />
            </label>
          )}
          {recurrentSizing === 'FLOATING_GAIN_PERCENTAGE' && (
            <label className="flex items-center justify-between text-xs text-zinc-300">
              <span>% of Floating Gain</span>
              <input
                type="number"
                min="1"
                max="100"
                value={leverageSettings.recurrentFloatingGainPercentage ?? 20}
                onChange={(e) =>
                  setLeverageSettings((p) => ({
                    ...p,
                    recurrentFloatingGainPercentage: Math.max(1, parseFloat(e.target.value) || 20),
                  }))
                }
                className="w-20 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs"
              />
            </label>
          )}
          {recurrentSizing === 'DYNAMIC_RISK_ATR_PIPS' && (
            <label className="flex items-center justify-between text-xs text-zinc-300">
              <span>Recurrent ATR Risk (%)</span>
              <input
                type="number"
                step="0.5"
                min="0.1"
                max="100"
                value={leverageSettings.recurrentRiskAtrPipsPercentage ?? leverageSettings.dynamicRiskAtrPipsPercentage ?? 2}
                onChange={(e) =>
                  setLeverageSettings((p) => ({
                    ...p,
                    recurrentRiskAtrPipsPercentage: Math.max(0.1, parseFloat(e.target.value) || 2),
                  }))
                }
                className="w-20 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs"
              />
            </label>
          )}
          {recurrentSizing === 'DYNAMIC_RISK_PER_PIP' && (
            <div className="flex gap-2">
              <select
                value={leverageSettings.recurrentRiskPerPipType || 'value'}
                onChange={(e) =>
                  setLeverageSettings((p) => ({ ...p, recurrentRiskPerPipType: e.target.value as 'percentage' | 'value' }))
                }
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs"
              >
                <option value="percentage">% of Bal</option>
                <option value="value">Fixed Amt</option>
              </select>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={
                  (leverageSettings.recurrentRiskPerPipType || 'value') === 'percentage'
                    ? leverageSettings.recurrentRiskPerPipPercentage ?? 1
                    : leverageSettings.recurrentRiskPerPipValue ?? 1
                }
                onChange={(e) => {
                  const v = Math.max(0.1, parseFloat(e.target.value) || 0.1);
                  setLeverageSettings((p) =>
                    (p.recurrentRiskPerPipType || 'value') === 'percentage'
                      ? { ...p, recurrentRiskPerPipPercentage: v }
                      : { ...p, recurrentRiskPerPipValue: v }
                  );
                }}
                className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs"
              />
            </div>
          )}
        </div>
      </PhaseAccordion>

      {/* Phase 2: Recurrent Behavior & Execution Logic */}
      <PhaseAccordion
        phase="P2"
        title="Recurrent Behavior & Pyramiding"
        subtitle={isRecurrent ? `Active · Max ${rParams.countToExecute || 1} scale-ins` : 'Disabled'}
        defaultOpen={isRecurrent}
      >
        <label className="flex items-center justify-between rounded-lg border border-purple-500/30 bg-purple-950/20 px-3 py-2 cursor-pointer">
          <div>
            <span className="text-xs font-bold text-purple-300">Enable Recurrent Trading</span>
            <p className="text-[10px] text-zinc-400">Scale-ins / pyramiding onto an active Main Trade</p>
          </div>
          <input
            type="checkbox"
            checked={isRecurrent}
            onChange={(e) => setTradingConfig((prev) => ({ ...prev, isRecurrentTradeActive: e.target.checked }))}
            className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
          />
        </label>

        <div className={`space-y-3 ${!isRecurrent ? 'opacity-50 pointer-events-none' : ''}`}>
          <label className="flex items-center justify-between text-xs text-zinc-200">
            <span>Max Recurrent Orders</span>
            <input
              type="number"
              min="1"
              value={rParams.countToExecute || 1}
              onChange={(e) => updateRecurrent({ countToExecute: Math.max(1, parseInt(e.target.value, 10) || 1) })}
              className="w-20 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs"
            />
          </label>

          {/* Conditions */}
          <div className="space-y-1.5 border-t border-zinc-800 pt-2 text-[11px] text-zinc-300">
            <span className="block text-[10px] font-bold uppercase text-zinc-400">Entry Gate Conditions</span>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rParams.onlyExecuteIfLatestTradeInSurplus ?? true}
                onChange={(e) => updateRecurrent({ onlyExecuteIfLatestTradeInSurplus: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
              />
              Latest Trade in Surplus
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={!!rParams.onlyExecuteIfSqueezeMomentumValid}
                onChange={(e) => updateRecurrent({ onlyExecuteIfSqueezeMomentumValid: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
              />
              Squeeze Momentum Valid
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={!!rParams.onlyExecuteIfTrendStrengthFavorable}
                onChange={(e) => updateRecurrent({ onlyExecuteIfTrendStrengthFavorable: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
              />
              Trend Strength Favorable
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={!!rParams.onlyExecuteIfHeikinAshiFavorable}
                onChange={(e) => updateRecurrent({ onlyExecuteIfHeikinAshiFavorable: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
              />
              Smoothed Heikin Ashi Favorable
            </label>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={(rParams.adxFilterThreshold ?? 0) > 0}
                  onChange={(e) => updateRecurrent({ adxFilterThreshold: e.target.checked ? 18 : 0 })}
                  className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
                />
                ADX Filter (≥)
              </label>
              {(rParams.adxFilterThreshold ?? 0) > 0 && (
                <input
                  type="number"
                  value={rParams.adxFilterThreshold ?? 18}
                  onChange={(e) => updateRecurrent({ adxFilterThreshold: parseInt(e.target.value, 10) || 18 })}
                  className="w-16 rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-xs"
                />
              )}
            </div>
          </div>

          {/* Entry Triggers */}
          <div className="space-y-2 border-t border-zinc-800 pt-2 text-[11px]">
            <span className="block text-[10px] font-bold uppercase text-zinc-400">Triggers (Pips / Patterns / Time)</span>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] text-zinc-400">Entry on Pips Favor</span>
                <input
                  type="number"
                  min="0"
                  placeholder="0 = off"
                  value={rParams.entryOnPipsFavor || ''}
                  onChange={(e) => updateRecurrent({ entryOnPipsFavor: parseInt(e.target.value, 10) || undefined })}
                  className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] text-zinc-400">Exit after N Pips</span>
                <input
                  type="number"
                  min="0"
                  placeholder="0 = off"
                  value={rParams.exitAfterNPips || ''}
                  onChange={(e) => updateRecurrent({ exitAfterNPips: parseInt(e.target.value, 10) || undefined })}
                  className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] text-zinc-400">Entry Fixed Sec</span>
                <input
                  type="number"
                  min="0"
                  value={rParams.entryAfterNSeconds || ''}
                  onChange={(e) => updateRecurrent({ entryAfterNSeconds: parseInt(e.target.value, 10) || undefined })}
                  className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] text-zinc-400">Entry Candles</span>
                <input
                  type="number"
                  min="0"
                  value={rParams.entryAfterNCandles || ''}
                  onChange={(e) => updateRecurrent({ entryAfterNCandles: parseInt(e.target.value, 10) || undefined })}
                  className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs"
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={!!rParams.entryOnMainTradeTrail}
                onChange={(e) => updateRecurrent({ entryOnMainTradeTrail: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
              />
              Entry on Main Trade SL Trail
            </label>
            <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={!!rParams.entryOnTrendRevert}
                onChange={(e) => updateRecurrent({ entryOnTrendRevert: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
              />
              Entry on Trend Strength Revert
            </label>
            <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={!!rParams.entryOnCandlesRevert}
                onChange={(e) => updateRecurrent({ entryOnCandlesRevert: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
              />
              Entry on Smoothing HA Revert
            </label>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!rParams.entryOnCandlePattern}
                  onChange={(e) => updateRecurrent({ entryOnCandlePattern: e.target.checked })}
                  className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
                />
                Candle Pattern Entry
              </label>
              {rParams.entryOnCandlePattern && (
                <select
                  value={rParams.entryOnCandlePatternSource || 'any'}
                  onChange={(e) => updateRecurrent({ entryOnCandlePatternSource: e.target.value as any })}
                  className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-[10px]"
                >
                  <option value="any">Any</option>
                  <option value="alpha">Alpha</option>
                  <option value="beta">Beta</option>
                  <option value="delta">Delta</option>
                </select>
              )}
            </div>
          </div>

          {/* Lifecycle & Close-Out Automation */}
          <div className="space-y-1.5 border-t border-zinc-800 pt-2 text-[11px] text-zinc-300">
            <span className="block text-[10px] font-bold uppercase text-zinc-400">Close-Out Automation</span>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={!!rParams.closeAlongsideMainTrade}
                onChange={(e) => updateRecurrent({ closeAlongsideMainTrade: e.target.checked })}
                className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
              />
              Close All Recurrent Alongside Main Trade
            </label>
            {rParams.closeAlongsideMainTrade && (
              <div className="pl-5 space-y-1 text-[10px] text-zinc-400">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!rParams.closeAllRecurrentOnPartialExit}
                    onChange={(e) =>
                      updateRecurrent({
                        closeAllRecurrentOnPartialExit: e.target.checked,
                        closePctRecurrentOnPartialExitActive: e.target.checked
                          ? false
                          : rParams.closePctRecurrentOnPartialExitActive,
                      })
                    }
                    className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
                  />
                  Close All on Partial Main Exit
                </label>
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!rParams.closePctRecurrentOnPartialExitActive}
                      onChange={(e) =>
                        updateRecurrent({
                          closePctRecurrentOnPartialExitActive: e.target.checked,
                          closeAllRecurrentOnPartialExit: e.target.checked
                            ? false
                            : rParams.closeAllRecurrentOnPartialExit,
                        })
                      }
                      className="rounded bg-zinc-800 border-zinc-700 text-purple-500"
                    />
                    Close % on Partial Exit
                  </label>
                  {rParams.closePctRecurrentOnPartialExitActive && (
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={rParams.closePctRecurrentPercentage ?? 50}
                      onChange={(e) =>
                        updateRecurrent({ closePctRecurrentPercentage: parseInt(e.target.value, 10) || 50 })
                      }
                      className="w-14 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-[10px]"
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </PhaseAccordion>
    </div>
  );
};
