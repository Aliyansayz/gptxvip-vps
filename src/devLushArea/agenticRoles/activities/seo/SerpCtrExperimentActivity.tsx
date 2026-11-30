import React, { useState } from 'react';
import { BarChart3, Play, Terminal } from 'lucide-react';
import { toast } from 'sonner';
import { ActivityComponentProps } from '../FallbackRoleActivity';
import RoleActivityFrame from '../../views/components/RoleActivityFrame';

const DEFAULT_CTR = {
  queryCluster: 'Cloud Warehouse Comparison Pages (600 URLs)',
  monthlyImpressions: 1400000,
  avgPosition: 3.2,
  controlTitle: 'Enterprise Cloud Data Warehouse Complete Detailed Feature Overview and Pricing Guide for Organizations | BrandName',
  variantTitle: 'Snowflake vs BigQuery Pricing (2026): Live Cost Matrix',
  controlCtrPct: 2.1,
  variantCtrPct: 4.3,
  pValue: 0.004,
  projectedMonthlyLiftVisits: 30800,
};

export const SerpCtrExperimentActivity: React.FC<ActivityComponentProps> = ({
  step,
  exercises,
  onComplete,
}) => {
  const currentExercise = exercises[step] || exercises[0];
  const exp = (currentExercise?.roleSpecificData as any)?.data?.ctrExperiment || DEFAULT_CTR;

  const [activeTab, setActiveTab] = useState<'experiment' | 'logs'>('experiment');
  const [bucket, setBucket] = useState<'control' | 'variant'>('control');

  const activeTitle = bucket === 'control' ? exp.controlTitle : exp.variantTitle;
  const approxPx = Math.round(activeTitle.length * 7.6);
  const truncated = approxPx > 580;

  const handleEvaluateTest = () => {
    setBucket('variant');
    toast.success(`Causal split-test winner confirmed (p=${exp.pValue}): +${exp.projectedMonthlyLiftVisits.toLocaleString()} monthly visits on full rollout.`);
  };

  return (
    <RoleActivityFrame
      exercise={currentExercise}
      onComplete={onComplete}
      toolbar={
        <button
          type="button"
          onClick={handleEvaluateTest}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
        >
          <Play className="h-3.5 w-3.5" />
          Evaluate Split-Test
        </button>
      }
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={activeTab === 'experiment'}
              onClick={() => setActiveTab('experiment')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                activeTab === 'experiment'
                  ? 'bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              CTR Split-Test
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'logs'}
              onClick={() => setActiveTab('logs')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                activeTab === 'logs'
                  ? 'bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Terminal className="h-3.5 w-3.5" />
              Agent Logs
            </button>
          </div>
          <div className="flex gap-1.5">
            {(['control', 'variant'] as const).map((b) => (
              <button
                key={b}
                type="button"
                aria-pressed={bucket === b}
                onClick={() => setBucket(b)}
                className={`rounded-md border px-2.5 py-1 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  bucket === b
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {b} (300 URLs)
              </button>
            ))}
          </div>
        </div>

        <div className="p-4">
          {activeTab === 'experiment' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Observed CTR</span>
                  <p className={`mt-1 font-mono text-xl font-bold ${bucket === 'variant' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {bucket === 'variant' ? exp.variantCtrPct : exp.controlCtrPct}%
                  </p>
                  <span className="text-xs text-slate-500">Avg Pos #{exp.avgPosition}</span>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Title Pixel Width</span>
                  <p className={`mt-1 font-mono text-xl font-bold ${truncated ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {approxPx}px
                  </p>
                  <span className="text-xs text-slate-500">{truncated ? 'Truncated (>580px)' : 'Clean (<580px)'}</span>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Monthly Traffic Lift</span>
                  <p className="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400">
                    +{exp.projectedMonthlyLiftVisits.toLocaleString()}
                  </p>
                  <span className="text-xs text-slate-500">p-value = {exp.pValue}</span>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-xs text-slate-500">https://example.com/compare/snowflake-vs-bigquery</div>
                <div className="mt-1 text-base font-semibold text-blue-700 dark:text-blue-400">
                  {truncated ? `${activeTitle.slice(0, 62)}...` : activeTitle}
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Compare compute credits, storage tiers, and live query cost benchmarks across Snowflake and BigQuery with interactive workload sliders.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2 font-mono text-sm text-slate-700 dark:text-slate-300">
              {(currentExercise?.logs || []).map((log, i) => (
                <div key={i} className="flex gap-2">
                  <span className="text-slate-500">[{log.timestamp}]</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">[{log.level.toUpperCase()}]</span>
                  <span>{log.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </RoleActivityFrame>
  );
};

export default SerpCtrExperimentActivity;
