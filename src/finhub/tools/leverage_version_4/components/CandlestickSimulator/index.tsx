import React, { useState } from 'react';
import { formatInterval } from '../../functions/api/rules/dataSourceRules';

const TradeLogBook = React.lazy(() => import('../TradeLogBook').then(module => ({ default: module.TradeLogBook })));
const FeatureLogBook = React.lazy(() => import('../FeatureLogBook').then(module => ({ default: module.FeatureLogBook })));

import { CandlestickSimulatorCanvas } from '../CandlestickSimulatorCanvas';
import { SimulatorControls } from '../simulator/SimulatorControls';
import { TradingConfiguration } from '../simulator/TradingConfiguration';
import { ManualControls } from '../simulator/ManualControls';
import { TradingPanelLeverageSettings } from '../simulator/TradingPanelLeverageSettings';
import { TradingPanelAccountSettings } from '../simulator/TradingPanelAccountSettings';
import { TradingPanelTradeSettings } from '../simulator/TradingPanelTradeSettings';
import { TradingPanelVisibility } from '../simulator/TradingPanelVisibility';
import { TradingPanelVolatilityRegime } from '../simulator/TradingPanelVolatilityRegime';
import { TradingPanelTrendStrength } from '../simulator/TradingPanelTrendStrength';
import { TradingPanelIndicatorLog } from '../simulator/TradingPanelIndicatorLog';
import { TradingPanelHFTMode } from '../simulator/TradingPanelHFTMode';
import { TradingPanelConsoleLog } from '../simulator/TradingPanelConsoleLog';
import { TradingPanelTimeFilter } from '../simulator/TradingPanelTimeFilter';
import { TradingPanelStopLossModifier } from '../simulator/TradingPanelStopLossModifier';
import { AccountInfo } from '../simulator/AccountInfo';

import { CandlestickSimulatorProps } from './types';
import { useSimulatorEngine } from './useSimulatorEngine';

export * from './types';

export const CandlestickSimulator: React.FC<CandlestickSimulatorProps> = ({ config }) => {
  const [panelTab, setPanelTab] = useState<'trading' | 'settings' | 'leverage' | 'account' | 'visibility' | 'indicatorLog' | 'hftMode' | 'consoleLog' | 'timeFilter' | 'stopLossModifier'>('trading');
  const [isPanelOpen, setIsPanelOpen] = useState(false);

  const {
    tradingEnabled,
    setTradingEnabled,
    data,
    betaData,
    deltaData,
    simulationIndex,
    setSimulationIndex,
    isPlaying,
    setIsPlaying,
    playbackSpeedMs,
    setPlaybackSpeedMs,
    betaIndex,
    deltaIndex,
    simulationMode,
    stableConfig,
    computedIndicators,
    alphaInterval,
    betaInterval,
    deltaInterval,
    trades,
    displayTrades,
    hasActiveTrade,
    handleManualTrade,
    handleManualExit,
    handleManualCloseTrade,
    handleReset,
    exportBacktestJSON,
    handleLoadConfig,
    isVisibilityLogActive,
    tradingConfig,
    setTradingConfig,
    dataSettings,
    visibilitySettings,
  } = useSimulatorEngine(config);

  return (
    <div className="w-full h-full flex flex-col min-h-0 gap-4">
      <div className="w-full shrink-0 flex flex-col bg-zinc-900/60 border border-zinc-800 shadow-inner rounded-xl overflow-hidden">
        <SimulatorControls 
          tradingEnabled={tradingEnabled}
          onTradingToggle={setTradingEnabled}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying(!isPlaying)}
          onStepBack={() => setSimulationIndex(Math.max(50, simulationIndex - 1))}
          onStepForward={() => setSimulationIndex(Math.min(data.length - 1, simulationIndex + 1))}
          onReset={() => {
            handleReset(setSimulationIndex);
          }}
          typeName={config.type}
          isPanelOpen={isPanelOpen}
          onTogglePanel={() => setIsPanelOpen(!isPanelOpen)}
          playbackSpeedMs={playbackSpeedMs}
          setPlaybackSpeedMs={setPlaybackSpeedMs}
          onLoadConfig={handleLoadConfig}
          onExportConfig={exportBacktestJSON}
        />

        {isPanelOpen && (
          <div className="border-t border-zinc-800 bg-zinc-800/20 shrink-0">
            <div className="flex border-b border-zinc-800/50 flex-wrap overflow-hidden items-center justify-between">
              <div className="flex flex-wrap overflow-hidden">
                 <button onClick={() => setPanelTab('trading')} className={`px-4 py-2 text-xs font-semibold ${panelTab === 'trading' ? 'text-cyan-400 border-b-2 border-cyan-400' : 'text-zinc-400 hover:text-zinc-200'}`}>Trading & Controls</button>
                 <button onClick={() => setPanelTab('settings')} className={`px-4 py-2 text-xs font-semibold ${panelTab === 'settings' ? 'text-cyan-400 border-b-2 border-cyan-400' : 'text-zinc-400 hover:text-zinc-200'}`}>Trade Settings</button>
                 <button onClick={() => setPanelTab('leverage')} className={`px-4 py-2 text-xs font-semibold ${panelTab === 'leverage' ? 'text-cyan-400 border-b-2 border-cyan-400' : 'text-zinc-400 hover:text-zinc-200'}`}>Leverage Mode</button>
                 <button onClick={() => setPanelTab('account')} className={`px-4 py-2 text-xs font-semibold ${panelTab === 'account' ? 'text-cyan-400 border-b-2 border-cyan-400' : 'text-zinc-400 hover:text-zinc-200'}`}>Account Settings</button>
                 <button onClick={() => setPanelTab('visibility')} className={`px-4 py-2 text-xs font-semibold ${panelTab === 'visibility' ? 'text-cyan-400 border-b-2 border-cyan-400' : 'text-zinc-400 hover:text-zinc-200'}`}>Visibility</button>
                 <button onClick={() => setPanelTab('indicatorLog')} className={`px-4 py-2 text-xs font-semibold ${panelTab === 'indicatorLog' ? 'text-cyan-400 border-b-2 border-cyan-400' : 'text-zinc-400 hover:text-zinc-200'}`}>Indicator Log</button>
                 <button onClick={() => setPanelTab('hftMode')} className={`px-4 py-2 text-xs font-semibold ${panelTab === 'hftMode' ? 'text-emerald-400 border-b-2 border-emerald-400' : 'text-zinc-400 hover:text-zinc-200'}`}>HFT Mode</button>
                 <button onClick={() => setPanelTab('timeFilter')} className={`px-4 py-2 text-xs font-semibold ${panelTab === 'timeFilter' ? 'text-pink-400 border-b-2 border-pink-400' : 'text-zinc-400 hover:text-zinc-200'}`}>Time Filter</button>
                 <button onClick={() => setPanelTab('stopLossModifier')} className={`px-4 py-2 text-xs font-semibold ${panelTab === 'stopLossModifier' ? 'text-purple-400 border-b-2 border-purple-400' : 'text-zinc-400 hover:text-zinc-200'}`}>SL Modifiers</button>
                 <button onClick={() => setPanelTab('consoleLog')} className={`px-4 py-2 text-xs font-semibold ${panelTab === 'consoleLog' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-zinc-400 hover:text-zinc-200'}`}>Dev Console</button>
              </div>
            </div>
            <div className="p-4">
              {panelTab === 'trading' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                   <TradingConfiguration 
                     config={tradingConfig} 
                     onChange={(c) => setTradingConfig((prev: any) => ({ ...prev, ...c }))} 
                     latestPrice={data[simulationIndex]?.close}
                     stops={computedIndicators?.stops}
                     assetType={dataSettings.asset as string}
                     simulationIndex={simulationIndex}
                   />
                   <ManualControls 
                     hasActiveTrade={hasActiveTrade} 
                     isPlaying={isPlaying} 
                     tradeBreaker={tradingConfig.tradeBreaker}
                     onTrade={handleManualTrade} 
                     onExit={handleManualExit} 
                     onReset={() => {
                       handleReset(setSimulationIndex);
                     }}
                   />
                </div>
              )}
              {panelTab === 'settings' && <TradingPanelTradeSettings />}
              {panelTab === 'leverage' && <TradingPanelLeverageSettings alphaData={data} />}
              {panelTab === 'account' && <TradingPanelAccountSettings />}
              {panelTab === 'visibility' && <TradingPanelVisibility />}
              {panelTab === 'timeFilter' && <TradingPanelTimeFilter />}
              {panelTab === 'stopLossModifier' && <TradingPanelStopLossModifier />}
              {panelTab === 'hftMode' && <TradingPanelHFTMode />}
              {panelTab === 'consoleLog' && <TradingPanelConsoleLog />}
              {panelTab === 'indicatorLog' && (
                <TradingPanelIndicatorLog 
                  alphaData={data} 
                  betaData={betaData} 
                  deltaData={deltaData}
                  simulationIndex={simulationIndex} 
                  betaIndex={betaIndex} 
                  deltaIndex={deltaIndex}
                  config={stableConfig}
                />
              )}
            </div>
          </div>
        )}
      </div>

      <div className="w-full flex-1 flex flex-col bg-zinc-900/60 border border-zinc-800 shadow-inner rounded-xl overflow-y-auto custom-scrollbar min-h-0">
        <div className={`relative w-full flex flex-col min-h-max`}>
          <div className="p-4 border-b border-zinc-800 flex flex-col gap-4">
             <TradingPanelVolatilityRegime 
               alphaData={data}
               betaData={betaData}
               deltaData={deltaData}
               alphaIndex={simulationIndex}
               betaIndex={betaIndex}
               deltaIndex={deltaIndex}
               alphaInterval={alphaInterval}
               betaInterval={betaInterval}
               deltaInterval={deltaInterval}
             />
             {visibilitySettings.trendStrengthVisible && (
               <>
                 <div className="h-px w-full bg-zinc-800/50" />
                 <TradingPanelTrendStrength 
                   alphaData={data}
                   betaData={betaData}
                   deltaData={deltaData}
                   alphaIndex={simulationIndex}
                   betaIndex={betaIndex}
                   deltaIndex={deltaIndex}
                   alphaInterval={alphaInterval}
                   betaInterval={betaInterval}
                   deltaInterval={deltaInterval}
                 />
               </>
             )}
          </div>
          {(dataSettings.showAlpha && visibilitySettings.alphaVisible) && (
            <div className="w-full h-[550px] relative shrink-0 flex flex-col">
              <CandlestickSimulatorCanvas 
                assetName={dataSettings.asset}
                title={`Alpha Base - ${formatInterval(alphaInterval)}`}
                data={data}
                simulationIndex={simulationIndex}
                config={{
                  ...stableConfig,
                  exitAfterNCandlesMin: tradingConfig.exitAfterNCandlesMin,
                  exitAfterNCandlesMax: tradingConfig.exitAfterNCandlesMax,
                  exitAfterNMinutesMin: tradingConfig.exitAfterNMinutesMin,
                  exitAfterNMinutesMax: tradingConfig.exitAfterNMinutesMax,
                  exitAfterNSecondsMin: tradingConfig.exitAfterNSecondsMin,
                  exitAfterNSecondsMax: tradingConfig.exitAfterNSecondsMax,
                }}
                trades={trades}
                tradingEnabled={tradingEnabled}
                useStopLoss={tradingConfig.useStopLoss}
                useADXFilter={tradingConfig.useADXFilter}
                adxThreshold={tradingConfig.adxThreshold}
                useSqueezeFilter={tradingConfig.useSqueezeFilter}
                visibilitySettings={visibilitySettings}
                dataSource="alpha"
              />
            </div>
          )}
          {(visibilitySettings.secondaryChartsVisible !== false && dataSettings.showBeta && visibilitySettings.betaVisible) && (
            <div className={`w-full h-[350px] relative shrink-0 flex flex-col ${(dataSettings.showAlpha && visibilitySettings.alphaVisible) ? 'border-t border-zinc-800' : ''}`}>
              <CandlestickSimulatorCanvas 
                assetName={dataSettings.asset}
                title={`Beta Aggregate - ${formatInterval(betaInterval)}`}
                data={betaData}
                simulationIndex={betaIndex}
                config={stableConfig}
                trades={[]}
                tradingEnabled={false}
                useStopLoss={false}
                hideIndicators={true}
                visibilitySettings={visibilitySettings}
                dataSource="beta"
              />
            </div>
          )}
          {(visibilitySettings.secondaryChartsVisible !== false && dataSettings.showDelta && visibilitySettings.deltaVisible) && (
            <div className={`w-full h-[350px] relative shrink-0 flex flex-col ${((dataSettings.showAlpha && visibilitySettings.alphaVisible) || (dataSettings.showBeta && visibilitySettings.betaVisible)) ? 'border-t border-zinc-800' : ''}`}>
              <CandlestickSimulatorCanvas 
                assetName={dataSettings.asset}
                title={`Delta Layer - ${formatInterval(deltaInterval)}`}
                data={deltaData}
                simulationIndex={deltaIndex}
                config={stableConfig}
                trades={[]}
                tradingEnabled={false}
                useStopLoss={false}
                hideIndicators={true}
                visibilitySettings={visibilitySettings}
                dataSource="delta"
              />
            </div>
          )}
        </div>
      </div>
      {tradingEnabled && (
        <React.Suspense fallback={<div className="p-4 text-center text-zinc-500 font-mono text-xs">Loading Log Books...</div>}>
          <AccountInfo displayTrades={displayTrades} currentPrice={data[simulationIndex]?.close} />
          <TradeLogBook trades={displayTrades} onReset={() => handleReset(setSimulationIndex)} showPips={simulationMode.startsWith('gold_')} currentPrice={data[simulationIndex]?.close} onCloseTrade={handleManualCloseTrade} />
          {isVisibilityLogActive && <FeatureLogBook />}
        </React.Suspense>
      )}
    </div>
  );
};
