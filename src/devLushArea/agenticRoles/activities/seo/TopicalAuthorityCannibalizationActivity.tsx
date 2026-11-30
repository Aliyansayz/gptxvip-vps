import React, { useState } from 'react';
import { GitMerge, Play, Terminal } from 'lucide-react';
import { toast } from 'sonner';
import { ActivityComponentProps } from '../FallbackRoleActivity';
import RoleActivityFrame from '../../views/components/RoleActivityFrame';

const DEFAULT_CLUSTER = {
  pillarTopic: 'Enterprise Security Compliance',
  clusterCoveragePct: 68,
  recommendedPrimaryUrl: '/guides/soc2-compliance-checklist',
  cannibalizingUrls: [
    { url: '/blog/soc2-checklist-2024', avgPosition: 6.4, impressions: 42000, ctrPct: 2.1, backlinks: 84 },
    { url: '/blog/soc2-checklist-2025', avgPosition: 9.2, impressions: 29500, ctrPct: 1.3, backlinks: 12 },
    { url: '/guides/soc2-steps', avgPosition: 14.8, impressions: 11800, ctrPct: 0.6, backlinks: 5 },
  ],
};

export const TopicalAuthorityCannibalizationActivity: React.FC<ActivityComponentProps> = ({
  step,
  exercises,
  onComplete,
}) => {
  const currentExercise = exercises[step] || exercises[0];
  const cluster = (currentExercise?.roleSpecificData as any)?.data?.topicalClusterAudit || DEFAULT_CLUSTER;

  const [activeTab, setActiveTab] = useState<'matrix' | 'logs'>('matrix');
  const [consolidated, setConsolidated] = useState(false);

  const totalBacklinks = cluster.cannibalizingUrls.reduce((acc: number, u: any) => acc + u.backlinks, 0);

  const handleConsolidate = () => {
    setConsolidated((prev) => !prev);
    toast.success(
      !consolidated
        ? `301 consolidation staged: ${totalBacklinks} backlinks unified onto ${cluster.recommendedPrimaryUrl}.`
        : 'Reset to fragmented 3-URL cannibalization state.',
    );
  };

  return (
    <RoleActivityFrame
      exercise={currentExercise}
      onComplete={onComplete}
      toolbar={
        <button
          type="button"
          onClick={handleConsolidate}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
        >
          {consolidated ? <GitMerge className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {consolidated ? 'Show Fragmented State' : 'Simulate 301 Merge'}
        </button>
      }
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={activeTab === 'matrix'}
              onClick={() => setActiveTab('matrix')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                activeTab === 'matrix'
                  ? 'bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <GitMerge className="h-3.5 w-3.5" />
              Cannibalization Matrix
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
          <span className="font-mono text-xs text-slate-500">Pillar: {cluster.pillarTopic}</span>
        </div>

        <div className="p-4">
          {activeTab === 'matrix' ? (
            <div className="space-y-3">
              {consolidated ? (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-50/70 p-4 dark:bg-emerald-950/30">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-emerald-800 dark:text-emerald-300">
                      {cluster.recommendedPrimaryUrl} (Unified Evergreen Canonical)
                    </span>
                    <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                      Projected Pos #2.1 · CTR 6.4%
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-emerald-900 dark:text-emerald-200">
                    Consolidated all {totalBacklinks} external backlinks via single-hop HTTP 301 redirects from 3 competing year-stamped URLs and updated internal hub-and-spoke anchors.
                  </p>
                </div>
              ) : (
                cluster.cannibalizingUrls.map((row: any) => (
                  <div
                    key={row.url}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white">{row.url}</div>
                      <div className="text-xs text-slate-500">
                        {row.impressions.toLocaleString()} impressions · {row.backlinks} referring backlinks
                      </div>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-xs">
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                        Pos #{row.avgPosition}
                      </span>
                      <span className="text-rose-600 dark:text-rose-400">CTR {row.ctrPct}%</span>
                    </div>
                  </div>
                ))
              )}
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

export default TopicalAuthorityCannibalizationActivity;
