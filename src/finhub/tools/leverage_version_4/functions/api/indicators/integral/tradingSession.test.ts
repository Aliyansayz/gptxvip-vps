import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isForexWeekend,
  getActiveSessions,
  evaluateTradingSession,
  calculateTradingSessions,
} from './tradingSession.ts';
import { shouldAllowTradeByTradingSession, shouldExitOnTradingSessionClose } from '../../rules/tradingSessionRules.ts';

test('Northern Winter London + New York overlap (2026-01-14T14:30:00Z)', () => {
  const ts = Date.parse('2026-01-14T14:30:00Z');
  assert.equal(isForexWeekend(ts), false);
  assert.deepEqual(getActiveSessions(ts), ['London', 'New York']);
  const state = evaluateTradingSession(ts);
  assert.equal(state.isOverlap, true);
  assert.equal(state.label, 'London + New York');
});

test('Northern Summer London + New York overlap (2026-07-15T13:30:00Z)', () => {
  const ts = Date.parse('2026-07-15T13:30:00Z');
  assert.equal(isForexWeekend(ts), false);
  assert.deepEqual(getActiveSessions(ts), ['London', 'New York']);
});

test('US/UK DST mismatch week in March (2026-03-18T12:30:00Z)', () => {
  // NY is already EDT (08:30 local), London is still GMT (12:30 local)
  const ts = Date.parse('2026-03-18T12:30:00Z');
  assert.equal(isForexWeekend(ts), false);
  assert.deepEqual(getActiveSessions(ts), ['London', 'New York']);
});

test('Sydney + Tokyo overlap in Northern Winter (2026-01-14T02:00:00Z)', () => {
  const ts = Date.parse('2026-01-14T02:00:00Z');
  assert.deepEqual(getActiveSessions(ts), ['Sydney', 'Tokyo']);
});

test('Tokyo + London overlap in Northern Summer (2026-07-15T07:30:00Z)', () => {
  const ts = Date.parse('2026-07-15T07:30:00Z');
  assert.deepEqual(getActiveSessions(ts), ['Tokyo', 'London']);
});

test('Friday 16:59 NY is open vs Friday 17:00 NY is weekend closed', () => {
  const openTs = Date.parse('2026-01-16T21:59:00Z');
  const closedTs = Date.parse('2026-01-16T22:00:00Z');
  assert.equal(isForexWeekend(openTs), false);
  // At 21:59 UTC in Jan (AEDT UTC+11), Sydney clock is 08:59 and NY is 16:59 -> matches Python get_active_sessions
  assert.deepEqual(getActiveSessions(openTs), ['Sydney', 'New York']);
  assert.equal(isForexWeekend(closedTs), true);
  assert.deepEqual(getActiveSessions(closedTs), []);
});

test('Saturday midday is closed under Forex weekend', () => {
  const ts = Date.parse('2026-01-17T15:00:00Z');
  assert.equal(isForexWeekend(ts), true);
  assert.deepEqual(getActiveSessions(ts), []);
  assert.equal(evaluateTradingSession(ts).label, 'Market Closed (Weekend)');
});

test('Sunday 16:59 NY is closed vs Sunday 17:00 NY opens Sydney', () => {
  const closedTs = Date.parse('2026-01-18T21:59:00Z');
  const openTs = Date.parse('2026-01-18T22:00:00Z');
  assert.equal(isForexWeekend(closedTs), true);
  assert.deepEqual(getActiveSessions(closedTs), []);
  assert.equal(isForexWeekend(openTs), false);
  assert.deepEqual(getActiveSessions(openTs), ['Sydney']);
});

test('Crypto opt-out (respectForexWeekend: false) evaluates Saturday session', () => {
  const tsOverlap = Date.parse('2026-01-17T14:00:00Z');
  const tsNyOnly = Date.parse('2026-01-17T18:00:00Z');
  assert.deepEqual(getActiveSessions(tsOverlap, { respectForexWeekend: false }), ['London', 'New York']);
  assert.deepEqual(getActiveSessions(tsNyOnly, { respectForexWeekend: false }), ['New York']);
});

test('Unix seconds vs milliseconds produce identical session state', () => {
  const ms = Date.parse('2026-01-14T14:30:00Z');
  const sec = Math.floor(ms / 1000);
  assert.deepEqual(getActiveSessions(sec), getActiveSessions(ms));
});

test('calculateTradingSessions batch engine matches evaluateTradingSession across candles', () => {
  const t1 = Date.parse('2026-01-14T14:30:00Z');
  const t2 = t1 + 5_000;
  const t3 = Date.parse('2026-01-17T15:00:00Z');
  const series = calculateTradingSessions([
    { time: t1, open: 1, high: 2, low: 1, close: 2 },
    { time: t2, open: 2, high: 3, low: 2, close: 3 },
    { time: t3, open: 3, high: 4, low: 3, close: 4 },
  ]);
  assert.equal(series.labels[0], 'London + New York');
  assert.equal(series.labels[1], 'London + New York');
  assert.equal(series.isOverlap[0], true);
  assert.equal(series.isWeekend[2], true);
});

test('shouldAllowTradeByTradingSession & shouldExitOnTradingSessionClose enforce session rules', () => {
  const londonNy = Date.parse('2026-01-14T14:30:00Z');
  const tokyoOnly = Date.parse('2026-01-14T06:30:00Z');
  const weekend = Date.parse('2026-01-17T15:00:00Z');

  const config: any = {
    entryOnSignal: true,
    exitOnSignalReversal: true,
    useStopLoss: true,
    useTakeProfit: true,
    rewardRiskRatio: 1.5,
    useTradingSessionFilter: true,
    allowedTradingSessions: ['London', 'New York'],
    requireSessionOverlap: true,
    blockForexWeekend: true,
    exitOnSessionClose: true,
  };

  assert.equal(shouldAllowTradeByTradingSession(londonNy, config), true);
  assert.equal(shouldAllowTradeByTradingSession(tokyoOnly, config), false);
  assert.equal(shouldAllowTradeByTradingSession(weekend, config), false);
  assert.equal(shouldExitOnTradingSessionClose(tokyoOnly, config), true);
  assert.equal(shouldExitOnTradingSessionClose(londonNy, config), false);
});
