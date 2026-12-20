import React from 'react';
import { Play, Pause, SkipBack, SkipForward, RotateCcw, ShieldAlert } from 'lucide-react';
import { StatusBadge, SystemButton } from '../../../../../components/designSystem';
import { useIndicatorsConfig } from '../../stores/indicators_store';
import { Trade } from '../../../types/trading';
import { getLeverageAccountInfo } from '../../functions/api/leveragedAccount/getLeverageAccountInfo';
import { collectAllAccountInfo } from '../../functions/api/middleware/collectAllAccountInfo';

interface LiveTelemetryRibbonProps {
  displayTrades: Trade[];
  currentPrice?: number;
  tradingEnabled: boolean;
  onTradingToggle: (enabled: boolean) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onReset: () => void;
  playbackSpeedMs: number;
  setPlaybackSpeedMs: (ms: number) => void;
  hasActiveTrade: boolean;
  onManualTrade: (side: 'LONG' | 'SHORT') => void;
  onManualExit: () => void;
  simulationIndex: number;
  totalBars: number;
}

export const LiveTelemetryRibbon: React.FC<LiveTelemetryRibbonProps> = ({
  displayTrades,
  currentPrice,
  tradingEnabled,
  onTradingToggle,
  isPlaying,
  onTogglePlay,
  onStepBack,
  onStepForward,
  onReset,
  playbackSpeedMs,
  setPlaybackSpeedMs,
  hasActiveTrade,
  onManualTrade,
  onManualExit,
  simulationIndex,
  totalBars,
}) => {
  const { leverageSettings, parallelAccounts, serialTradingEnabled, tradingConfig } = useIndicatorsConfig();

  const acct = getLeverageAccountInfo(displayTrades, leverageSettings);
  const equityGrowthPct =
    leverageSettings.balance > 0 ? ((acct.totalEquity - leverageSettings.balance) / leverageSettings.balance) * 100 : 0;

  let combinedGrowthPct = equityGrowthPct;
  let combinedEquity = acct.totalEquity;
  const hasMultiTopology = (parallelAccounts?.length || 0) > 0 || serialTradingEnabled;

  if (hasMultiTopology && currentPrice !== undefined) {
    const combined = collectAllAccountInfo(
      displayTrades,
      parallelAccounts,
      leverageSettings.balance,
      currentPrice,
      leverageSettings.enabled,
      serialTradingEnabled
    );
    combinedEquity = combined.combinedEquity;
    combinedGrowthPct =
      combined.initialCombinedBalance > 0
        ? ((combined.combinedEquity - combined.initialCombinedBalance) / combined.initialCombinedBalance) * 100
        : 0;
  }

  const openCount = displayTrades.filter((t) => t.status === 'OPEN').length;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900/75 px-3 py-1.5 shrink-0">
      {/* Left: Live Account & Tick Telemetry */}
      <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] uppercase text-zinc-500">Bar</span>
          <span className="text-zinc-200 font-semibold">
            {simulationIndex}/{Math.max(0, totalBars - 1)}
          </span>
          {currentPrice !== undefined && (
            <span className="text-cyan-300 font-bold ml-1">@{currentPrice.toFixed(2)}</span>
          )}
        </div>

        <div className="h-3.5 w-px bg-zinc-800" />

        {leverageSettings.enabled ? (
          <>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase text-zinc-500">Bal</span>
              <span className="text-zinc-100 font-semibold">
                {acct.currency}
                {acct.totalBalance.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase text-zinc-500">PnL</span>
              <span className={acct.openFloatingPnL >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                {acct.openFloatingPnL >= 0 ? '+' : ''}
                {acct.currency}
                {acct.openFloatingPnL.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase text-zinc-500">Eq</span>
              <span className="text-cyan-300 font-semibold">
                {acct.currency}
                {acct.totalEquity.toFixed(2)}
              </span>
              <span className={`text-[10px] ${equityGrowthPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                ({equityGrowthPct >= 0 ? '+' : ''}
                {equityGrowthPct.toFixed(1)}%)
              </span>
            </div>
            <div className="hidden lg:flex items-center gap-1.5">
              <span className="text-[10px] uppercase text-zinc-500">Free</span>
              <span className={acct.freeMargin >= 0 ? 'text-zinc-300' : 'text-rose-400'}>
                {acct.currency}
                {acct.freeMargin.toFixed(2)}
              </span>
            </div>
            {hasMultiTopology && (
              <div className="hidden xl:flex items-center gap-1.5 px-2 py-0.5 rounded bg-purple-950/30 border border-purple-800/40">
                <span className="text-[10px] text-purple-300 uppercase">All Accts</span>
                <span className="text-purple-200 font-semibold">
                  {acct.currency}
                  {combinedEquity.toFixed(0)} ({combinedGrowthPct >= 0 ? '+' : ''}
                  {combinedGrowthPct.toFixed(1)}%)
                </span>
              </div>
            )}
          </>
        ) : (
          <span className="text-[11px] text-zinc-400">
            Spot / Points Mode · Open Trades: <strong className="text-zinc-200">{openCount}</strong>
          </span>
        )}

        {tradingConfig.tradeBreaker && (
          <StatusBadge status="error">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase">
              <ShieldAlert className="w-3 h-3" />
              Breaker On
            </span>
          </StatusBadge>
        )}
      </div>

      {/* Right: Playback + Arm Auto-Trading + Manual Quick Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-zinc-800 bg-zinc-950 text-xs font-semibold text-cyan-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={tradingEnabled}
            onChange={(e) => onTradingToggle(e.target.checked)}
            className="rounded bg-zinc-800 border-zinc-700 text-cyan-500 focus:ring-cyan-500"
          />
          <span>Auto-Trade</span>
        </label>

        <div className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-zinc-800 bg-zinc-950">
          <span className="text-[10px] font-mono text-zinc-400 hidden sm:inline tabular-nums">{playbackSpeedMs}ms</span>
          <input
            aria-label="Playback speed"
            type="range"
            min="50"
            max="2000"
            step="50"
            value={playbackSpeedMs}
            onChange={(e) => setPlaybackSpeedMs(parseInt(e.target.value, 10))}
            className="w-16 sm:w-20 h-1 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
          />
        </div>

        <div className="flex items-center gap-1">
          <SystemButton
            variant="primary"
            size="sm"
            onClick={onTogglePlay}
            className="!min-h-[30px] !px-2.5 !py-1 !text-xs"
            title="Play / Pause (Space)"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </SystemButton>
          <SystemButton
            variant="secondary"
            size="sm"
            onClick={onStepBack}
            aria-label="Step Back"
            title="Step Back (Left Arrow)"
            className="!min-h-[30px] !px-2 !py-1"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </SystemButton>
          <SystemButton
            variant="secondary"
            size="sm"
            onClick={onStepForward}
            aria-label="Step Forward"
            title="Step Forward (Right Arrow)"
            className="!min-h-[30px] !px-2 !py-1"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </SystemButton>
          <SystemButton
            variant="danger"
            size="sm"
            onClick={onReset}
            title="Reset Simulation & Trades"
            className="!min-h-[30px] !px-2 !py-1 !text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </SystemButton>
        </div>

        <div className="h-3.5 w-px bg-zinc-800 hidden sm:block" />

        <div className="flex items-center gap-1">
          <SystemButton
            variant="secondary"
            size="sm"
            disabled={hasActiveTrade || !isPlaying || !!tradingConfig.tradeBreaker}
            onClick={() => onManualTrade('LONG')}
            style={{
              minHeight: 30,
              padding: '4px 10px',
              fontSize: 12,
              background: 'rgba(16, 185, 129, 0.18)',
              borderColor: 'rgba(16, 185, 129, 0.45)',
              color: '#6ee7b7',
            }}
          >
            Buy
          </SystemButton>
          <SystemButton
            variant="secondary"
            size="sm"
            disabled={hasActiveTrade || !isPlaying || !!tradingConfig.tradeBreaker}
            onClick={() => onManualTrade('SHORT')}
            style={{
              minHeight: 30,
              padding: '4px 10px',
              fontSize: 12,
              background: 'rgba(244, 63, 94, 0.18)',
              borderColor: 'rgba(244, 63, 94, 0.45)',
              color: '#fda4af',
            }}
          >
            Sell
          </SystemButton>
          {hasActiveTrade && (
            <SystemButton
              variant="secondary"
              size="sm"
              onClick={onManualExit}
              style={{ minHeight: 30, padding: '4px 10px', fontSize: 12 }}
            >
              Exit
            </SystemButton>
          )}
        </div>
      </div>
    </div>
  );
};
