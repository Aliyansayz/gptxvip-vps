import { useState, useEffect } from 'react';
import { VisibilitySettings, HeikinAshiSettings } from './indicators_store';
import { loadStateWithFallback, saveState } from './utils/storage';

const LEGACY_STORAGE_KEY = 'leverage_trading_v1_settings';
const STORAGE_KEY = 'leverage_trading_v4_settings';

const defaultVisibilitySettings: VisibilitySettings = {
  alphaVisible: true,
  betaVisible: true,
  deltaVisible: true,
  mainIndicatorVisible: true,
  subplotsVisible: true,
  secondaryChartsVisible: true,
  trendStrengthVisible: false,
  volatilityRegimeMonitorVisible: false,
  atrValueBoxVisible: false,
  tradingSessionVisible: true,
  tradingSessionBandOpacity: 0.09,
  candleUpColor: '#10b981',
  candleDownColor: '#ef4444',
  wickUpColor: '#059669',
  wickDownColor: '#b91c1c'
};

const defaultHeikinAshiSettings: HeikinAshiSettings = {
  alphaEnabled: false,
  betaEnabled: false,
  deltaEnabled: false,
  smoothLen: 1
};

export function useVisibilitySlice() {
  const [visibilitySettings, setVisibilitySettings] = useState<VisibilitySettings>(() => loadStateWithFallback(`${STORAGE_KEY}_visibility`, `${LEGACY_STORAGE_KEY}_visibility`, defaultVisibilitySettings));
  const [heikinAshiSettings, setHeikinAshiSettings] = useState<HeikinAshiSettings>(() => loadStateWithFallback(`${STORAGE_KEY}_heikin_ashi`, `${LEGACY_STORAGE_KEY}_heikin_ashi`, defaultHeikinAshiSettings));

  useEffect(() => {
    saveState(`${STORAGE_KEY}_visibility`, visibilitySettings);
  }, [visibilitySettings]);

  useEffect(() => {
    saveState(`${STORAGE_KEY}_heikin_ashi`, heikinAshiSettings);
  }, [heikinAshiSettings]);

  return {
    visibilitySettings, setVisibilitySettings,
    heikinAshiSettings, setHeikinAshiSettings
  };
}
