import React, { useEffect, useMemo } from 'react';
import { tokenStyles } from '../../../../../components/designSystem';
import { useIndicatorsConfig } from '../../stores/indicators_store';
import { ToolTab } from '../lab/LabNavigation';
import { CandlestickSimulatorCanvas } from '../CandlestickSimulatorCanvas';
import { useSimulatorEngine } from '../CandlestickSimulator/useSimulatorEngine';
import { formatInterval } from '../../functions/api/rules/dataSourceRules';
import { resolveSimulatorConfig } from './resolveSimulatorConfig';
import { TopCommandBar } from './TopCommandBar';
import { LiveTelemetryRibbon } from './LiveTelemetryRibbon';
import { ChartHudOverlay } from './ChartHudOverlay';
import { RightInspectorDrawer } from './RightInspectorDrawer';
import { BottomAnalyticsDock } from './BottomAnalyticsDock';

interface SimplifiedWorkspaceShellProps {
  activeTab: ToolTab;
  onTabChange: (tab: ToolTab) => void;
  isParallelModeActive?: boolean;
  onToggleParallelMode?: () => void;
}

export const SimplifiedWorkspaceShell: React.FC<SimplifiedWorkspaceShellProps> = ({
  activeTab,
  onTabChange,
  isParallelModeActive,
  onToggleParallelMode,
}) => {
  const {
    tradingConfig,
    indicatorSettings,
    setInspectorOpen,
    setBottomDockOpen,
    inspectorOpen,
    bottomDockOpen,
  } = useIndicatorsConfig();

  const simulatorConfig = useMemo(
    () => resolveSimulatorConfig(activeTab, tradingConfig, indicatorSettings),
    [activeTab, tradingConfig, indicatorSettings]
  );

  const engine = useSimulatorEngine(simulatorConfig);

  // Keyboard ergonomics outside form inputs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        engine.setIsPlaying((p) => !p);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        engine.setSimulationIndex((idx) => Math.max(50, idx - 1));
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        engine.setSimulationIndex((idx) => Math.min(Math.max(0, engine.data.length - 1), idx + 1));
      } else if (e.key === '[') {
        setInspectorOpen((v) => !v);
      } else if (e.key === ']') {
        setBottomDockOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [engine.data.length, engine.setIsPlaying, engine.setSimulationIndex, setInspectorOpen, setBottomDockOpen]);

  const showAlpha = engine.dataSettings.showAlpha && engine.visibilitySettings.alphaVisible;
  const showBeta =
    engine.visibilitySettings.secondaryChartsVisible !== false &&
    engine.dataSettings.showBeta &&
    engine.visibilitySettings.betaVisible;
  const showDelta =
    engine.visibilitySettings.secondaryChartsVisible !== false &&
    engine.dataSettings.showDelta &&
    engine.visibilitySettings.deltaVisible;

  const alphaHeightClass =
    showBeta || showDelta
      ? 'h-[340px] xl:h-[380px]'
      : bottomDockOpen
        ? 'h-full min-h-[260px]'
        : 'h-full min-h-[400px]';

  return (
    <div
      style={tokenStyles}
      className="w-full h-[calc(100vh-285px)] min-h-[540px] max-h-[760px] flex flex-col bg-zinc-950 text-zinc-100 rounded-xl border border-zinc-800 overflow-hidden shadow-2xl"
    >
      <TopCommandBar
        activeTab={activeTab}
        onTabChange={onTabChange}
        currentSessionState={engine.currentSessionState}
        isParallelModeActive={isParallelModeActive}
        onToggleParallelMode={onToggleParallelMode}
      />

      <LiveTelemetryRibbon
        displayTrades={engine.displayTrades}
        currentPrice={engine.data[engine.simulationIndex]?.close}
        tradingEnabled={engine.tradingEnabled}
        onTradingToggle={engine.setTradingEnabled}
        isPlaying={engine.isPlaying}
        onTogglePlay={() => engine.setIsPlaying(!engine.isPlaying)}
        onStepBack={() => engine.setSimulationIndex(Math.max(50, engine.simulationIndex - 1))}
        onStepForward={() => engine.setSimulationIndex(Math.min(engine.data.length - 1, engine.simulationIndex + 1))}
        onReset={() => engine.handleReset(engine.setSimulationIndex)}
        playbackSpeedMs={engine.playbackSpeedMs}
        setPlaybackSpeedMs={engine.setPlaybackSpeedMs}
        hasActiveTrade={engine.hasActiveTrade}
        onManualTrade={engine.handleManualTrade}
        onManualExit={engine.handleManualExit}
        simulationIndex={engine.simulationIndex}
        totalBars={engine.data.length}
      />

      {/* Primary Split Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left/Center Chart Viewport */}
        <main
          className={`flex-1 flex flex-col min-w-0 min-h-0 overflow-y-auto custom-scrollbar bg-zinc-900/35 ${
            inspectorOpen ? '' : 'w-full'
          }`}
        >
          {showAlpha && (
            <div className={`relative w-full ${alphaHeightClass} flex flex-col shrink-0 lg:shrink`}>
              <ChartHudOverlay
                alphaData={engine.data}
                betaData={engine.betaData}
                deltaData={engine.deltaData}
                alphaIndex={engine.simulationIndex}
                betaIndex={engine.betaIndex}
                deltaIndex={engine.deltaIndex}
              />
              <CandlestickSimulatorCanvas
                assetName={engine.dataSettings.asset as string}
                title={`Alpha Base · ${formatInterval(engine.alphaInterval)}`}
                data={engine.data}
                simulationIndex={engine.simulationIndex}
                config={{
                  ...engine.stableConfig,
                  exitAfterNCandlesMin: engine.tradingConfig.exitAfterNCandlesMin,
                  exitAfterNCandlesMax: engine.tradingConfig.exitAfterNCandlesMax,
                  exitAfterNMinutesMin: engine.tradingConfig.exitAfterNMinutesMin,
                  exitAfterNMinutesMax: engine.tradingConfig.exitAfterNMinutesMax,
                  exitAfterNSecondsMin: engine.tradingConfig.exitAfterNSecondsMin,
                  exitAfterNSecondsMax: engine.tradingConfig.exitAfterNSecondsMax,
                }}
                trades={engine.trades}
                tradingEnabled={engine.tradingEnabled}
                useStopLoss={engine.tradingConfig.useStopLoss}
                useADXFilter={engine.tradingConfig.useADXFilter}
                adxThreshold={engine.tradingConfig.adxThreshold}
                useSqueezeFilter={engine.tradingConfig.useSqueezeFilter}
                visibilitySettings={engine.visibilitySettings}
                dataSource="alpha"
              />
            </div>
          )}

          {showBeta && (
            <div className="w-full h-[280px] relative shrink-0 flex flex-col border-t border-zinc-800">
              <CandlestickSimulatorCanvas
                assetName={engine.dataSettings.asset as string}
                title={`Beta Aggregate · ${formatInterval(engine.betaInterval)}`}
                data={engine.betaData}
                simulationIndex={engine.betaIndex}
                config={engine.stableConfig}
                trades={[]}
                tradingEnabled={false}
                useStopLoss={false}
                hideIndicators={true}
                visibilitySettings={engine.visibilitySettings}
                dataSource="beta"
              />
            </div>
          )}

          {showDelta && (
            <div className="w-full h-[280px] relative shrink-0 flex flex-col border-t border-zinc-800">
              <CandlestickSimulatorCanvas
                assetName={engine.dataSettings.asset as string}
                title={`Delta Layer · ${formatInterval(engine.deltaInterval)}`}
                data={engine.deltaData}
                simulationIndex={engine.deltaIndex}
                config={engine.stableConfig}
                trades={[]}
                tradingEnabled={false}
                useStopLoss={false}
                hideIndicators={true}
                visibilitySettings={engine.visibilitySettings}
                dataSource="delta"
              />
            </div>
          )}
        </main>

        {/* Right 3-Pillar Configuration Inspector */}
        <RightInspectorDrawer
          activeTab={activeTab}
          onTabChange={onTabChange}
          alphaData={engine.data}
          betaData={engine.betaData}
          deltaData={engine.deltaData}
          alphaInterval={engine.alphaInterval}
          displayTrades={engine.displayTrades}
          onLoadConfig={engine.handleLoadConfig}
          onExportConfig={engine.exportBacktestJSON}
        />
      </div>

      {/* Bottom Collapsible Analytics Dock */}
      <BottomAnalyticsDock
        activeTab={activeTab}
        displayTrades={engine.displayTrades}
        currentPrice={engine.data[engine.simulationIndex]?.close}
        showPips={engine.simulationMode.startsWith('gold_')}
        onResetTrades={() => engine.handleReset(engine.setSimulationIndex)}
        onCloseTrade={engine.handleManualCloseTrade}
        alphaData={engine.data}
        betaData={engine.betaData}
        deltaData={engine.deltaData}
        simulationIndex={engine.simulationIndex}
        betaIndex={engine.betaIndex}
        deltaIndex={engine.deltaIndex}
        stableConfig={engine.stableConfig}
      />
    </div>
  );
};
