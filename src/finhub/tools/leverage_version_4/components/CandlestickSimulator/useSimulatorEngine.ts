import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useIndicatorsStore } from '../../stores/indicators_store';
import { getBaseInterval, getLowestActiveIntervalDelay } from '../../functions/api/rules/dataSourceRules';
import { collectAllAccountInfo } from '../../functions/api/middleware/collectAllAccountInfo';
import { shouldActivateTradeBreaker, checkCountBasedTradeBreaker } from '../../functions/api/tradeBreaker/tradeBreakerByEquity';
import { exportConfigUtility } from '../../functions/api/utility/exportConfigUtility';
import { loadConfigUtility } from '../../functions/api/utility/loadConfigUtility';
import { calculateTradeMetrics } from '../../functions/api/utility/metricsCalculator';
import { Config } from './types';
import { useSimulatorState } from './useSimulatorState';
import { useComputedIndicators } from './useComputedIndicators';
import { useTradeEvaluation } from './useTradeEvaluation';
import { useTradeManagement } from './useTradeManagement';
import { isMainTrade } from '../../functions/api/tradeState/fetchLatestTradeState';
import { createFeatureLogEntry } from '../../functions/api/indicatorLog/featureLogBook';
import { fetchIndicatorAlpha } from '../../functions/api/indicatorState/fetchIndicatorAlpha';
import { fetchLastTradeOutcome } from '../../functions/api/tradeState/fetchLastTradeOutcome';
import { GOLD_ONLY_PRESETS, GoldPresetName } from '../../functions/api/data_source/goldPresetAdjustments';
import { NASDAQ100_PRESETS, NasdaqPresetName } from '../../functions/api/data_source/nasdaq100SimulationPresets';
import { OIL_PRESETS, OilPresetName } from '../../functions/api/data_source/oilSimulationPresets';
import { OHLCSimulationParams, DEFAULT_OHLC_PARAMS } from '../../functions/api/data_source/simulationDataOhlcParameter';
import { TradingSessionState } from '../../functions/api/indicators/integral/tradingSession';

const isPresetActive = (presetParams: OHLCSimulationParams, currentParams: OHLCSimulationParams) => {
  return (
    Math.abs(presetParams.drift - currentParams.drift) < 1e-7 &&
    Math.abs(presetParams.volatility - currentParams.volatility) < 1e-7 &&
    presetParams.seed === currentParams.seed &&
    Math.abs((presetParams.wick_factor ?? 0.3) - (currentParams.wick_factor ?? 0.3)) < 1e-7 &&
    Math.abs(presetParams.high_low_noise - currentParams.high_low_noise) < 1e-7 &&
    Math.abs(presetParams.side_ways_switch_prob - currentParams.side_ways_switch_prob) < 1e-7 &&
    Math.abs(presetParams.trend_switch_prob - currentParams.trend_switch_prob) < 1e-7
  );
};

export function useSimulatorEngine(config: Config) {
  const [tradingEnabled, setTradingEnabled] = useState(false);

  const {
    tradingConfig,
    setTradingConfig,
    dataSettings,
    setDataSettings,
    leverageSettings,
    setLeverageSettings,
    indicatorSettings,
    setIndicatorSettings,
    visibilitySettings,
    setVisibilitySettings,
    parallelAccounts,
    setParallelAccounts,
    serialTradingEnabled,
    setSerialTradingEnabled,
    isFeatureLogActive,
    isVisibilityLogActive,
    featureLog,
    setFeatureLog,
    heikinAshiSettings,
    setHeikinAshiSettings,
    setLatestPrice,
    setCurrentStops,
    setSimulationIndexGlobal,
    setComputedIndicatorsGlobal,
    indicatorCheckedState,
  } = useIndicatorsStore();

  const simulationMode = dataSettings.simulationMode;

  const {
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
  } = useSimulatorState(
    simulationMode,
    dataSettings.asset as string,
    setTradingConfig,
    dataSettings.betaAggregateFactor,
    dataSettings.deltaAggregateFactor,
    dataSettings.deltaAggregateSource,
    dataSettings.dataSourceType,
    dataSettings.csvRawData
  );

  const configKey = JSON.stringify(config);
  const stableConfig = useMemo(() => config, [configKey]);

  const computedIndicators = useComputedIndicators(
    data,
    betaData,
    deltaData,
    stableConfig,
    tradingConfig,
    indicatorSettings,
    dataSettings.asset as string
  );

  const latencyDelaySeconds = useMemo(() => {
    return getLowestActiveIntervalDelay(
      dataSettings.showAlpha,
      dataSettings.showBeta,
      dataSettings.showDelta,
      simulationMode,
      dataSettings.betaAggregateFactor,
      dataSettings.deltaAggregateFactor,
      dataSettings.deltaAggregateSource
    );
  }, [
    dataSettings.showAlpha,
    dataSettings.showBeta,
    dataSettings.showDelta,
    simulationMode,
    dataSettings.betaAggregateFactor,
    dataSettings.deltaAggregateFactor,
    dataSettings.deltaAggregateSource,
  ]);

  useEffect(() => {
    if (setLatestPrice && data[simulationIndex]) {
      setLatestPrice(data[simulationIndex].close);
    }
  }, [data, simulationIndex, setLatestPrice]);

  const lastSyncRef = useRef<{
    dataLength: number;
    lastTime: number;
    configKey: string;
    settingsKey: string;
    asset: string;
  } | null>(null);

  useEffect(() => {
    if (!computedIndicators) return;

    const dataLength = data.length;
    const lastTime = dataLength > 0 ? data[dataLength - 1].time : 0;
    const settingsKey = JSON.stringify(indicatorSettings);
    const asset = dataSettings.asset as string;

    const needsSync =
      !lastSyncRef.current ||
      lastSyncRef.current.dataLength !== dataLength ||
      lastSyncRef.current.lastTime !== lastTime ||
      lastSyncRef.current.configKey !== configKey ||
      lastSyncRef.current.settingsKey !== settingsKey ||
      lastSyncRef.current.asset !== asset;

    if (needsSync) {
      if (setComputedIndicatorsGlobal) {
        setComputedIndicatorsGlobal(computedIndicators);
      }
      if (setCurrentStops) {
        setCurrentStops(computedIndicators.stops || null);
      }
      lastSyncRef.current = {
        dataLength,
        lastTime,
        configKey,
        settingsKey,
        asset,
      };
    }
  }, [
    computedIndicators,
    data,
    configKey,
    indicatorSettings,
    dataSettings.asset,
    setComputedIndicatorsGlobal,
    setCurrentStops,
  ]);

  useEffect(() => {
    if (setSimulationIndexGlobal) {
      setSimulationIndexGlobal(simulationIndex);
    }
  }, [simulationIndex, setSimulationIndexGlobal]);

  const {
    trades,
    setTrades,
    handleManualTrade,
    handleManualExit,
    handleManualCloseTrade,
    handleReset,
    hasActiveTrade,
    displayTrades,
  } = useTradeManagement(
    data,
    betaData,
    deltaData,
    simulationIndex,
    tradingConfig,
    leverageSettings,
    latencyDelaySeconds,
    simulationMode,
    parallelAccounts,
    dataSettings.asset,
    serialTradingEnabled
  );

  const combinedTradingConfig = useMemo(() => {
    return {
      ...tradingConfig,
      betaAggregateFactor: dataSettings.betaAggregateFactor,
      deltaAggregateSource: dataSettings.deltaAggregateSource,
      deltaAggregateFactor: dataSettings.deltaAggregateFactor,
    };
  }, [tradingConfig, dataSettings]);

  useTradeEvaluation(
    simulationIndex,
    tradingEnabled,
    stableConfig,
    data,
    combinedTradingConfig,
    computedIndicators,
    leverageSettings,
    setTrades,
    latencyDelaySeconds,
    parallelAccounts,
    dataSettings.asset,
    serialTradingEnabled,
    setTradingConfig,
    betaData,
    deltaData,
    indicatorSettings
  );

  useEffect(() => {
    if (tradingConfig.tradeBreaker) return;

    let activate = false;

    if (tradingConfig.autoTradeBreakerByEquityPct && displayTrades.length > 0 && data[simulationIndex]) {
      const currentPrice = data[simulationIndex].close;
      const accountState = collectAllAccountInfo(
        displayTrades,
        parallelAccounts,
        leverageSettings.balance,
        currentPrice,
        leverageSettings.enabled,
        serialTradingEnabled
      );

      const combinedEquityGrowthPct =
        accountState.initialCombinedBalance > 0
          ? ((accountState.combinedEquity - accountState.initialCombinedBalance) / accountState.initialCombinedBalance) * 100
          : 0;

      if (
        shouldActivateTradeBreaker(
          combinedEquityGrowthPct,
          tradingConfig.autoTradeBreakerByEquityPct,
          tradingConfig.autoTradeBreakerEquityPctValue
        )
      ) {
        activate = true;
      }
    }

    if (tradingConfig.autoTradeBreakerByCount) {
      if (checkCountBasedTradeBreaker(displayTrades, tradingConfig.autoTradeBreakerByCount, tradingConfig.autoTradeBreakerCountValue)) {
        activate = true;
      }
    }

    if (activate) {
      setTimeout(() => {
        setTradingConfig((prev: any) => {
          if (prev.tradeBreaker) return prev;
          return { ...prev, tradeBreaker: true };
        });
      }, 0);
    }
  }, [
    displayTrades,
    data,
    simulationIndex,
    tradingConfig.autoTradeBreakerByEquityPct,
    tradingConfig.autoTradeBreakerByCount,
    tradingConfig.autoTradeBreakerCountValue,
    tradingConfig.tradeBreaker,
    tradingConfig.autoTradeBreakerEquityPctValue,
    leverageSettings.balance,
    leverageSettings.enabled,
    parallelAccounts,
    serialTradingEnabled,
    setTradingConfig,
  ]);

  useEffect(() => {
    if (!isFeatureLogActive) return;

    if (!trades || trades.length === 0) {
      if (featureLog.length > 0) {
        setFeatureLog([]);
      }
      return;
    }

    const closedMainTrades = trades.filter((t) => isMainTrade(t) && t.status === 'CLOSED');
    if (closedMainTrades.length === 0) return;

    const loggedIds = new Set(featureLog.map((entry) => entry.trade_id));
    const newMainTradesToLog = closedMainTrades.filter((t) => !loggedIds.has(t.id));

    if (newMainTradesToLog.length > 0) {
      const findIndexForTime = (dataset: any[], time: number) => {
        if (!dataset || dataset.length === 0) return 0;
        for (let i = dataset.length - 1; i >= 0; i--) {
          if (dataset[i].time <= time) return i;
        }
        return 0;
      };

      const currentAsset = dataSettings.asset as string;
      const ohlcParams = dataSettings.ohlcParams || DEFAULT_OHLC_PARAMS;
      const params = ohlcParams[currentAsset] || DEFAULT_OHLC_PARAMS[currentAsset] || DEFAULT_OHLC_PARAMS['Anonymous'];

      const activePresetKey =
        currentAsset === 'Gold'
          ? (Object.keys(GOLD_ONLY_PRESETS) as GoldPresetName[]).find((key) => isPresetActive(GOLD_ONLY_PRESETS[key].params, params))
          : currentAsset === 'Nasdaq100'
            ? (Object.keys(NASDAQ100_PRESETS) as NasdaqPresetName[]).find((key) => isPresetActive(NASDAQ100_PRESETS[key].params, params))
            : currentAsset === 'Oil'
              ? (Object.keys(OIL_PRESETS) as OilPresetName[]).find((key) => isPresetActive(OIL_PRESETS[key].params, params))
              : undefined;

      const presetLabel = activePresetKey
        ? currentAsset === 'Gold'
          ? GOLD_ONLY_PRESETS[activePresetKey as GoldPresetName].label
          : currentAsset === 'Nasdaq100'
            ? NASDAQ100_PRESETS[activePresetKey as NasdaqPresetName].label
            : OIL_PRESETS[activePresetKey as OilPresetName].label
        : undefined;

      const newEntries = newMainTradesToLog.map((trade) => {
        const alphaIdx = trade.entryIndex;
        const betaIdx = findIndexForTime(betaData, trade.entryTime);
        const deltaIdx = findIndexForTime(deltaData, trade.entryTime);

        const indState = fetchIndicatorAlpha(
          data,
          betaData,
          deltaData,
          alphaIdx,
          betaIdx,
          deltaIdx,
          indicatorSettings,
          tradingConfig,
          heikinAshiSettings,
          dataSettings.asset as string
        );

        const outcome = fetchLastTradeOutcome(trades, trade.id);

        return createFeatureLogEntry(
          trade,
          dataSettings.asset as string,
          indState.alphaRows,
          indState.betaRows,
          indState.deltaRows,
          presetLabel,
          outcome,
          indicatorCheckedState
        );
      });

      if (newEntries.length > 0) {
        setFeatureLog((prev) => {
          const existingIds = new Set(prev.map((e) => e.trade_id));
          const uniqueNew = newEntries.filter((e) => !existingIds.has(e.trade_id));
          if (uniqueNew.length === 0) return prev;
          return [...prev, ...uniqueNew].slice(-1000);
        });
      }
    }
  }, [
    trades,
    isFeatureLogActive,
    betaData,
    deltaData,
    data,
    indicatorSettings,
    tradingConfig,
    heikinAshiSettings,
    dataSettings,
    setFeatureLog,
    featureLog,
    indicatorCheckedState,
  ]);

  const alphaInterval = getBaseInterval(simulationMode);
  const betaInterval = alphaInterval * dataSettings.betaAggregateFactor;
  const deltaInterval =
    (dataSettings.deltaAggregateSource === 'beta' ? betaInterval : alphaInterval) * dataSettings.deltaAggregateFactor;

  const exportBacktestJSON = () => {
    const currentAsset = dataSettings.asset as string;
    const ohlcParams = dataSettings.ohlcParams || DEFAULT_OHLC_PARAMS;
    const params = ohlcParams[currentAsset] || DEFAULT_OHLC_PARAMS[currentAsset] || DEFAULT_OHLC_PARAMS['Anonymous'];

    const activePresetKey =
      currentAsset === 'Gold'
        ? (Object.keys(GOLD_ONLY_PRESETS) as GoldPresetName[]).find((key) => isPresetActive(GOLD_ONLY_PRESETS[key].params, params))
        : currentAsset === 'Nasdaq100'
          ? (Object.keys(NASDAQ100_PRESETS) as NasdaqPresetName[]).find((key) => isPresetActive(NASDAQ100_PRESETS[key].params, params))
          : currentAsset === 'Oil'
            ? (Object.keys(OIL_PRESETS) as OilPresetName[]).find((key) => isPresetActive(OIL_PRESETS[key].params, params))
            : undefined;

    const presetLabel = activePresetKey
      ? currentAsset === 'Gold'
        ? GOLD_ONLY_PRESETS[activePresetKey as GoldPresetName].label
        : currentAsset === 'Nasdaq100'
          ? NASDAQ100_PRESETS[activePresetKey as NasdaqPresetName].label
          : OIL_PRESETS[activePresetKey as OilPresetName].label
      : undefined;

    const currentPrice = data[simulationIndex]?.close || 0;
    const accountState = collectAllAccountInfo(
      displayTrades,
      parallelAccounts,
      leverageSettings.balance,
      currentPrice,
      leverageSettings.enabled,
      serialTradingEnabled
    );

    const historyBook: Record<string, any> = {};
    displayTrades.forEach((trade) => {
      historyBook[trade.entryTime] = trade;
    });

    const finalMetrics = calculateTradeMetrics(displayTrades, leverageSettings.balance);

    const exportData = {
      metrics: finalMetrics,
      trade_configs: tradingConfig,
      indicator_settings: {
        active_system_config: config,
        volatility_indicators: indicatorSettings.volatility,
        volatility_regime: indicatorSettings.volatilityRegime,
        stop_loss_indicators: indicatorSettings.stopLossIndicator,
        exit_signal_rule: indicatorSettings.volatilityRegime,
        smoothing_indicators: heikinAshiSettings,
        trading_session: indicatorSettings.tradingSession,
      },
      trade_settings: {
        serialTradingEnabled,
        ...tradingConfig,
      },
      data_layer_config: {
        asset_name: currentAsset,
        preset_name: presetLabel || 'None',
        data_settings: dataSettings,
        timeframe: dataSettings.timeframe,
        candlesticks_chart: {
          alphaVisible: dataSettings.showAlpha,
          betaVisible: dataSettings.showBeta,
          deltaVisible: dataSettings.showDelta,
        },
      },
      leverage_mode: {
        initialBalance: leverageSettings.balance,
        leverageEnabled: leverageSettings.enabled,
        positionSizingType: leverageSettings.positionSizingType,
        recurrentPositionSizingType: leverageSettings.recurrentPositionSizingMode,
        ...leverageSettings,
      },
      account_settings: parallelAccounts,
      visibility: visibilitySettings,
      final_balance_info: {
        initialBalance: accountState.initialCombinedBalance,
        finalCombinedBalance: accountState.combinedBalance,
        finalCombinedEquity: accountState.combinedEquity,
        equityGrowthPct:
          accountState.initialCombinedBalance > 0
            ? ((accountState.combinedEquity - accountState.initialCombinedBalance) / accountState.initialCombinedBalance) * 100
            : 0,
      },
      trade_history_book: historyBook,
      indicator_trade_presets: JSON.parse(
        sessionStorage.getItem('leveragetrading_v4_presets') ??
          sessionStorage.getItem('leveragetrading_v3_presets') ??
          '[]'
      ),
    };

    exportConfigUtility(exportData, currentAsset);
  };

  const handleLoadConfig = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const parsed = await loadConfigUtility(file);

      if (parsed.trade_configs) setTradingConfig((prev: any) => ({ ...prev, ...parsed.trade_configs }));
      if (parsed.indicator_settings) {
        setIndicatorSettings((prev: any) => ({
          ...prev,
          volatility: parsed.indicator_settings.volatility_indicators || prev.volatility,
          volatilityRegime: parsed.indicator_settings.volatility_regime || prev.volatilityRegime,
          stopLossIndicator: parsed.indicator_settings.stop_loss_indicators || prev.stopLossIndicator,
          tradingSession: parsed.indicator_settings.trading_session || prev.tradingSession,
        }));
        if (parsed.indicator_settings.smoothing_indicators) {
          setHeikinAshiSettings((prev: any) => ({ ...prev, ...parsed.indicator_settings.smoothing_indicators }));
        }
      }
      if (parsed.trade_settings) {
        setTradingConfig((prev: any) => ({ ...prev, ...parsed.trade_settings }));
        if (typeof parsed.trade_settings.serialTradingEnabled !== 'undefined') {
          setSerialTradingEnabled(parsed.trade_settings.serialTradingEnabled);
        }
      }
      if (parsed.data_layer_config && parsed.data_layer_config.data_settings) {
        setDataSettings((prev: any) => ({ ...prev, ...parsed.data_layer_config.data_settings }));
      }
      if (parsed.leverage_mode) {
        setLeverageSettings((prev: any) => ({ ...prev, ...parsed.leverage_mode }));
      }
      if (parsed.account_settings) {
        setParallelAccounts(parsed.account_settings);
      }
      if (parsed.visibility) {
        setVisibilitySettings((prev: any) => ({ ...prev, ...parsed.visibility }));
      }
      if (parsed.indicator_trade_presets) {
        const existingPresetsStr =
          sessionStorage.getItem('leveragetrading_v4_presets') ??
          sessionStorage.getItem('leveragetrading_v3_presets');
        const existingPresets = existingPresetsStr ? JSON.parse(existingPresetsStr) : [];

        const newPresets = parsed.indicator_trade_presets;
        const merged = [...existingPresets];
        for (const np of newPresets) {
          if (!merged.find((p) => p.id === np.id)) {
            merged.push(np);
          }
        }
        sessionStorage.setItem('leveragetrading_v4_presets', JSON.stringify(merged));
        window.dispatchEvent(new Event('leveragetrading:presets:updated'));
      }
    } catch (e) {
      console.error('Failed to load config', e);
      alert('Failed to load configuration JSON');
    }
  };

  const currentSessionState: TradingSessionState | null =
    computedIndicators?.tradingSessions?.states?.[simulationIndex] ?? null;

  return {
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
    currentSessionState,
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
  };
}
