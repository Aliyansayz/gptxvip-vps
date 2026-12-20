# Leverage Trading Version 4 — Simplified Minimal UI/UX Restructure Plan

**Target Location:** `src/finhub/tools/leverage_version_4/components/readme_simplified_ui_mode/`  
**Companion Specifications:**
- **Pillar 1 — Execution & Rules:** [trade_execution_rules_panel.md](./trade_execution_rules_panel.md)
- **Pillar 2 — Risk & Trade Types:** [trade_risk_trade_types_panel.md](./trade_risk_trade_types_panel.md)
- **Pillar 3 — Account, Balance & Settings:** [account_balance_and_settings.md](./account_balance_and_settings.md)
- **New Indicator Spec — Trading Session:** [trading_session_indicator.md](./trading_session_indicator.md)
- **Legacy / Power-User Reference:** [complex_ui_mode.md](../complex_ui_mode/complex_ui_mode.md)

---

## 1. Executive Diagnosis: Why Version 4 Currently Mirrors Version 3

Although the directory is `leverage_version_4`, a code audit of `components/`, `stores/`, and `functions/` shows that Version 4 still renders the **exact Version 3 UI architecture**. As highlighted in [Feature_Fulfillment.md](../../Feature_Fulfillment.md) and [complex_ui_mode.md](../complex_ui_mode/complex_ui_mode.md), this causes severe "chart fatigue," high onboarding friction, and unnecessary React re-renders.

### Concrete Bottlenecks Observed in `leverage_version_4`

1. **Vertical Stack Overload (13 Panels Above the Chart):**
   `TradingToolsLab.tsx` stacks `LabHeader`, `LabStatus`, `LabNavigation` (with Core Mode bar + 3 rows of 12 classic system buttons), `IndicatorSettingsPanel`, `VolatilitySettingsPanel`, `VolatilityRegimeSettingsPanel`, `TrendStrengthSettingsPanel`, `StopLossIndicatorSettingsPanel`, `SmoothingIndicatorPanel`, `ExitSignalRuleSettingsPanel`, `TradingPanelDataSettings`, `CollapsiblePresetMenu`, and `MonitorLogPanel` **above** the simulation view. Inside `CandlestickSimulator/index.tsx`, users must also scroll past `SimulatorControls`, an expandable **10-tab board** (`trading`, `settings`, `leverage`, `account`, `visibility`, `indicatorLog`, `hftMode`, `consoleLog`, `timeFilter`, `stopLossModifier`), `TradingPanelVolatilityRegime`, and `TradingPanelTrendStrength` before reaching `CandlestickSimulatorCanvas`.
2. **Widespread Control Duplication Across Disconnected Tabs:**
   - **Balance & Leverage Mode Toggle** appear in both `TradingPanelAccountSettings.tsx` and `TradingPanelLeverageSettings.tsx`.
   - **Core System Mode (`Classic` / `Conjunction` / `Disjunction`)** appears in both `LabNavigation.tsx` and `TradingConfiguration.tsx`.
   - **Exit after N Pips (`exitAfterNPips`)** appears in both `TradingConfiguration.tsx` and `TradingPanelTradeSettings.tsx`.
   - **Pip Profit Trailing (`ProfitPipsStopControls`)** is duplicated verbatim inside `TradingConfiguration.tsx` and `TradingPanelStopLossModifier.tsx`.
   - **Stop Loss Indicator Settings (`period`, `multiplier`, `lastNPeriod`, offsets)** appear both in the top `StopLossIndicatorSettingsPanel.tsx` and inline inside `TradingConfiguration.tsx`.
   - **Volatility & Trend Strength Data Sources** appear in both the top lab accordions (`VolatilitySettingsPanel`, `TrendStrengthSettingsPanel`) and inside `TradingConfiguration.tsx`.
3. **Legacy Version 3 Naming, Storage & Bug Debt:**
   - Entry component is still named `LeverageV3App.tsx`, and `LabHeader.tsx` still displays *"Leverage Trading Simulation Backtest Version 3"* with a `v3 + macro` badge.
   - Store slices persist to `leverage_trading_v1_settings_*` (`useTradingSlice.ts`, `useDataSlice.ts`, `useIndicatorSlice.ts`, `useLeverageSlice.ts`, `useVisibilitySlice.ts`, `useFeatureLogSlice.ts`), while presets use `leveragetrading_v3_presets`.
   - `CollapsiblePresetMenu.tsx` imports `useTradingSlice()` directly instead of `useIndicatorsStore()`, creating an isolated hook state instance that does not update the active simulator's `tradingConfig` when loading presets.
   - `MultiInstanceDashboard.tsx` is labeled `"Parallel Mode"` in `LabHeader.tsx`, colliding conceptually with `parallelAccounts` (`A2–A15`) in `TradingPanelAccountSettings.tsx`.
4. **High-Frequency Context Re-Render Fan-Out:**
   `IndicatorsStoreProvider` (`stores/indicators_store.tsx`) bundles static configuration state together with fast-changing runtime telemetry (`simulationIndex`, `latestPrice`, `currentStops`, `computedIndicatorsGlobal`). Every playback tick propagates state updates across unrelated settings panels.

---

## 2. Version 4 UX Vision & Design Principles

1. **Chart-First Viewport Budget (`>= 70%` Canvas Surface):**
   The candlestick chart, entry/exit markers, active **Trading Session** bands, and playback controls must be immediately visible above the fold on load—zero vertical scrolling required to start a simulation.
2. **Dual-Mode Architecture (`Simplified Minimal UI` vs `Complex UI Mode`):**
   - Provide a persistent **`Minimal | Complex`** mode switch in the Top Command Bar (`uiMode: 'simplified' | 'complex'`).
   - **Simplified Minimal UI (Default):** 3-Pillar Right Inspector Drawer + Bottom Analytics Dock + Preset-first onboarding.
   - **Complex UI Mode:** Preserves the full 10-tab developer workbench documented in [complex_ui_mode.md](../complex_ui_mode/complex_ui_mode.md) for backward compatibility.
   - Both modes read and write the **exact same store slices**, making mode switching instant and lossless.
3. **3-Pillar Progressive Configuration Architecture:**
   Consolidate all 13 top lab panels and 10 simulator tabs into three semantic pillars inside one collapsible **Right Configuration Inspector**:
   - **Pillar 1 — Execution & Rules** ([trade_execution_rules_panel.md](./trade_execution_rules_panel.md)): Data & Asset → Entry/Exit Systems → Indicator Parameters → Guardrails (including DST-aware **Trading Session** filter, TP/SL).
   - **Pillar 2 — Risk & Trade Types** ([trade_risk_trade_types_panel.md](./trade_risk_trade_types_panel.md)): Main/Recurrent sizing models → Recurrent execution logic & lifecycle.
   - **Pillar 3 — Account & Settings** ([account_balance_and_settings.md](./account_balance_and_settings.md)): Capital & Margin (`A1`) → Account Topology (Single / Serial / Parallel) → Breakers & HFT Hedge → Visibility & Colors → Presets, JSON/CSV & Logs.
4. **Preset-First Onboarding & Progressive Disclosure:**
   Ship 1-click starter strategies (e.g., *Gold London Breakout*, *Stochastic Momentum*, *Supertrend Swing*) and keep advanced capabilities (Conjunction/Disjunction, `α/β/δ` multi-timeframe overrides, Recurrent Pyramiding, 14-Account Parallel Grid, HFT Hedge) collapsed until toggled on.

---

## 3. Target Workspace Architecture & Spatial Wireframe

### System Architecture Flow

```mermaid
flowchart TD
    App["LeverageV4App (Root Entry)"] --> Store["IndicatorsStoreProvider (Config Slices) + SimulationRuntimeContext (Tick Telemetry)"]
    Store --> Mode{"uiMode"}
    Mode -- "simplified (Default)" --> Shell["SimplifiedWorkspaceShell"]
    Mode -- "complex" --> Legacy["ComplexUIShell (10-Tab Workbench)"]
    Mode -- "workspaces" --> Multi["MultiInstanceDashboard (Multi-Sandbox Tabs)"]

    Shell --> TopBar["TopCommandBar (52px): Asset, Strategy, Live Session Pill, Presets, Mode Switch"]
    Shell --> Telemetry["LiveTelemetryRibbon (44px): Equity/PnL, Play/Step/Speed, Arm Trading, Quick Buy/Sell"]
    Shell --> Split["Primary Split Workspace"]
    Shell --> Dock["BottomAnalyticsDock (Collapsible): Trade Log | Signal Monitor | Indicator & ML Log | Dev Console"]

    Split --> Canvas["Chart Viewport (~72% or 100% Focus): Alpha/Beta/Delta Canvases + Session Overlay + Compact HUD"]
    Split --> Inspector["RightInspectorDrawer (~28%, Collapsible)"]

    Inspector --> P1["Pillar 1: Execution & Rules"]
    Inspector --> P2["Pillar 2: Risk & Trade Types"]
    Inspector --> P3["Pillar 3: Account & Settings"]
```

### Spatial Desktop Wireframe (`1440×900` Viewport)

```text
+---------------------------------------------------------------------------------------------------+
| [Leverage v4] | [Gold · 5s v] | [Stochastic Cross v] | [● London + NY] | [Presets v] [Min|Comp] [Workspaces] |
+---------------------------------------------------------------------------------------------------+
| Bal: $1,000  Eq: $1,042 (+4.2%)  Free: $980 | [▶ Play] [<] [>] [Speed ---o-] [Reset] | [● Auto] [Buy][Sell] |
+-----------------------------------------------------------------------+---------------------------+
|                                                                       | [Exec & Rules] [Risk] [Acct] |
|  [Vol: Normal] [Trend: +0.74] [ATR: 18.4p]     (Optional HUD Chips)   |---------------------------|
|                                                                       | ▸ 1. Environment & Asset  |
|   ▄█▄   [London Session Band]   ▄▀▄     [NY Overlap Band]             | ▾ 2. Core Logic           |
|    ▀█▄                         █   █▄                                 |   Entry: [Stochastic v]   |
|      ▀█▄   ▲ Buy               ▀    ▀█▄   ▼ Exit                      |   Exit:  [Signal Rev v]   |
|        ▀                              ▀                               | ▸ 3. Engine Diagnostics   |
|                                                                       | ▾ 4. Risk Guardrails      |
|  ------------------ Alpha Base - 5s (72% width) --------------------  |   [x] Trading Session     |
|  [+ Beta Aggregate (Collapsible when enabled)]                        |       [Lon][NY] [Overlap] |
|  [+ Delta Layer (Collapsible when enabled)]                           |   [x] TP / SL Controls    |
+-----------------------------------------------------------------------+---------------------------+
| ▾ Trade Log (12) | Signal Monitor | Indicator & ML Feature Log | Dev Console      [Export] [Hide] |
+---------------------------------------------------------------------------------------------------+
```

### Breakdown of the 4 Workspace Zones

1. **Top Command Bar (`52px` fixed height):**
   - `Leverage v4` identity badge (replacing `v3 + macro` and removing the verbose paragraph in `LabHeader.tsx` & `LabStatus.tsx` into an info popover).
   - **Asset & Timeframe Pill:** Quick switch (`Gold`, `Nasdaq100`, `EURUSD`, etc. + interval) with `Simulation | Live | CSV` badge; opens Pillar 1 Phase 1 on click for deep OHLC/CSV config.
   - **Strategy Selector Pill:** Shows active mode (`Classic` / `Conjunction` / `Disjunction`) and selected system(s).
   - **Live Trading Session Pill (New):** Real-time DST-aware badge powered by [trading_session_indicator.md](./trading_session_indicator.md) (e.g., `London + NY` in emerald/cyan, `Tokyo` in amber, `Market Closed (Weekend)` in zinc/rose).
   - **Quick Presets & Mode Controls:** Starter/saved presets dropdown, `Minimal | Complex` toggle, `Inspector Show/Hide` button, and `Workspaces` button (`MultiInstanceDashboard`).
2. **Live Telemetry & Playback Ribbon (`44px` fixed height):**
   - **Left:** Compact live `AccountInfo` metrics (`Balance`, `Floating PnL`, `Equity %`, `Free Margin`, plus `Trade Breaker` warning pill if tripped).
   - **Right:** `Play/Pause`, `Step Back`, `Step Forward`, `Speed` slider, `Reset`, `[X] Auto-Trading` arm toggle, and compact `Buy` / `Sell` / `Exit All` manual buttons (`ManualControls.tsx`) when manual override is needed.
3. **Primary Split Workspace (`flex-1 min-h-0`):**
   - **Chart Viewport (`~72%` width, `100%` when Inspector is collapsed for Focus Mode):**
     - `CandlestickSimulatorCanvas` (`Alpha`) rendered at full available height, with the new **Trading Session** background bands & markers.
     - `TradingPanelVolatilityRegime`, `TradingPanelTrendStrength`, and ATR Value Box converted from bulky full-width stacked headers into compact, toggleable **floating HUD chips** in the top-left corner of the chart (controlled by `visibilitySettings`).
     - `Beta` and `Delta` canvases render below Alpha in compact collapsible panes **only** when both `dataSettings.showBeta/showDelta` and `visibilitySettings.betaVisible/deltaVisible` are active.
   - **Right Inspector Drawer (`360px–420px` width, collapsible):**
     - Hosts the **3 Pillar Tabs** (`Execution & Rules`, `Risk & Trade Types`, `Account & Settings`), each organized into progressive-disclosure accordions matching their respective markdown specs.
4. **Bottom Collapsible Analytics Dock (`36px` collapsed / `260px–340px` expanded):**
   - Consolidates all monitoring and post-trade tables into lazy-loaded bottom tabs:
     1. `Trade Log Book` (`TradeLogBook.tsx`)
     2. `Signal Monitor` (`MonitorLogPanel.tsx`, enhanced with live Trading Session status)
     3. `Indicator & ML Feature Log` (`TradingPanelIndicatorLog.tsx` + `FeatureLogBook.tsx`)
     4. `Dev Console` (`TradingPanelConsoleLog.tsx`)

---

## 4. Complete v3 → v4 Component & Feature Consolidation Map

Every existing component in `src/finhub/tools/leverage_version_4/components/` is accounted for below so **no functionality is lost** during the restructure:

| Existing v3 Component | Current Location | v4 Simplified UI Destination | Deduplication / Refactor Action |
| --- | --- | --- | --- |
| `LeverageV3App.tsx` | Root wrapper | Rename/alias to `LeverageV4App.tsx` | Reads `uiMode` (`simplified` vs `complex`) and `isWorkspaceMode` |
| `LabHeader.tsx` & `LabStatus.tsx` | Top of page | `TopCommandBar` + Info Popover | Replace v3 prose banner with compact command bar; rename `Parallel Mode` → `Workspaces` |
| `LabNavigation.tsx` | Top of page | Top Command Bar Strategy Pill + Pillar 1 Phase 2 | Remove 3-row 12-button wall from top; use searchable system selector / chips |
| `TradingPanelDataSettings.tsx` | Top accordion | Top Bar Asset Pill + Pillar 1 Phase 1 | Keeps Simulation/Live/CSV switcher, asset presets, `α/β/δ` aggregation, CSV export |
| `IndicatorSettingsPanel.tsx` | Top accordion | Pillar 1 Phase 3 (`Engine Diagnostics`) | Dynamically renders parameters for active system(s) + `α/β/δ` variation toggles |
| `ExitSignalRuleSettingsPanel.tsx` | Top accordion | Pillar 1 Phase 2 (`Exit System Builder`) | Moves directly next to Entry System Builder where exit logic belongs |
| `VolatilitySettingsPanel.tsx` | Top accordion | Pillar 1 Phase 3 (`ADX / ATR / Squeeze / Z-Score`) | Deduplicated from `TradingConfiguration` data-source dropdown |
| `VolatilityRegimeSettingsPanel.tsx` | Top accordion | Pillar 1 Phase 3 + Phase 4 (`Sc. A / Sc. C`) | Params in Phase 3; trade filter toggles in Phase 4 |
| `TrendStrengthSettingsPanel.tsx` | Top accordion | Pillar 1 Phase 3 (`Slope / Efficiency`) | Params in Phase 3; thresholds/ranges in Phase 4 |
| `StopLossIndicatorSettingsPanel.tsx` | Top accordion | Pillar 1 Phase 3 & 4 (`SL Indicator & Trail`) | Eliminates inline duplicate inside `TradingConfiguration.tsx` |
| `SmoothingIndicatorPanel.tsx` | Top accordion | Pillar 3 Phase 4 (`Visibility & Display`) | Heikin Ashi visual smoothing grouped with chart styling |
| `CollapsiblePresetMenu.tsx` | Top accordion | Top Bar Quick Presets + Pillar 3 Phase 5 | **Bugfix:** Wire to `useIndicatorsStore()` instead of standalone `useTradingSlice()` |
| `MonitorLogPanel.tsx` | Top accordion | Bottom Dock (`Signal Monitor` tab) | Moves live diagnostics below chart; adds live Trading Session state |
| `SimulatorControls.tsx` | Above chart | Split: `LiveTelemetryRibbon` + Pillar 3 Phase 5 | Playback/Arm stay in ribbon; JSON Load/Export move to Pillar 3 Config Actions |
| `TradingConfiguration.tsx` | Tab 1 (`trading`) | Split across Pillar 1 Phases 2 & 4 + Pillar 3 Phase 3 | Entry/Exit/Filters/TP/SL → Pillar 1; Trade Breaker → Pillar 3 |
| `ManualControls.tsx` | Tab 1 (`trading`) | `LiveTelemetryRibbon` compact buttons | Compact `Buy` / `Sell` / `Exit` buttons always 1 click away |
| `TradingPanelTradeSettings.tsx` | Tab 2 (`settings`) | Pillar 1 Phase 2/4 + Pillar 2 (`Main & Recurrent`) | Deduplicate `exitAfterNPips`; keep Main count/restrict/partial-exit & Recurrent rules |
| `TradingPanelLeverageSettings.tsx` | Tab 3 (`leverage`) | Pillar 2 (`Risk Sizing`) + Pillar 3 Phase 1 (`Capital`) | Capital/Leverage/Margin Type → Pillar 3; Lot/Risk/Adaptive/Recurrent sizing → Pillar 2 |
| `TradingPanelAccountSettings.tsx` | Tab 4 (`account`) | Pillar 3 Phases 1 & 2 | Deduplicate `balance` & `enabled`; progressive disclosure for Serial/Parallel |
| `TradingPanelVisibility.tsx` | Tab 5 (`visibility`) | Pillar 3 Phase 4 | Add `tradingSessionVisible` + band opacity |
| `TradingPanelIndicatorLog.tsx` | Tab 6 (`indicatorLog`) | Bottom Dock (`Indicator & ML Log` tab) + Pillar 3 Phase 5 | Table in Bottom Dock; ML log toggles & column filters in Pillar 3 |
| `TradingPanelHFTMode.tsx` | Tab 7 (`hftMode`) | Pillar 3 Phase 3 (`HFT Hedge Accordion`) | Collapsible sub-panel under Capital Protection |
| `TradingPanelTimeFilter.tsx` | Tab 8 (`timeFilter`) | Pillar 1 Phase 4 (`Trading Filters Block`) | Upgraded with DST-aware **Trading Session** indicator + Legacy Custom GMT toggle |
| `TradingPanelStopLossModifier.tsx` & `ProfitPipsStopControls.tsx` | Tab 9 (`stopLossModifier`) | Pillar 1 Phase 4 (`TP/SL Controls`) | Eliminates duplicate `ProfitPipsStopControls` between `TradingConfiguration` & `SL Modifiers` |
| `TradingPanelConsoleLog.tsx` | Tab 10 (`consoleLog`) | Bottom Dock (`Dev Console` tab) | Clean bottom developer drawer |
| `TradingPanelVolatilityRegime.tsx` & `TradingPanelTrendStrength.tsx` | Above chart canvas | Floating Chart HUD Chips (Toggleable) | Stops pushing the candlestick canvas down the viewport |
| `CandlestickSimulatorCanvas.tsx` | Center | Chart Viewport | Receives `tradingSessionVisible` & `tradingSessions` series |
| `AccountInfo.tsx` | Below chart | `LiveTelemetryRibbon` + Pillar 3 Phase 1 Card | Always visible during playback instead of buried below the chart |
| `TradeLogBook.tsx` & `FeatureLogBook.tsx` | Below chart | Bottom Dock Tabs | Lazy-loaded inside Bottom Dock |
| `MultiInstanceDashboard.tsx` | Full-screen wrapper | `Workspaces` mode (`Multi-Sandbox`) | Unchanged multi-tab isolation; clear naming away from Parallel Accounts |

---

## 5. App Architecture & Root Component Integration Plan (`AGENTS.md` Compliance)

In accordance with `AGENTS.md` (*"Do Everything in App architecture way and maintain consistency in architecture and allow usage of root components for better performance"*):

### 1. Reuse Root Design System & Shared Components
Build v4 Simplified UI shell controls using the existing root primitives rather than ad-hoc raw HTML controls:
- **`src/components/designSystem/index.tsx` & `tokens.ts`:**
  - `SystemButton` (`primary` | `secondary` | `danger`, `sm` | `md` | `lg`) for playback actions, preset actions, manual trade triggers, and account actions.
  - `TextField` for accessible labeled numeric/text inputs (balances, periods, pip thresholds, preset names) with built-in `aria-describedby` hints and error states.
  - `StatusBadge` (`success` | `warning` | `error` | `info` | `neutral`) for the **Live Trading Session Pill**, `Trade Breaker` lock badge, `Simulation | Live | CSV` mode badge, and connection status.
  - `NavigationItem` for the 3-Pillar Inspector tabs (`aria-current="page"`) and Bottom Dock tabs.
- **`src/shared/components/`:**
  - `GlassPanel` / `StatePanel` / `ActionSummary` for elevated floating chart HUD chips and inspector summary cards.

### 2. Performance-First Context Splitting
Currently, `IndicatorsStoreProvider` (`stores/indicators_store.tsx`) stores both slow-changing configuration (`tradingConfig`, `indicatorSettings`, `dataSettings`, `leverageSettings`, `visibilitySettings`) and per-tick runtime state (`simulationIndex`, `latestPrice`, `currentStops`, `computedIndicatorsGlobal`) in one React context:
- **Action:** Extract high-frequency tick state into a separate `SimulationRuntimeContext` (inside `stores/`), keeping `IndicatorsStoreContext` strictly for user configuration.
- **Result:** Playback at `50ms` speed only re-renders `CandlestickSimulatorCanvas`, `LiveTelemetryRibbon`, and an expanded Bottom Dock tab—never the 3-Pillar Inspector forms.
- **Lazy Loading & Memoization:** Keep `React.lazy` on `TradeLogBook`, `FeatureLogBook`, `TradingPanelIndicatorLog`, and `TradingPanelConsoleLog`, and memoize `CandlestickSimulatorCanvas` and `useComputedIndicators` outputs.

### 3. New UI State Slice & Storage Migration
- Add `stores/useUISlice.ts` managing:
  - `uiMode: 'simplified' | 'complex'` (default `'simplified'`)
  - `inspectorOpen: boolean` (default `true` on `>= 1280px`)
  - `activePillar: 'execution' | 'risk' | 'account'` (default `'execution'`)
  - `bottomDockOpen: boolean` (default `false`)
  - `activeDockTab: 'trades' | 'monitor' | 'indicators' | 'console'`
- Migrate storage keys cleanly from `leverage_trading_v1_settings_*` / `leveragetrading_v3_presets` to `leverage_trading_v4_settings_*` / `leveragetrading_v4_presets` with automatic one-time fallback read so existing users do not lose saved configurations.

### 4. Proposed Component File Layout Under `leverage_version_4/components/`
- `LeverageV4App.tsx` (new canonical entry, with `LeverageV3App.tsx` re-exporting for backward compatibility)
- `simplified_ui/SimplifiedWorkspaceShell.tsx`
- `simplified_ui/TopCommandBar.tsx`
- `simplified_ui/LiveTelemetryRibbon.tsx`
- `simplified_ui/RightInspectorDrawer.tsx`
- `simplified_ui/panels/ExecutionRulesPillar.tsx`
- `simplified_ui/panels/RiskTradeTypesPillar.tsx`
- `simplified_ui/panels/AccountBalanceSettingsPillar.tsx`
- `simplified_ui/BottomAnalyticsDock.tsx`
- `simplified_ui/ChartHudOverlay.tsx`

---

## 6. Responsive Breakpoints & Keyboard Ergonomics

| Viewport | Layout Behavior |
| --- | --- |
| **Desktop (`>= 1280px`)** | Persistent split view: `~72%` Chart Viewport + `380px` docked Right Inspector Drawer (collapsible to `100%` chart Focus Mode) + Bottom Dock. |
| **Laptop (`1024px–1279px`)** | Chart Viewport `100%`; Right Inspector slides over as a `380px` overlay drawer so the canvas never squishes below readable candle widths. |
| **Tablet / Mobile (`< 1024px`)** | Stacked chart on top; Inspector and Bottom Dock render as full-width bottom sheet tabs with condensed 2-line telemetry header. |

**Keyboard Shortcuts (when focus is outside text inputs):**
- `Space`: Play / Pause simulation
- `ArrowLeft` / `ArrowRight`: Step Back / Step Forward 1 candle
- `[` / `]`: Toggle Right Inspector Drawer / Bottom Analytics Dock

---

## 7. Phased Migration Roadmap & Definition of Done

| Phase | Scope | Verification / Acceptance Criteria |
| --- | --- | --- |
| **Phase 0: Store Hygiene & Deduplication** | Fix `CollapsiblePresetMenu` store bug; split `SimulationRuntimeContext`; add `useUISlice.ts`; migrate storage keys with v3 fallback. | Loading a preset updates live `tradingConfig` immediately; `50ms` playback causes zero Inspector form re-renders. |
| **Phase 1: Workspace Shell & Mode Switcher** | Build `LeverageV4App`, `SimplifiedWorkspaceShell`, `TopCommandBar`, `LiveTelemetryRibbon`, `BottomAnalyticsDock` using root `designSystem` components; wire `Minimal \| Complex` switcher. | Chart occupies `>= 70%` of desktop viewport on initial load; switching between `Minimal` and `Complex` preserves 100% of state. |
| **Phase 2: 3-Pillar Inspector Implementation** | Implement `ExecutionRulesPillar`, `RiskTradeTypesPillar`, and `AccountBalanceSettingsPillar` per the 3 pillar markdowns; remove duplicate controls. | Zero duplicated controls; every v3 setting in the consolidation map is reachable in `<= 2` clicks. |
| **Phase 3: Trading Session Indicator** | Port Python session engine to `tradingSession.ts`; integrate into `tradingEntryIndicatorRules.ts`, `useComputedIndicators.ts`, `fetchIndicatorAlpha.ts`, `canvasRenderer.ts`, Top Bar pill, and Pillar 1 Phase 4. | DST transitions, Friday/Sunday NY weekend cutoffs, chart bands, and ML feature log columns pass unit tests. |
| **Phase 4: Onboarding Presets & Parity Audit** | Add built-in starter presets; rename `Parallel Mode` → `Workspaces`; run end-to-end backtest parity check between Simplified and Complex modes. | Identical backtest JSON/metrics produced from equivalent configs in both modes; clean TypeScript build. |
