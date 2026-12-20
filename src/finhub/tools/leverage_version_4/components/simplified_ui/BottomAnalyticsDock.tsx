import React from 'react';
import { ChevronDown, ChevronUp, FileText, Activity, Database, Terminal } from 'lucide-react';
import { useIndicatorsConfig } from '../../stores/indicators_store';
import { AnalyticsDockTab } from '../../stores/useUISlice';
import { Ohlc } from '../../functions/api/indicators/baseline';
import { Trade } from '../../../types/trading';
import { Config } from '../CandlestickSimulator/types';
import { ToolTab } from '../lab/LabNavigation';

const TradeLogBook = React.lazy(() => import('../TradeLogBook').then((m) => ({ default: m.TradeLogBook })));
const FeatureLogBook = React.lazy(() => import('../FeatureLogBook').then((m) => ({ default: m.FeatureLogBook })));
const MonitorLogPanel = React.lazy(() => import('../lab/MonitorLogPanel').then((m) => ({ default: m.MonitorLogPanel })));
const TradingPanelIndicatorLog = React.lazy(() =>
  import('../simulator/TradingPanelIndicatorLog').then((m) => ({ default: m.TradingPanelIndicatorLog }))
);
const TradingPanelConsoleLog = React.lazy(() =>
  import('../simulator/TradingPanelConsoleLog').then((m) => ({ default: m.TradingPanelConsoleLog }))
);

interface BottomAnalyticsDockProps {
  activeTab: ToolTab;
  displayTrades: Trade[];
  currentPrice?: number;
  showPips: boolean;
  onResetTrades: () => void;
  onCloseTrade: (tradeId: string) => void;
  alphaData: Ohlc[];
  betaData: Ohlc[];
  deltaData: Ohlc[];
  simulationIndex: number;
  betaIndex: number;
  deltaIndex: number;
  stableConfig: Config;
}

export const BottomAnalyticsDock: React.FC<BottomAnalyticsDockProps> = ({
  activeTab,
  displayTrades,
  currentPrice,
  showPips,
  onResetTrades,
  onCloseTrade,
  alphaData,
  betaData,
  deltaData,
  simulationIndex,
  betaIndex,
  deltaIndex,
  stableConfig,
}) => {
  const { bottomDockOpen, setBottomDockOpen, activeDockTab, setActiveDockTab, isVisibilityLogActive } =
    useIndicatorsConfig();

  const tabs: { id: AnalyticsDockTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'trades', label: 'Trade Log', icon: <FileText className="w-3.5 h-3.5" />, badge: displayTrades.length },
    { id: 'monitor', label: 'Signal Monitor', icon: <Activity className="w-3.5 h-3.5" /> },
    { id: 'indicators', label: 'Indicator & ML Log', icon: <Database className="w-3.5 h-3.5" /> },
    { id: 'console', label: 'Dev Console', icon: <Terminal className="w-3.5 h-3.5" /> },
  ];

  return (
    <section
      aria-label="Analytics Dock"
      className="shrink-0 border-t border-zinc-800 bg-zinc-950 flex flex-col"
    >
      {/* Tab Strip (36px) */}
      <div className="flex items-center justify-between px-3 h-9 bg-zinc-900/70">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = bottomDockOpen && activeDockTab === tab.id;
            return (
              <button
                type="button"
                key={tab.id}
                onClick={() => {
                  if (isActive) setBottomDockOpen(false);
                  else setActiveDockTab(tab.id);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-zinc-800 text-[10px] font-mono text-cyan-300 tabular-nums">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setBottomDockOpen((v) => !v)}
          className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-100 px-2 py-1 rounded transition-colors"
          title="Toggle Analytics Dock (])"
        >
          <span>{bottomDockOpen ? 'Collapse' : 'Expand'}</span>
          {bottomDockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Expanded Drawer */}
      {bottomDockOpen && (
        <div className="h-[300px] overflow-y-auto border-t border-zinc-800 bg-zinc-950 p-3 custom-scrollbar">
          <React.Suspense
            fallback={
              <div className="p-4 text-center text-zinc-500 font-mono text-xs">Loading analytics view...</div>
            }
          >
            {activeDockTab === 'trades' && (
              <TradeLogBook
                trades={displayTrades}
                onReset={onResetTrades}
                showPips={showPips}
                currentPrice={currentPrice}
                onCloseTrade={onCloseTrade}
              />
            )}
            {activeDockTab === 'monitor' && <MonitorLogPanel activeTab={activeTab} />}
            {activeDockTab === 'indicators' && (
              <div className="space-y-4">
                <TradingPanelIndicatorLog
                  alphaData={alphaData}
                  betaData={betaData}
                  deltaData={deltaData}
                  simulationIndex={simulationIndex}
                  betaIndex={betaIndex}
                  deltaIndex={deltaIndex}
                  config={stableConfig}
                />
                {isVisibilityLogActive && <FeatureLogBook />}
              </div>
            )}
            {activeDockTab === 'console' && <TradingPanelConsoleLog />}
          </React.Suspense>
        </div>
      )}
    </section>
  );
};
