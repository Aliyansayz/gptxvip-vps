import React, { useState } from 'react';
import { Activity, Play, ShieldCheck, Terminal } from 'lucide-react';
import { toast } from 'sonner';
import { ActivityComponentProps } from '../FallbackRoleActivity';
import RoleActivityFrame from '../../views/components/RoleActivityFrame';

const DEFAULT_AUDIT = {
  dailyBotHits: 1840000,
  wastedCrawlPct: 64,
  indexableRatioPct: 36,
  statusBreakdown: [
    { code: '200 (Indexable)', label: 'Canonical Money & Editorial URLs', sharePct: 36, status: 'healthy' },
    { code: '200 (Soft-404)', label: 'Zero-Result Internal Search Pages', sharePct: 18, status: 'critical' },
    { code: '301/302 Chains', label: 'Multi-Hop Legacy Redirects', sharePct: 14, status: 'warn' },
    { code: 'Trap Queries', label: 'Infinite Calendar & Facet Permutations', sharePct: 32, status: 'critical' },
  ],
  templateTraps: [
    { pattern: '/events/calendar?year=*', botHitsPerDay: 758000, indexedUrls: 142000, recommendedAction: 'Disallow in robots.txt + prune internal calendar links' },
    { pattern: '/search?q=*', botHitsPerDay: 338000, indexedUrls: 89000, recommendedAction: 'Serve HTTP 404/noindex on zero-result pages' },
    { pattern: '/product-legacy/*', botHitsPerDay: 257000, indexedUrls: 12400, recommendedAction: 'Flatten 3-hop redirect chains to direct 301' },
  ],
};

export const CrawlBudgetLogAnalysisActivity: React.FC<ActivityComponentProps> = ({
  step,
  exercises,
  onComplete,
}) => {
  const currentExercise = exercises[step] || exercises[0];
  const audit = (currentExercise?.roleSpecificData as any)?.data?.crawlBudgetAudit || DEFAULT_AUDIT;

  const [activeTab, setActiveTab] = useState<'logs-summary' | 'traps' | 'terminal'>('logs-summary');
  const [rulesApplied, setRulesApplied] = useState(false);

  const effectiveIndexablePct = rulesApplied ? 89 : audit.indexableRatioPct;
  const effectiveWastePct = rulesApplied ? 11 : audit.wastedCrawlPct;

  const handleSimulateFix = () => {
    setRulesApplied((prev) => !prev);
    toast.success(
      !rulesApplied
        ? 'Applied robots.txt disallow + HTTP 404/noindex rules: indexable Googlebot efficiency rose to 89%.'
        : 'Reverted to baseline unoptimized server logs.',
    );
  };

  return (
    <RoleActivityFrame
      exercise={currentExercise}
      onComplete={onComplete}
      toolbar={
        <button
          type="button"
          onClick={handleSimulateFix}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
        >
          {rulesApplied ? <ShieldCheck className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {rulesApplied ? 'Reset Baseline Logs' : 'Simulate Crawl Fix'}
        </button>
      }
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={activeTab === 'logs-summary'}
              onClick={() => setActiveTab('logs-summary')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                activeTab === 'logs-summary'
                  ? 'bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              Bot Allocation
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'traps'}
              onClick={() => setActiveTab('traps')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                activeTab === 'traps'
                  ? 'bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Crawl Traps
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'terminal'}
              onClick={() => setActiveTab('terminal')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                activeTab === 'terminal'
                  ? 'bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Terminal className="h-3.5 w-3.5" />
              Agent Logs
            </button>
          </div>
          <span className="font-mono text-xs text-slate-500">
            {(audit.dailyBotHits / 1000000).toFixed(2)}M Googlebot hits/day
          </span>
        </div>

        <div className="p-4">
          {activeTab === 'logs-summary' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Indexable 200 OK Share</span>
                  <p className={`mt-1 font-mono text-xl font-bold ${effectiveIndexablePct >= 85 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {effectiveIndexablePct}%
                  </p>
                  <span className="text-xs text-slate-500">Target: &gt;= 85%</span>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Wasted Crawl Budget</span>
                  <p className={`mt-1 font-mono text-xl font-bold ${effectiveWastePct <= 15 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {effectiveWastePct}%
                  </p>
                  <span className="text-xs text-slate-500">Traps, soft-404s, chains</span>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Reclaimed Capacity</span>
                  <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
                    {rulesApplied ? '+975k/day' : '0/day'}
                  </p>
                  <span className="text-xs text-slate-500">Redirected to money URLs</span>
                </div>
              </div>

              <div className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                {audit.statusBreakdown.map((item: any) => {
                  const pct = rulesApplied
                    ? item.status === 'healthy'
                      ? 89
                      : Math.max(2, Math.round(item.sharePct * 0.16))
                    : item.sharePct;
                  return (
                    <div key={item.code} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {item.code} · <span className="font-normal text-slate-500">{item.label}</span>
                        </span>
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{pct}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            item.status === 'healthy'
                              ? 'bg-emerald-500'
                              : item.status === 'warn'
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'traps' && (
            <div className="space-y-3">
              {audit.templateTraps.map((trap: any) => (
                <div key={trap.pattern} className="rounded-lg border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-rose-700 dark:text-rose-400">{trap.pattern}</span>
                    <span className="font-mono text-xs text-slate-500">
                      {trap.botHitsPerDay.toLocaleString()} hits/day · {trap.indexedUrls.toLocaleString()} indexed
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                    Remediation: {trap.recommendedAction}
                  </p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'terminal' && (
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

export default CrawlBudgetLogAnalysisActivity;
