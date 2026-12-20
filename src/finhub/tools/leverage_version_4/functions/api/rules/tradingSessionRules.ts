import { evaluateTradingSession } from '../indicators/integral/tradingSession.ts';
import type { TradingRulesConfig } from './tradingRules.ts';

/**
 * Evaluates whether a new entry is permitted at `timestamp` under the active Trading Session filter.
 */
export function shouldAllowTradeByTradingSession(
  timestamp: number,
  config?: TradingRulesConfig
): boolean {
  if (!config?.useTradingSessionFilter) return true;

  const respectForexWeekend = config.blockForexWeekend !== false;
  const state = evaluateTradingSession(timestamp, { respectForexWeekend });

  if (state.isWeekend && respectForexWeekend) {
    return false;
  }

  if (config.requireSessionOverlap && !state.isOverlap) {
    return false;
  }

  const allowed = config.allowedTradingSessions;
  if (allowed && allowed.length > 0) {
    return state.activeSessions.some((session) => allowed.includes(session));
  }

  return state.activeSessions.length > 0;
}

/**
 * Checks whether an open trade should close because the allowed trading session window ended.
 */
export function shouldExitOnTradingSessionClose(
  timestamp: number,
  config?: TradingRulesConfig
): boolean {
  if (!config?.useTradingSessionFilter || !config?.exitOnSessionClose) return false;
  return !shouldAllowTradeByTradingSession(timestamp, config);
}
