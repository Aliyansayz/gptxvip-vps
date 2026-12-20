import { useState, useEffect } from 'react';
import { loadState, saveState } from './utils/storage';

export type UIMode = 'simplified' | 'complex';
export type InspectorPillar = 'execution' | 'risk' | 'account';
export type AnalyticsDockTab = 'trades' | 'monitor' | 'indicators' | 'console';

export interface UIState {
  uiMode: UIMode;
  inspectorOpen: boolean;
  activePillar: InspectorPillar;
  bottomDockOpen: boolean;
  activeDockTab: AnalyticsDockTab;
}

const STORAGE_KEY_V4 = 'leverage_trading_v4_settings_ui';

const defaultUIState: UIState = {
  uiMode: 'simplified',
  inspectorOpen: true,
  activePillar: 'execution',
  bottomDockOpen: false,
  activeDockTab: 'trades',
};

export function useUISlice() {
  const [uiState, setUIState] = useState<UIState>(() => loadState(STORAGE_KEY_V4, defaultUIState));

  useEffect(() => {
    saveState(STORAGE_KEY_V4, uiState);
  }, [uiState]);

  const setUIMode = (uiMode: UIMode) => setUIState((prev) => ({ ...prev, uiMode }));
  const setInspectorOpen = (inspectorOpen: boolean | ((prev: boolean) => boolean)) =>
    setUIState((prev) => ({
      ...prev,
      inspectorOpen: typeof inspectorOpen === 'function' ? inspectorOpen(prev.inspectorOpen) : inspectorOpen,
    }));
  const setActivePillar = (activePillar: InspectorPillar) => setUIState((prev) => ({ ...prev, activePillar }));
  const setBottomDockOpen = (bottomDockOpen: boolean | ((prev: boolean) => boolean)) =>
    setUIState((prev) => ({
      ...prev,
      bottomDockOpen: typeof bottomDockOpen === 'function' ? bottomDockOpen(prev.bottomDockOpen) : bottomDockOpen,
    }));
  const setActiveDockTab = (activeDockTab: AnalyticsDockTab) =>
    setUIState((prev) => ({ ...prev, activeDockTab, bottomDockOpen: true }));

  return {
    uiState,
    setUIState,
    uiMode: uiState.uiMode,
    setUIMode,
    inspectorOpen: uiState.inspectorOpen,
    setInspectorOpen,
    activePillar: uiState.activePillar,
    setActivePillar,
    bottomDockOpen: uiState.bottomDockOpen,
    setBottomDockOpen,
    activeDockTab: uiState.activeDockTab,
    setActiveDockTab,
  };
}
