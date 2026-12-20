import { useState, useEffect } from 'react';
import { LeverageConfig, DEFAULT_LEVERAGE_CONFIG } from '../functions/api/position_sizing/leveragedPositionSizeMetals';
import { loadStateWithFallback, saveState } from './utils/storage';

const LEGACY_STORAGE_KEY = 'leverage_trading_v1_settings';
const STORAGE_KEY = 'leverage_trading_v4_settings';

export function useLeverageSlice() {
  const [leverageSettings, setLeverageSettings] = useState<LeverageConfig>(() => loadStateWithFallback(`${STORAGE_KEY}_leverage`, `${LEGACY_STORAGE_KEY}_leverage`, DEFAULT_LEVERAGE_CONFIG));

  useEffect(() => {
    saveState(`${STORAGE_KEY}_leverage`, leverageSettings);
  }, [leverageSettings]);

  return {
    leverageSettings, setLeverageSettings
  };
}
