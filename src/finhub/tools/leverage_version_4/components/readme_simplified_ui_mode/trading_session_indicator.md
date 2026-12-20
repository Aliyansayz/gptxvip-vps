# Trading Session Indicator Specification (Leverage Trading Version 4)

**Target Location:** `src/finhub/tools/leverage_version_4/components/readme_simplified_ui_mode/`  
**Related Specs:** [simplified_minimal_ui.md](./simplified_minimal_ui.md) | [trade_execution_rules_panel.md](./trade_execution_rules_panel.md) | [account_balance_and_settings.md](./account_balance_and_settings.md)

---

## 1. Overview & Purpose

The **Trading Session** indicator is a new **Integral Market-Context Indicator** for Leverage Trading Version 4 (`functions/api/indicators/integral/`). It classifies every candle and live tick into the four global Forex liquidity windows—**Sydney**, **Tokyo**, **London**, and **New York**—while enforcing **automatic Daylight Saving Time (DST)** transitions and **Forex Weekend Market Closure**.

### Why Version 4 Needs This Indicator
Currently, `leverage_version_4` only has `timeFilterManager.ts` (`TradingPanelTimeFilter.tsx`), which parses a static manual offset (`GMT+3`) and static `HH:MM-HH:MM` strings. That approach breaks whenever:
- US (`America/New_York`), UK (`Europe/London`), and Australian (`Australia/Sydney`) DST clocks shift on different weeks of the year.
- Users want to visually see session opens, closes, and high-volume overlaps (`London + New York`) directly on `CandlestickSimulatorCanvas`.
- ML feature pipelines (`FeatureLogBook` via `fetchIndicatorAlpha.ts`) need categorical and boolean session context attached to every closed trade.

### Three Integrated Roles in Version 4
1. **Visual Chart Overlay & Live Command Bar Pill:** Color-coded background session bands on the Alpha chart + real-time active session pill in `TopCommandBar` (`StatusBadge` from `src/components/designSystem`).
2. **Execution Guardrail Filter (Pillar 1 — Phase 4):** Powers the `[ ] Session Window Limit` guardrail in [trade_execution_rules_panel.md](./trade_execution_rules_panel.md) (`Sydney`, `Tokyo`, `London`, `New York`, `Require Overlap`, `Block Forex Weekend`, and optional `Close on Session End`).
3. **Structured Indicator & ML Feature Log:** Emits session metrics in `fetchIndicatorAlpha.ts` so `TradingPanelIndicatorLog.tsx` and `FeatureLogBook.tsx` automatically record session context via `normalizeIndicatorIntoDataSource.ts`.

---

## 2. Canonical Reference Logic (Python Source of Truth)

The TypeScript implementation must preserve the exact behavioral rules of the reference Python engine below:

```python
from datetime import datetime, time, timezone
from zoneinfo import ZoneInfo

# Standard local Forex session hours (automatically adjusts for DST)
SESSIONS = {
    "Sydney":   ("Australia/Sydney", time(8, 0),  time(17, 0)),
    "Tokyo":    ("Asia/Tokyo",       time(9, 0),  time(18, 0)),
    "London":   ("Europe/London",    time(8, 0),  time(17, 0)),
    "New York": ("America/New_York", time(8, 0),  time(17, 0)),
}

def is_forex_weekend(utc_now: datetime) -> bool:
    """Forex is closed from Friday 17:00 to Sunday 17:00 New York time."""
    ny_now = utc_now.astimezone(ZoneInfo("America/New_York"))
    weekday = ny_now.weekday()  # Mon=0 ... Fri=4, Sat=5, Sun=6
    if weekday == 5:  # Saturday
        return True
    if weekday == 4 and ny_now.time() >= time(17, 0):  # Friday after 5 PM NY
        return True
    if weekday == 6 and ny_now.time() < time(17, 0):   # Sunday before 5 PM NY
        return True
    return False

def get_active_sessions(utc_now: datetime | None = None) -> list[str]:
    if utc_now is None:
        utc_now = datetime.now(timezone.utc)

    if is_forex_weekend(utc_now):
        return []

    active = []
    for name, (tz_name, start, end) in SESSIONS.items():
        local_time = utc_now.astimezone(ZoneInfo(tz_name)).time()
        if start <= local_time < end:
            active.append(name)

    return active
```

### Session Schedule Summary

| Session | IANA Time Zone | Local Window (`start <= t < end`) | Typical UTC (Northern Winter) | Typical UTC (Northern Summer) | Market Character |
| --- | --- | --- | --- | --- | --- |
| **Sydney** | `Australia/Sydney` | `08:00 – 17:00` | `21:00 – 06:00 UTC` (AEDT) | `22:00 – 07:00 UTC` (AEST) | Pacific open, AUD/NZD liquidity |
| **Tokyo** | `Asia/Tokyo` | `09:00 – 18:00` | `00:00 – 09:00 UTC` (JST, no DST) | `00:00 – 09:00 UTC` (JST, no DST) | Asian range, JPY crosses |
| **London** | `Europe/London` | `08:00 – 17:00` | `08:00 – 17:00 UTC` (GMT) | `07:00 – 16:00 UTC` (BST) | Highest institutional FX volume |
| **New York** | `America/New_York` | `08:00 – 17:00` | `13:00 – 22:00 UTC` (EST) | `12:00 – 21:00 UTC` (EDT) | US macro releases, Gold & Nasdaq peak |

---

## 3. TypeScript Port Blueprint (Zero-Dependency & DST-Accurate)

**Target File:** `src/finhub/tools/leverage_version_4/functions/api/indicators/integral/tradingSession.ts`

Because modern browsers and Node runtimes include full IANA timezone + DST data via native `Intl.DateTimeFormat`, **no third-party library (such as `luxon` or `moment-timezone`) is needed**.

### Design Rules & Performance Safeguards
1. **Module-Level Cached Formatters:** Construct `Intl.DateTimeFormat` once per timezone at module scope (4 session formatters total, with `America/New_York` reused for weekend checks). Never instantiate `Intl.DateTimeFormat` inside a per-candle loop.
2. **Timestamp Normalization (`toUtcDate`):** Candles in `leverage_version_4` normally store `time` in Unix milliseconds (`Ohlc.time`), while legacy utilities sometimes pass Unix seconds (`timestamp < 1e11`). Support both cleanly: `timestamp < 1e11 ? timestamp * 1000 : timestamp`.
3. **Midnight `24` Guard:** Some JS engines format midnight under `hourCycle: 'h23'` or `'h24'` quirks; normalize `hour === 24 ? 0 : hour` defensively.
4. **Minute-Bucket Memoization for 100k-Row Backtests:** Session membership only changes on minute boundaries. Caching results keyed by `Math.floor(utcMs / 60_000)` cuts `Intl` formatting calls by **12x–60x** on `5s` and `1s` datasets.
5. **Asset Flexibility (`respectForexWeekend`):** Defaults to `true` (matching Python `is_forex_weekend`). Expose an optional flag `respectForexWeekend?: boolean` so 24/7 crypto feeds (`Bitcoin`, `Ethereum`) can opt out of weekend closure while still viewing global session liquidity windows.

### Reference TypeScript Implementation Blueprint

```ts
import { Ohlc } from '../baseline';

export type TradingSessionName = 'Sydney' | 'Tokyo' | 'London' | 'New York';

export interface SessionDefinition {
  name: TradingSessionName;
  timeZone: string;
  startMinutes: number; // inclusive minutes from local midnight
  endMinutes: number;   // exclusive minutes from local midnight
}

export interface TradingSessionOptions {
  /** Close market from Fri 17:00 to Sun 17:00 America/New_York (default: true). */
  respectForexWeekend?: boolean;
}

export interface TradingSessionState {
  timestamp: number;
  activeSessions: TradingSessionName[];
  isWeekend: boolean;
  isOverlap: boolean;
  sessionCount: number;
  /** Human-readable summary, e.g. "London + New York", "Off-Session", or "Market Closed (Weekend)". */
  label: string;
  sydney: boolean;
  tokyo: boolean;
  london: boolean;
  newYork: boolean;
}

export interface TradingSessionSeries {
  states: TradingSessionState[];
  labels: string[];
  isWeekend: boolean[];
  isOverlap: boolean[];
  sessionCount: number[];
}

export const TRADING_SESSIONS: readonly SessionDefinition[] = [
  { name: 'Sydney',   timeZone: 'Australia/Sydney', startMinutes: 8 * 60, endMinutes: 17 * 60 },
  { name: 'Tokyo',    timeZone: 'Asia/Tokyo',       startMinutes: 9 * 60, endMinutes: 18 * 60 },
  { name: 'London',   timeZone: 'Europe/London',    startMinutes: 8 * 60, endMinutes: 17 * 60 },
  { name: 'New York', timeZone: 'America/New_York', startMinutes: 8 * 60, endMinutes: 17 * 60 },
] as const;

const WEEKDAY_MAP: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

const FORMATTERS = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = FORMATTERS.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    FORMATTERS.set(timeZone, formatter);
  }
  return formatter;
}

function getLocalClock(utcDate: Date, timeZone: string): { weekday: number; minutesOfDay: number } {
  const parts = getFormatter(timeZone).formatToParts(utcDate);
  let weekdayStr = 'Mon';
  let hour = 0;
  let minute = 0;

  for (const part of parts) {
    if (part.type === 'weekday') weekdayStr = part.value;
    else if (part.type === 'hour') hour = Number(part.value);
    else if (part.type === 'minute') minute = Number(part.value);
  }

  if (hour === 24) hour = 0;
  return {
    weekday: WEEKDAY_MAP[weekdayStr] ?? 0,
    minutesOfDay: hour * 60 + minute,
  };
}

export function normalizeUtcMs(timestamp: number): number {
  return timestamp < 1e11 ? timestamp * 1000 : timestamp;
}

/**
 * Forex is closed from Friday 17:00 to Sunday 17:00 America/New_York time.
 */
export function isForexWeekend(utcInput: Date | number = Date.now()): boolean {
  const utcDate = utcInput instanceof Date ? utcInput : new Date(normalizeUtcMs(utcInput));
  const { weekday, minutesOfDay } = getLocalClock(utcDate, 'America/New_York');
  const fivePm = 17 * 60;

  if (weekday === 5) return true; // Saturday
  if (weekday === 4 && minutesOfDay >= fivePm) return true; // Friday >= 17:00 NY
  if (weekday === 6 && minutesOfDay < fivePm) return true;  // Sunday < 17:00 NY
  return false;
}

/**
 * Returns active Forex session names for a UTC instant (auto-adjusting for DST).
 */
export function getActiveSessions(
  utcInput: Date | number = Date.now(),
  options: TradingSessionOptions = {}
): TradingSessionName[] {
  const { respectForexWeekend = true } = options;
  const utcDate = utcInput instanceof Date ? utcInput : new Date(normalizeUtcMs(utcInput));

  if (respectForexWeekend && isForexWeekend(utcDate)) {
    return [];
  }

  const active: TradingSessionName[] = [];
  for (const session of TRADING_SESSIONS) {
    const { minutesOfDay } = getLocalClock(utcDate, session.timeZone);
    if (minutesOfDay >= session.startMinutes && minutesOfDay < session.endMinutes) {
      active.push(session.name);
    }
  }
  return active;
}

export function evaluateTradingSession(
  timestamp: number,
  options: TradingSessionOptions = {}
): TradingSessionState {
  const { respectForexWeekend = true } = options;
  const utcMs = normalizeUtcMs(timestamp);
  const utcDate = new Date(utcMs);
  const weekend = respectForexWeekend && isForexWeekend(utcDate);
  const activeSessions = weekend ? [] : getActiveSessions(utcDate, { respectForexWeekend: false });

  const label = weekend
    ? 'Market Closed (Weekend)'
    : activeSessions.length > 0
      ? activeSessions.join(' + ')
      : 'Off-Session';

  return {
    timestamp: utcMs,
    activeSessions,
    isWeekend: weekend,
    isOverlap: activeSessions.length > 1,
    sessionCount: activeSessions.length,
    label,
    sydney: activeSessions.includes('Sydney'),
    tokyo: activeSessions.includes('Tokyo'),
    london: activeSessions.includes('London'),
    newYork: activeSessions.includes('New York'),
  };
}

/**
 * High-performance batch calculation across OHLC datasets using minute-bucket memoization.
 */
export function calculateTradingSessions(
  data: Ohlc[],
  options: TradingSessionOptions = {}
): TradingSessionSeries {
  const states: TradingSessionState[] = new Array(data.length);
  const labels: string[] = new Array(data.length);
  const isWeekendArr: boolean[] = new Array(data.length);
  const isOverlapArr: boolean[] = new Array(data.length);
  const sessionCountArr: number[] = new Array(data.length);

  const minuteCache = new Map<number, Omit<TradingSessionState, 'timestamp'>>();

  for (let i = 0; i < data.length; i++) {
    const utcMs = normalizeUtcMs(data[i].time);
    const minuteBucket = Math.floor(utcMs / 60_000);

    let cached = minuteCache.get(minuteBucket);
    if (!cached) {
      const { timestamp: _ignored, ...rest } = evaluateTradingSession(utcMs, options);
      cached = rest;
      minuteCache.set(minuteBucket, cached);
    }

    states[i] = { timestamp: utcMs, ...cached };
    labels[i] = cached.label;
    isWeekendArr[i] = cached.isWeekend;
    isOverlapArr[i] = cached.isOverlap;
    sessionCountArr[i] = cached.sessionCount;
  }

  return {
    states,
    labels,
    isWeekend: isWeekendArr,
    isOverlap: isOverlapArr,
    sessionCount: sessionCountArr,
  };
}
```

---

## 4. Data Source & Timestamp Compatibility Analysis

| Data Source Mode | Existing Timestamp Behavior in `leverage_version_4` | Compatibility with `tradingSession.ts` |
| --- | --- | --- |
| **CSV Import (`normalizeCsvFile.ts`)** | `parseCsvCandles(csvText, timezone)` converts broker timestamps (default `GMT+3`) into **true UTC epoch ms** (`asUtc - timezoneOffsetMinutes * 60_000`). | **100% Native Compatibility.** DST session detection aligns accurately with historical broker bars. |
| **Live Feed (`liveDataFetchMode.ts`)** | Streams real-time Unix UTC timestamps from MT5 / live providers. | **100% Native Compatibility.** Command Bar pill and canvas overlay reflect live global session transitions. |
| **Synthetic Simulator (`simulationDataOhlcParameter.ts`)** | Generates synthetic candles starting from a generated timestamp sequence. | **Enhancement Recommended:** Add an optional `Simulation Start UTC Anchor` selector (e.g., *Current Time*, *Monday 00:00 UTC*, *London Open 08:00 UTC*) in Pillar 1 Phase 1 so synthetic backtests can deterministically test session opens, overlaps, and weekend closures. |

---

## 5. Full Codebase Integration Map (File-by-File Plan)

| Layer | Target File in `leverage_version_4` | Planned Responsibility |
| --- | --- | --- |
| **Indicator Core** | `functions/api/indicators/integral/tradingSession.ts` | `TRADING_SESSIONS`, `isForexWeekend`, `getActiveSessions`, `evaluateTradingSession`, `calculateTradingSessions` |
| **Unit Tests** | `functions/api/indicators/integral/tradingSession.test.ts` | DST shift checks, NY Friday/Sunday 17:00 weekend boundaries, overlap & off-session assertions |
| **Rule Gatekeeper** | `functions/api/rules/tradingSessionRules.ts` | `shouldAllowTradeByTradingSession(timestamp, config)` checking `allowedTradingSessions`, `requireSessionOverlap`, `blockForexWeekend`, plus `shouldExitOnSessionClose` |
| **Entry/Exit Pipeline** | `functions/api/rules/tradingEntryIndicatorRules.ts` & `tradingTimeExitRules.ts` | Call `shouldAllowTradeByTradingSession` right alongside `shouldAllowTradeByTimeFilter` (`timeFilterTradingRules.ts`); support optional `exitOnSessionClose` in `tradingTimeExitRules.ts` |
| **Rules Schema** | `functions/api/rules/tradingRules.ts` | Add `useTradingSessionFilter?: boolean`, `allowedTradingSessions?: TradingSessionName[]`, `requireSessionOverlap?: boolean`, `blockForexWeekend?: boolean`, `exitOnSessionClose?: boolean` |
| **Store Slices** | `stores/indicators_store.tsx`, `useIndicatorSlice.ts`, `useTradingSlice.ts`, `useVisibilitySlice.ts` | Add `indicatorSettings.tradingSession` (`enabled`, `respectForexWeekend`, `showOverlapHighlight`), `tradingConfig` session filter fields, and `visibilitySettings.tradingSessionVisible` + `tradingSessionBandOpacity` |
| **Computed Hook** | `components/CandlestickSimulator/useComputedIndicators.ts` | Compute `tradingSessions = calculateTradingSessions(data, { respectForexWeekend })` once per dataset change and pass to `computedIndicators` |
| **State & ML Log** | `functions/api/indicatorState/fetchIndicatorAlpha.ts` | Append `'Trading Session'` (`key: 'trading_session'`) row with `Active Session`, `Session Count`, `Overlap`, `Weekend`, `Sydney`, `Tokyo`, `London`, `New York` — automatically appearing in `TradingPanelIndicatorLog.tsx` and normalizing via `normalizeIndicatorIntoDataSource.ts` into `FeatureLogBook` (`trading_session_alpha_active_session`, `trading_session_alpha_london`, etc.) |
| **Canvas Overlay** | `components/utils/canvasRenderer.ts` & `CandlestickSimulatorCanvas.tsx` | Add `drawTradingSessionOverlay(context)` between `drawAxesAndGrid` and `drawCandlesAndVolume` |

---

## 6. UI / UX Integration Across Version 4

### A. Chart Canvas Visual Overlay (`canvasRenderer.ts`)
When `visibilitySettings.tradingSessionVisible` is enabled:
- **Session Background Bands:** Render subtle translucent vertical bands (`6%–10%` opacity) across consecutive candles belonging to active sessions:
  - `Sydney`: Indigo (`rgba(99, 102, 241, 0.08)`)
  - `Tokyo`: Amber (`rgba(245, 158, 11, 0.08)`)
  - `London`: Cyan (`rgba(6, 182, 212, 0.08)`)
  - `New York`: Emerald (`rgba(16, 185, 129, 0.08)`)
- **Overlap Accent Ribbon:** A thin `3px` top-edge bar (`rgba(34, 211, 238, 0.65)`) whenever `isOverlap === true` (e.g., `London + New York`), visually highlighting peak volatility without cluttering wicks.
- **Session Transition Markers:** Dotted vertical line + micro label (`SYD`, `TOK`, `LON`, `NY`, `WKND`) at the first candle where a session opens or weekend closure begins.

### B. Top Command Bar Live Pill (`TopCommandBar.tsx`)
Uses the root `StatusBadge` (`src/components/designSystem/index.tsx`):
- Active single session: `StatusBadge status="info"` → `London`
- Active overlap (`sessionCount >= 2`): `StatusBadge status="success"` → `London + New York`
- Off-session: `StatusBadge status="neutral"` → `Off-Session`
- Weekend closure: `StatusBadge status="warning"` → `Market Closed (Weekend)`

### C. Execution & Rules Panel — Phase 4 Guardrails (`trade_execution_rules_panel.md`)
Upgrades `[ ] Session Window Limit (e.g., Only trade London Open)` with:
- `[ ] Enable Trading Session Filter` (`useTradingSessionFilter`)
- **4 Session Toggle Chips:** `[Sydney]` `[Tokyo]` `[London]` `[New York]` (`allowedTradingSessions`)
- `[ ] Require Session Overlap Only` (`requireSessionOverlap` — e.g., only enter when 2+ sessions are open)
- `[X] Block Forex Weekend (Fri 17:00 – Sun 17:00 NY)` (`blockForexWeekend`)
- `[ ] Auto-Close Open Trades on Allowed Session End` (`exitOnSessionClose`)
- **24h UTC Session Preview Strip:** Compact horizontal bar showing current UTC session spans with DST auto-adjusted start/end hours for today's date.

### D. Account & Settings Panel — Phase 4 Visibility (`account_balance_and_settings.md`)
- `[X] Show Trading Session Bands on Chart` (`visibilitySettings.tradingSessionVisible`)
- `Session Band Opacity` slider (`5%`–`25%`)

### E. Monitor Log & Complex UI Mode Bridge
- **`MonitorLogPanel.tsx`:** Add a **Trading Session** row under *Active Filters & Extra Rules* showing the current candle's `label`, `isOverlap`, and `ALLOWED` / `BLOCKED` gate status.
- **`TradingPanelTimeFilter.tsx` (Complex UI Mode):** Add a top mode toggle (`[ DST-Aware Sessions ] | [ Legacy Custom GMT Slots ]`) so power users in Complex UI Mode can use the new DST-aware sessions or fall back to manual `GMT+X` slot rules without breaking legacy configs.

---

## 7. Edge Cases, DST Pitfalls & Verification Test Matrix

### Critical DST Behavior to Preserve
1. **Hemisphere DST Inversion:** `Australia/Sydney` uses **AEDT (UTC+11)** roughly Oct–Apr and **AEST (UTC+10)** roughly Apr–Oct, whereas `Europe/London` and `America/New_York` are on Standard Time in winter and Daylight Time in summer. `Asia/Tokyo` (`JST`, UTC+9) never observes DST. Using IANA zones via `Intl.DateTimeFormat` handles all four calendars automatically.
2. **2-Week US/UK DST Gap (March & Oct/Nov):** `America/New_York` switches DST earlier in March and later in autumn than `Europe/London`, temporarily shifting the `London + New York` overlap window. Never hardcode UTC offsets—always compute per timestamp via IANA time zones.

### Unit Test Verification Matrix (`tradingSession.test.ts`)

| Test Case | UTC Timestamp (ISO) | NY Local Time | Expected `isWeekend` | Expected `getActiveSessions` |
| --- | --- | --- | --- | --- |
| **Northern Winter Overlap** | `2026-01-14T14:30:00Z` | Wed `09:30` EST | `false` | `['London', 'New York']` |
| **Northern Summer Overlap** | `2026-07-15T13:30:00Z` | Wed `09:30` EDT | `false` | `['London', 'New York']` |
| **US/UK DST Mismatch Week** | `2026-03-18T12:30:00Z` | Wed `08:30` EDT (London still `12:30` GMT) | `false` | `['London', 'New York']` |
| **Sydney + Tokyo Overlap (Winter)** | `2026-01-14T02:00:00Z` | Tue `21:00` EST | `false` | `['Sydney', 'Tokyo']` |
| **Tokyo + London Overlap (Summer)** | `2026-07-15T07:30:00Z` | Wed `03:30` EDT | `false` | `['Tokyo', 'London']` |
| **Friday 16:59 NY (Last Open Min)** | `2026-01-16T21:59:00Z` | Fri `16:59` EST | `false` | `['New York']` |
| **Friday 17:00 NY (Weekend Close)** | `2026-01-16T22:00:00Z` | Fri `17:00` EST | `true` | `[]` |
| **Saturday Midday** | `2026-01-17T15:00:00Z` | Sat `10:00` EST | `true` | `[]` |
| **Sunday 16:59 NY (Still Closed)** | `2026-01-18T21:59:00Z` | Sun `16:59` EST | `true` | `[]` |
| **Sunday 17:00 NY (Sydney Open)** | `2026-01-18T22:00:00Z` | Sun `17:00` EST (Mon `09:00` AEDT) | `false` | `['Sydney']` |
| **Crypto `respectForexWeekend: false`** | `2026-01-17T14:00:00Z` | Sat `09:00` EST | `false` | `['New York']` |
| **Unix Seconds vs Milliseconds** | `1768401000` vs `1768401000000` | Identical (`2026-01-14T14:30:00Z`) | `false` | `['London', 'New York']` |
