import { Config } from '../CandlestickSimulator/types';
import { ToolTab } from '../lab/LabNavigation';
import { IndicatorSettings } from '../../stores/indicators_store';
import { TradingRulesConfig } from '../../functions/api/rules/tradingRules';

const VALID_SYSTEM_TYPES: Config['type'][] = [
  'ma_crossover',
  'stochastic',
  'supertrend',
  'divergence',
  'linear_regression',
  'bollinger_bands',
  'ichimoku',
  'three_candle_strike',
  'turtle_trading',
  'supertrend_regime',
  'heikin_ashi_smoothed',
  'candlestick_pattern',
];

export function resolveSimulatorConfig(
  activeTab: ToolTab,
  tradingConfig: TradingRulesConfig,
  indicatorSettings: IndicatorSettings
): Config {
  let targetType: string = activeTab;

  if (tradingConfig.activeSystemMode === 'conjunction') {
    const first = tradingConfig.activeConjunctionSystems?.[0];
    targetType = first ? first.replace(/_(alpha|beta|delta)$/, '') : 'stochastic';
  } else if (tradingConfig.activeSystemMode === 'disjunction') {
    const first = tradingConfig.activeDisjunctionSystems?.[0];
    targetType = first ? first.replace(/_(alpha|beta|delta)$/, '') : 'stochastic';
  }

  const resolvedType: Config['type'] = VALID_SYSTEM_TYPES.includes(targetType as Config['type'])
    ? (targetType as Config['type'])
    : 'stochastic';

  const settings: any = (indicatorSettings as any)[resolvedType] || {};

  switch (resolvedType) {
    case 'ma_crossover':
      return { type: 'ma_crossover', fastMa: settings.fastMa ?? 9, slowMa: settings.slowMa ?? 21 };
    case 'stochastic':
      return { type: 'stochastic', stochK: settings.stochK ?? 14, stochD: settings.stochD ?? 3 };
    case 'supertrend':
      return { type: 'supertrend', supertrendPeriod: settings.period ?? 10, supertrendMultiplier: settings.multiplier ?? 3 };
    case 'divergence':
      return { type: 'divergence', stochK: settings.stochK ?? 14, stochD: settings.stochD ?? 3 };
    case 'linear_regression':
      return {
        type: 'linear_regression',
        lrSlopePeriod: settings.slopePeriod ?? 20,
        lrVolPeriod: settings.volPeriod ?? 20,
        lrRegimePeriod: settings.regimePeriod ?? 30,
      };
    case 'bollinger_bands':
      return { type: 'bollinger_bands', bbPeriod: settings.period ?? 55, bbStdDev: settings.stdDev ?? 1 };
    case 'ichimoku':
      return { type: 'ichimoku', ...settings };
    case 'three_candle_strike':
      return { type: 'three_candle_strike', ...settings };
    case 'turtle_trading':
      return { type: 'turtle_trading', ...settings };
    case 'supertrend_regime':
      return {
        type: 'supertrend_regime',
        stPeriod: settings.stPeriod ?? 10,
        atrMultiplier: settings.atrMultiplier ?? 3,
        regimePeriod: settings.regimePeriod ?? 30,
        zPeriod: settings.zPeriod ?? 20,
        zUpper: settings.zUpper ?? 1.5,
        zLower: settings.zLower ?? -1.5,
      };
    case 'heikin_ashi_smoothed':
      return { type: 'heikin_ashi_smoothed', haSmoothLen: settings.smoothLen ?? 10 };
    case 'candlestick_pattern':
      return { type: 'candlestick_pattern', ...settings };
  }
}

export interface StarterPreset {
  id: string;
  name: string;
  description: string;
  systemTab: ToolTab;
  asset: string;
  timeframe: string;
  tradingPatch: Partial<TradingRulesConfig>;
}

export const STARTER_STRATEGY_PRESETS: StarterPreset[] = [
  {
    id: 'starter-gold-london-breakout',
    name: 'Gold London + NY Breakout',
    description: 'Supertrend entries restricted to London & New York sessions with 2:1 R/R.',
    systemTab: 'supertrend',
    asset: 'Gold',
    timeframe: '1m',
    tradingPatch: {
      activeSystemMode: 'classic',
      entryOnSignal: true,
      exitOnSignalReversal: true,
      useStopLoss: true,
      useTakeProfit: true,
      rewardRiskRatio: 2.0,
      useTradingSessionFilter: true,
      allowedTradingSessions: ['London', 'New York'],
      requireSessionOverlap: false,
      blockForexWeekend: true,
    },
  },
  {
    id: 'starter-stochastic-scalper',
    name: 'Stochastic Momentum Scalper',
    description: 'Classic Stochastic crossover with 1.5:1 R/R and smooth ATR stop protection.',
    systemTab: 'stochastic',
    asset: 'Nasdaq100',
    timeframe: '5s',
    tradingPatch: {
      activeSystemMode: 'classic',
      entryOnSignal: true,
      exitOnSignalReversal: true,
      useStopLoss: true,
      useTakeProfit: true,
      rewardRiskRatio: 1.5,
      useTradingSessionFilter: false,
    },
  },
  {
    id: 'starter-overlap-conjunction',
    name: 'NY Overlap Multi-System Confluence',
    description: 'Conjunction mode requiring MA + Stochastic + Supertrend alignment during London/NY overlap.',
    systemTab: 'conjunction',
    asset: 'EURUSD',
    timeframe: '1m',
    tradingPatch: {
      activeSystemMode: 'conjunction',
      activeConjunctionSystems: ['stochastic_alpha', 'ma_crossover_alpha', 'supertrend_alpha'],
      entryOnSignal: true,
      exitOnSignalReversal: true,
      useStopLoss: true,
      useTakeProfit: true,
      rewardRiskRatio: 2.0,
      useTradingSessionFilter: true,
      allowedTradingSessions: ['London', 'New York'],
      requireSessionOverlap: true,
      blockForexWeekend: true,
    },
  },
  {
    id: 'starter-bollinger-swing',
    name: 'Bollinger Volatility Swing',
    description: 'Bollinger Breakout with ADX >= 20 filter and trailing ATR stop loss.',
    systemTab: 'bollinger_bands',
    asset: 'Gold',
    timeframe: '5m',
    tradingPatch: {
      activeSystemMode: 'classic',
      entryOnSignal: true,
      exitOnSignalReversal: true,
      useStopLoss: true,
      useSmoothAtrStopLossTrailing: true,
      useTakeProfit: true,
      rewardRiskRatio: 2.5,
      useADXFilter: true,
      adxThreshold: 20,
      useTradingSessionFilter: false,
    },
  },
];
