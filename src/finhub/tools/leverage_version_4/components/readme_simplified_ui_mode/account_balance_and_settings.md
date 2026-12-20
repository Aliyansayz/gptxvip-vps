# Account, Balance & Settings Panel (Simplified UI Mode — Pillar 3)

**Target Location:** `src/finhub/tools/leverage_version_4/components/readme_simplified_ui_mode/`  
**Related Specs:** [simplified_minimal_ui.md](./simplified_minimal_ui.md) | [trade_execution_rules_panel.md](./trade_execution_rules_panel.md) | [trade_risk_trade_types_panel.md](./trade_risk_trade_types_panel.md) | [trading_session_indicator.md](./trading_session_indicator.md)

---

## Overview & Panel Boundary

The **Account, Balance & Settings** panel is the **3rd Pillar** of the Leverage Trading Version 4 Simplified UI Mode. Together with **Execution & Rules** ([trade_execution_rules_panel.md](./trade_execution_rules_panel.md)) and **Risk & Trade Types** ([trade_risk_trade_types_panel.md](./trade_risk_trade_types_panel.md)), it replaces the fragmented v3 tab maze with one coherent, progressively disclosed control deck.

### Why This Consolidation Is Necessary (v3 → v4 Deduplication)
In the current `leverage_version_4` codebase (which still inherits v3 structure), account and environment controls are scattered and duplicated across multiple panels:
- **Duplicate Capital & Leverage Controls:** `TradingPanelAccountSettings.tsx` and `TradingPanelLeverageSettings.tsx` both expose `Initial Balance` (`leverageSettings.balance`) and the `Leverage Mode` enable toggle (`leverageSettings.enabled`).
- **Misplaced Kill Switches:** `Trade Breaker` and `Auto Trade Breaker` (`tradeBreaker`, `autoTradeBreakerByEquityPct`, `autoTradeBreakerByCount`) sit inside `TradingConfiguration.tsx` (under `Trading & Controls`) instead of Account Protection.
- **Orphaned Visual & Smoothing Controls:** Candle/chart toggles live in `TradingPanelVisibility.tsx`, while Heikin Ashi smoothing lives separately in a top lab accordion (`SmoothingIndicatorPanel.tsx`).
- **Cramped Portability Controls:** JSON `Load Config` / `Export Config` live on the playback bar (`SimulatorControls.tsx`), while saved strategy presets live in a separate top accordion (`CollapsiblePresetMenu.tsx` — which also currently calls `useTradingSlice()` directly instead of `useIndicatorsStore()`).

This panel establishes a **single source of truth** for capital, account topology, capital protection, chart visibility, config portability, and diagnostics.

---

## Phase 1: Core Capital & Margin Engine (Root Account `A1`)

Establishes the baseline capital, currency, leverage ratio, and margin architecture for the master account (`A1`).

### **UI Elements:**

* **Master Leverage Mode Switch:**
  * `[X] Enable Leveraged Margin & Position Sizing` (`leverageSettings.enabled`)
  * Controls whether margin, lot sizing, and liquidation rules govern `A1` (and any cloned accounts).
* **Starting Capital & Currency Split-Input:**
  * Currency selector (`$`, `€` via `leverageSettings.currency`) + numeric input (`leverageSettings.balance`).
  * Quick-select capital preset chips: `\$100`, `\$1,000`, `\$10,000`, `\$100,000`.
* **Leverage Ratio Selector:**
  * Segmented pill or dropdown (`leverageSettings.leverage`): `1:1`, `1:10`, `1:50`, `1:100`, `1:500`.
* **Margin Architecture Selector (`leverageSettings.leverageType`):**
  * Segmented toggle between **Cross Margin** (`CROSS_MARGIN`) and **Isolated Margin** (`ISOLATED_MARGIN`) with an inline contextual summary sourced from `LEVERAGE_ARCHITECTURE_INFO` (`functions/api/leveragedAccount/leverageType.ts`).
* **Asset Contract Spec Readout (Read-Only):**
  * Displays active contract multiplier from `getContractSize(dataSettings.asset)` (`Gold`: `100`, `Silver`: `5000`, `Nasdaq100`: `20`, `Oil`: `CONTRACT_SIZE_OIL`) so users immediately understand `1.0 lot × \$1 move` exposure.
* **Live Account Health Summary Card (Read-Only Telemetry):**
  * Consolidates `AccountInfo.tsx` (`getLeverageAccountInfo` & `collectAllAccountInfo`) into a compact status card when trading is active:
    * `Balance`, `Floating PnL`, `Total Equity` (+ growth `%`), and `Free Margin` with a visual margin-utilization bar.

> **Architectural Rule:** Position sizing formulas (`fix`, `dynamic_margin`, `dynamic_risk_per_pip`, `dynamic_risk_atr_pips`, adaptive sizing, and recurrent sizing) remain in **Pillar 2: Risk & Trade Types** ([trade_risk_trade_types_panel.md](./trade_risk_trade_types_panel.md)). Pillar 3 owns the **capital pool, margin type, and leverage ceiling**; Pillar 2 owns **per-trade risk allocation**.

---

## Phase 2: Multi-Account Topologies (Progressive Disclosure)

Replaces the cluttered vertical stack in `TradingPanelAccountSettings.tsx` with a single **Account Topology** segmented selector. By default, **Single Account (`A1`)** is selected so beginners never see multi-account complexity unless they opt in.

### **UI Elements:**

* **Topology Mode Selector:** `[ Single (A1) ]` | `[ Serial Reserve (S1–S10) ]` | `[ Parallel Copy Grid (A2–A15) ]`
* **Single Account Mode (Default):**
  * Only `A1: Root Trading Account` executes trades. Zero secondary drawers rendered.
* **Serial Reserve Mode (`serialTradingEnabled`):**
  * Toggle + concise status indicator explaining the sequential reserve chain (`S1–S10` reserve accounts that automatically take over if the active root account drains).
* **Parallel Copy Grid (`parallelAccounts`, up to 14 clones):**
  * Shows count badge (`{parallelAccounts.length}/14`) and combined equity overview card (`Combined Initial Equity` & `Combined Equity Growth %`).
  * **Quick Action Toolbar:**
    * `+ Add Parallel Account` (auto-assigns next `A2`..`A15` ID).
    * `Apply 10-Account Preset` (`A2–A7` Normal, `A8–A9` Hedge, `A10–A11` Invert).
    * `Reset All` (returns all clones to `normal` + active) and `Delete All`.
  * **Compact Account Rows (Collapsible Cards):**
    * Each row shows ID (`A2`, `A3`...), active status dot, execution mode pill (`Normal` / `Hedge 50/50` / `Invert`), and quick delete icon.
    * Expanding a row exposes `Simultaneous Trade` toggle (`simultaneousTradeState`) and `Execution Mode` dropdown (`tradeExecutionMode`: `'normal' | 'hedge' | 'invert'`).

> **Naming Clarification (v3 → v4 Fix):** Keep *Parallel Accounts* (cloned portfolio accounts inside one strategy) clearly distinct from *Multi-Instance Workspaces* (`MultiInstanceDashboard.tsx`). In v4, the top-bar button currently labeled `"Parallel Mode"` in `LabHeader.tsx` should be renamed **`Workspaces`** (or **`Multi-Sandbox`**) so users never confuse multi-chart tabs with parallel copy accounts.

---

## Phase 3: Capital Guardrails, Circuit Breakers & HFT Hedge

Groups global account-level safety kill switches and hedge replication together, removing `Trade Breaker` from the execution rule form (`TradingConfiguration.tsx`).

### **UI Elements:**

* **Capital Protection & Trade Breaker Block:**
  * **Manual Trade Breaker (`tradingConfig.tradeBreaker`):** Prominent red safety lock switch — *"Freeze all new entries immediately while keeping existing trade management active."*
  * **Auto-Breaker on Equity Growth % (`autoTradeBreakerByEquityPct`):**
    * `[ ] Pause trading when Combined Equity Growth reaches [ 5.0 ] %` (`autoTradeBreakerEquityPctValue`).
  * **Auto-Breaker on Closed Trade Count (`autoTradeBreakerByCount`):**
    * `[ ] Pause trading after [ 200 ] closed trades` (`autoTradeBreakerCountValue`).
  * **Planned v4 Prop-Firm Guardrail Slot:**
    * `[ ] Max Daily Drawdown Limit [ 5.0 ] %` / `[ ] Max Total Trailing Drawdown [ 10.0 ] %` (noted as a v4 schema extension to support prop-firm backtesting noted in `Feature_Fulfillment.md`).
* **HFT Opposite-Hedge Replication Accordion (Collapsed by Default):**
  * Consolidates `TradingPanelHFTMode.tsx`:
    * `[ ] Enable HFT Hedge Replication` (`isHftModeActive`).
    * When enabled, reveals:
      * `Lot Size Scale Factor` slider (`0.1x`–`2.0x`, `hftScaleFactor`).
      * `[X] Sync Stop Loss with Main Trade` (`hftSyncStopLoss`); when unchecked, reveals `Manual SL (Pips)`, `Take Profit (Pips)`, and `Risk/Reward` (`hftStopLossPips`, `hftTakeProfitPips`, `hftRewardRiskRatio`).
      * `Force Auto Exit`: `Exit after N Pips` (`hftExitAfterNPips`) and `Exit after N Candles` + Source (`hftExitAfterNCandles`, `hftExitCandlesSource`: `alpha | beta | delta`).
    * **Compact Live Hedge Readout:** Surfaces `fetchHFTTradeState` (`Open HFT Trades`, `Exposure Lots`, `Net PnL`, `Best / Worst Pips`) only while `isHftModeActive` is on.

---

## Phase 4: Chart Visibility, Visual Styling & Display Preferences

Unifies `TradingPanelVisibility.tsx` and the visual smoothing settings from `SmoothingIndicatorPanel.tsx` into one clean visual preferences drawer.

### **UI Elements:**

* **Chart Stream Visibility:**
  * `[X] Alpha Base Chart` (`visibilitySettings.alphaVisible` / `dataSettings.showAlpha`)
  * `[ ] Beta Aggregate Chart` (`visibilitySettings.betaVisible` / `dataSettings.showBeta`)
  * `[ ] Delta Layer Chart` (`visibilitySettings.deltaVisible` / `dataSettings.showDelta`)
  * `[X] Secondary Charts Container` (`visibilitySettings.secondaryChartsVisible`)
* **Indicator Overlays & Floating HUD Chips:**
  * `[X] Main Entry Indicator Overlay` (`visibilitySettings.mainIndicatorVisible`)
  * `[X] Subplot Indicators` (`visibilitySettings.subplotsVisible`)
  * `[ ] Trend Strength HUD` (`visibilitySettings.trendStrengthVisible`)
  * `[ ] Volatility Regime HUD` (`visibilitySettings.volatilityRegimeMonitorVisible`)
  * `[ ] ATR Value Box HUD` (`visibilitySettings.atrValueBoxVisible`)
  * `[X] Trading Session Background Bands` (`visibilitySettings.tradingSessionVisible` — new v4 toggle, see [trading_session_indicator.md](./trading_session_indicator.md)) + Band Opacity slider (`5%`–`25%`).
* **Heikin Ashi Display Smoothing (`heikinAshiSettings`):**
  * Independent stream toggles (`alphaEnabled`, `betaEnabled`, `deltaEnabled`) and `Smooth Length` (`smoothLen`).
* **Candlestick Color Palette:**
  * 4 color pickers (`candleUpColor`, `candleDownColor`, `wickUpColor`, `wickDownColor`) plus one-click preset themes (e.g., *Emerald/Rose*, *Classic Monochrome*, *High Contrast*).

---

## Phase 5: Config Portability, Strategy Presets & Diagnostics Settings

Centralizes saving, loading, exporting, and ML/developer logging toggles so the top playback bar stays clean and uncluttered.

### **UI Elements:**

* **Strategy Presets Manager (Replaces `CollapsiblePresetMenu.tsx`):**
  * Save current `indicatorSettings` + `tradingConfig` + `leverageSettings` snapshot with a custom name.
  * One-click load (with confirmation) or delete.
  * **Starter Templates (v4 Onboarding):** Include 3–4 read-only built-in starter presets (e.g., *Gold London Breakout*, *Stochastic Scalper*, *Supertrend Swing*) alongside user-saved presets.
  * **Required Store Fix:** Connect directly to `useIndicatorsStore()` instead of calling `useTradingSlice()` independently (fixes the v3 bug where loaded presets failed to update live simulator state without a reload), and migrate key `leveragetrading_v3_presets` → `leveragetrading_v4_presets` with automatic read fallback.
* **Configuration Portability (Moved from `SimulatorControls.tsx`):**
  * `Import Config (.json)` (`loadConfigUtility`) — restores full strategy, leverage, data, account, visibility, and preset state.
  * `Export Backtest Snapshot (.json)` (`exportConfigUtility`) — exports full metrics, configs, account equity summary, and `trade_history_book`.
  * `Export Candle Streams (.csv)` (`saveDataIntoCsv`) — quick download of active Alpha/Beta/Delta OHLC data.
* **Diagnostics & ML Feature Log Settings:**
  * `[X] Record ML Feature Log` (`isFeatureLogActive`)
  * `[ ] Show Feature Log Book in Bottom Dock` (`isVisibilityLogActive`)
  * `Feature Log Indicator Column Filter` (`indicatorCheckedState` checkboxes, including the new `trading_session` columns)
  * `[ ] Enable Developer Console Stream` (`systemDeployLog` visibility toggle in the Bottom Dock)

---

## Structural Layout Strategy & Store Mapping

| Phase | Functional Focus | Design Goal | Store Slice(s) | Legacy v3 Component(s) Consolidated |
| --- | --- | --- | --- | --- |
| **1. Core Capital & Margin** | Balance, Currency, Leverage, Margin Type | Single source of truth for root account `A1` | `useLeverageSlice`, `useDataSlice` | `TradingPanelAccountSettings`, `TradingPanelLeverageSettings`, `AccountInfo` |
| **2. Account Topologies** | Single, Serial (`S1–S10`), Parallel (`A2–A15`) | Hide multi-account complexity unless opted in | `useTradingSlice` (`parallelAccounts`, `serialTradingEnabled`) | `TradingPanelAccountSettings` |
| **3. Capital Guardrails & HFT** | Trade Breakers & HFT Opposite Hedge | Group capital kill switches & hedge replication | `useTradingSlice` | `TradingConfiguration` (Breaker), `TradingPanelHFTMode` |
| **4. Visibility & Styling** | Streams, HUD Overlays, Session Bands, Colors | Clean chart customization without panel bloat | `useVisibilitySlice`, `useDataSlice` | `TradingPanelVisibility`, `SmoothingIndicatorPanel` |
| **5. Portability & Diagnostics** | Presets, JSON/CSV Export, ML & Dev Logs | Reliable save/load & clean telemetry toggles | `useIndicatorsStore`, `useFeatureLogSlice` | `CollapsiblePresetMenu`, `SimulatorControls` (JSON), `TradingPanelIndicatorLog` (toggles) |
