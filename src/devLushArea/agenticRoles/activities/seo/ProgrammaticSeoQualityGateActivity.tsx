import React, { useState } from 'react';
import { Filter, Play, Terminal } from 'lucide-react';
import { toast } from 'sonner';
import { ActivityComponentProps } from '../FallbackRoleActivity';
import RoleActivityFrame from '../../views/components/RoleActivityFrame';

const DEFAULT_GATE = {
  templateName: '/integrations/{appA}-to-{appB}',
  candidatePages: 35000,
  uniqueDataDensityPct: 78,
  serpOverlapPct: 24,
  indexablePassCount: 13000,
  quarantinedCount: 22000,
  samples: [
    { url: '/integrations/slack-to-jira', uniqueRecords: 42, intentMatchPct: 96, verdict: 'index' },
    { url: '/integrations/stripe-to-quickbooks', uniqueRecords: 31, intentMatchPct: 94, verdict: 'index' },
    { url: '/integrations/legacy-erp-to-faxbot', uniqueRecords: 0, intentMatchPct: 18, verdict: 'noindex' },
  ],
};

export const ProgrammaticSeoQualityGateActivity: React.FC<ActivityComponentProps> = ({
  step,
  exercises,
  onComplete,
}) => {
  const currentExercise = exercises[step] || exercises[0];
  const gate = (currentExercise?.roleSpecificData as any)?.data?.programmaticSeoGate || DEFAULT_GATE;

  const [activeTab, setActiveTab] = useState<'gate' | 'logs'>('gate');
  const [minRecords, setMinRecords] = useState<number>(3);
  const [evaluated, setEvaluated] = useState(false);

  const handleRunGate = () => {
    setEvaluated(true);
    toast.success(`pSEO quality gate executed (threshold >= ${minRecords} unique records): thin pages quarantined as noindex.`);
  };

  return (
    <RoleActivityFrame
      exercise={currentExercise}
      onComplete={onComplete}
      toolbar={
        <button
          type="button"
          onClick={handleRunGate}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
        >
          <Play className="h-3.5 w-3.5" />
          Run pSEO Quality Gate
        </button>
      }
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={activeTab === 'gate'}
              onClick={() => setActiveTab('gate')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                activeTab === 'gate'
                  ? 'bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              Indexation Gate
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
          <span className="font-mono text-xs text-slate-500">{gate.templateName}</span>
        </div>

        <div className="p-4">
          {activeTab === 'gate' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Candidate URLs</span>
                  <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
                    {gate.candidatePages.toLocaleString()}
                  </p>
                  <span className="text-xs text-slate-500">Programmatic combinations</span>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Approved to Index</span>
                  <p className="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400">
                    {gate.indexablePassCount.toLocaleString()}
                  </p>
                  <span className="text-xs text-slate-500">Verified proprietary data</span>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Quarantined (noindex)</span>
                  <p className="mt-1 font-mono text-xl font-bold text-amber-600 dark:text-amber-400">
                    {gate.quarantinedCount.toLocaleString()}
                  </p>
                  <span className="text-xs text-slate-500">Zero-workflow thin pairs</span>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <label className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>Minimum Unique Workflow Records Required for Indexing</span>
                  <span className="font-mono text-emerald-700 dark:text-emerald-400">&gt;= {minRecords} records</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={minRecords}
                  onChange={(e) => setMinRecords(Number(e.target.value))}
                  className="mt-2 w-full accent-emerald-600"
                />
              </div>

              <div className="space-y-2">
                {gate.samples.map((s: any) => {
                  const passes = s.uniqueRecords >= minRecords && s.uniqueRecords > 0;
                  return (
                    <div
                      key={s.url}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900"
                    >
                      <span className="font-mono text-slate-900 dark:text-white">{s.url}</span>
                      <div className="flex items-center gap-3 font-mono text-xs">
                        <span className="text-slate-600 dark:text-slate-400">{s.uniqueRecords} live records</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold uppercase ${
                            passes
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {passes ? 'index,follow' : 'noindex,follow'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {evaluated && (
                <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
                  Gate active: Only programmatic URLs with verifiable unique data enter the XML sitemap, protecting domain-wide helpfulness signals while capturing high-intent long-tail demand.
                </div>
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

export default ProgrammaticSeoQualityGateActivity;
