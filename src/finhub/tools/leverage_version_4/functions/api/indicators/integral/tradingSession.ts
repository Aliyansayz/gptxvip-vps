import type { Ohlc } from '../baseline';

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

export interface SessionUtcWindow {
  name: TradingSessionName;
  startUtcHour: number;
  endUtcHour: number;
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

/**
 * Computes DST-adjusted UTC open/close hours (0-24, may wrap if start > end) for a given UTC date.
 */
export function getSessionUtcWindowsForDate(utcDate: Date = new Date()): SessionUtcWindow[] {
  const utcDayBase = Date.UTC(utcDate.getUTCFullYear(), utcDate.getUTCMonth(), utcDate.getUTCDate(), 12, 0, 0);
  const sampleDate = new Date(utcDayBase);
  const utcMinutes = 12 * 60;

  return TRADING_SESSIONS.map((session) => {
    const { minutesOfDay } = getLocalClock(sampleDate, session.timeZone);
    // Offset in minutes (positive if ahead of UTC, negative if behind)
    let offsetMinutes = minutesOfDay - utcMinutes;
    if (offsetMinutes > 12 * 60) offsetMinutes -= 24 * 60;
    if (offsetMinutes < -12 * 60) offsetMinutes += 24 * 60;

    const normalizeHour = (m: number) => (((m / 60) % 24) + 24) % 24;
    return {
      name: session.name,
      startUtcHour: normalizeHour(session.startMinutes - offsetMinutes),
      endUtcHour: normalizeHour(session.endMinutes - offsetMinutes),
    };
  });
}
