import React, { useMemo } from 'react';
import { Ohlc } from '../../functions/api/indicators/baseline';
import { calculateATR } from '../../functions/api/indicators/integral/atr';
import { linearRegressionSystem } from '../../functions/api/indicators/exclusive/linearRegression';
import { linearRegressionSystem as tsLinearRegression } from '../../functions/api/indicators/trendStrength/trendStrength';
import { priceToPips } from '../../functions/api/middleware/pipsTranslation';
import { useIndicatorsConfig } from '../../stores/indicators_store';

interface ChartHudOverlayProps {
  alphaData: Ohlc[];
  betaData: Ohlc[];
  deltaData: Ohlc[];
  alphaIndex: number;
  betaIndex: number;
  deltaIndex: number;
}

export const ChartHudOverlay: React.FC<ChartHudOverlayProps> = ({
  alphaData,
  betaData,
  deltaData,
  alphaIndex,
  betaIndex,
  deltaIndex,
}) => {
  const { visibilitySettings, indicatorSettings, dataSettings } = useIndicatorsConfig();

  const showVol = !!visibilitySettings.volatilityRegimeMonitorVisible;
  const showAtr = !!visibilitySettings.atrValueBoxVisible;
  const showTrend = !!visibilitySettings.trendStrengthVisible;

  const vrSource = indicatorSettings.volatilityRegime?.dataSource || 'alpha';
  const vrData = vrSource === 'beta' ? betaData : vrSource === 'delta' ? deltaData : alphaData;
  const vrIdx = vrSource === 'beta' ? betaIndex : vrSource === 'delta' ? deltaIndex : alphaIndex;

  const tsSource = indicatorSettings.trendStrength?.dataSource || 'alpha';
  const tsData = tsSource === 'beta' ? betaData : tsSource === 'delta' ? deltaData : alphaData;
  const tsIdx = tsSource === 'beta' ? betaIndex : tsSource === 'delta' ? deltaIndex : alphaIndex;

  const metrics = useMemo(() => {
    if ((!showVol && !showAtr && !showTrend) || alphaData.length === 0) return null;

    let atrPips = 0;
    let zScore = 0;
    let trendLabel = 'N/A';

    if (showAtr && alphaData.length > 0 && alphaIndex >= 0) {
      const slData =
        indicatorSettings.stopLossIndicator?.dataSource === 'beta'
          ? betaData
          : indicatorSettings.stopLossIndicator?.dataSource === 'delta'
            ? deltaData
            : alphaData;
      const slIdx =
        indicatorSettings.stopLossIndicator?.dataSource === 'beta'
          ? betaIndex
          : indicatorSettings.stopLossIndicator?.dataSource === 'delta'
            ? deltaIndex
            : alphaIndex;
      if (slData.length > 0 && slIdx >= 0) {
        const atrs = calculateATR(slData, indicatorSettings.stopLossIndicator?.period || 14);
        const atrVal = atrs[slIdx] || 0;
        const price = slData[slIdx]?.close || 1;
        atrPips = priceToPips(atrVal, (dataSettings.asset as string) || 'Gold', price);
      }
    }

    if (showVol && vrData.length > 0 && vrIdx >= 0) {
      const visibleVr = vrData.slice(0, vrIdx + 1);
      const closes = visibleVr.map((d) => d.close);
      const lr = linearRegressionSystem(
        closes,
        indicatorSettings.volatilityRegime?.period || 30,
        indicatorSettings.volatility?.atrPeriod || 14,
        indicatorSettings.volatilityRegime?.period || 30
      );
      const tsArr = lr.trend_strength;
      const n = tsArr.length;
      if (n > 0) {
        const mean = tsArr.reduce((a, b) => a + b, 0) / n;
        const std = Math.sqrt(tsArr.map((x) => (x - mean) ** 2).reduce((a, b) => a + b, 0) / n);
        zScore = std === 0 ? 0 : (tsArr[n - 1] - mean) / std;
        const volRegime = lr.vol_regime?.[n - 1] ?? 0;
        if (Math.abs(zScore) > 1.5 && volRegime === 1) trendLabel = 'Sc. A (High Z + High Vol)';
        else if (Math.abs(zScore) > 1.5 && volRegime === 0) trendLabel = 'Sc. B (High Z + Low Vol)';
        else if (Math.abs(zScore) <= 1.5 && volRegime === 1) trendLabel = 'Sc. C (Low Z + High Vol)';
        else trendLabel = 'Sc. D (Low Z + Low Vol)';
      }
    }

    let trendStrength = 0;
    if (showTrend && tsData.length > 0 && tsIdx >= 0) {
      const closes = tsData.map((d) => d.close);
      const ts = tsLinearRegression(
        closes,
        indicatorSettings.trendStrength?.slopePeriod || 20,
        indicatorSettings.trendStrength?.volPeriod || 20,
        indicatorSettings.trendStrength?.regimePeriod || 30
      );
      trendStrength = ts.trend_strength?.[tsIdx] ?? 0;
    }

    return { atrPips, zScore, trendLabel, trendStrength };
  }, [
    showVol,
    showAtr,
    showTrend,
    alphaData,
    betaData,
    deltaData,
    alphaIndex,
    betaIndex,
    deltaIndex,
    vrData,
    vrIdx,
    tsData,
    tsIdx,
    indicatorSettings,
    dataSettings.asset,
  ]);

  if (!metrics) return null;

  return (
    <div className="pointer-events-none absolute top-3 left-12 z-10 flex flex-wrap items-center gap-2 font-mono text-[10px] tabular-nums">
      {showVol && (
        <div className="rounded-md border border-zinc-800 bg-zinc-950/85 px-2.5 py-1 text-zinc-200 shadow-md backdrop-blur-xs">
          <span className="text-zinc-500 mr-1.5">VOL Z</span>
          <span className="text-fuchsia-300 font-bold">{metrics.zScore.toFixed(2)}</span>
          <span className="text-zinc-600 mx-1">·</span>
          <span className="text-cyan-300">{metrics.trendLabel}</span>
        </div>
      )}
      {showTrend && (
        <div className="rounded-md border border-zinc-800 bg-zinc-950/85 px-2.5 py-1 text-zinc-200 shadow-md backdrop-blur-xs">
          <span className="text-zinc-500 mr-1.5">TREND</span>
          <span className={metrics.trendStrength >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
            {metrics.trendStrength >= 0 ? '+' : ''}
            {metrics.trendStrength.toFixed(3)}
          </span>
        </div>
      )}
      {showAtr && (
        <div className="rounded-md border border-zinc-800 bg-zinc-950/85 px-2.5 py-1 text-zinc-200 shadow-md backdrop-blur-xs">
          <span className="text-zinc-500 mr-1.5">ATR</span>
          <span className="text-amber-300 font-bold">{metrics.atrPips.toFixed(1)}p</span>
        </div>
      )}
    </div>
  );
};
