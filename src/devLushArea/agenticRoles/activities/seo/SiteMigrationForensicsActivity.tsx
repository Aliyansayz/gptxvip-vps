import React, { useState } from 'react';
import { AlertTriangle, Play, ShieldCheck, Terminal } from 'lucide-react';
import { toast } from 'sonner';
import { ActivityComponentProps } from '../FallbackRoleActivity';
import RoleActivityFrame from '../../views/components/RoleActivityFrame';

const DEFAULT_FORENSICS = {
  eventType: 'domain_migration',
  preEventMonthlyVisits: 1050000,
  postEventMonthlyVisits: 567000,
  redirectCoveragePct: 68,
  redirectChainCount: 1420,
  templateCohorts: [
    { template: '/resources/guides/*', trafficDeltaPct: -74, primaryCause: 'Leaked staging X-Robots-Tag: noindex header' },
    { template: '/articles/* (Legacy)', trafficDeltaPct: -52, primaryCause: '3-hop 302 chains & bulk redirects to homepage' },
    { template: '/pricing & /product/*', trafficDeltaPct: -4, primaryCause: 'Clean 1:1 301 parity preserved' },
  ],
};

export const SiteMigrationForensicsActivity: React.FC<ActivityComponentProps> = ({
  step,
  exercises,
  onComplete,
}) => {
  const currentExercise = exercises[step] || exercises[0];
  const forensics = (currentExercise?.roleSpecificData as any)?.data?.migrationForensics || DEFAULT_FORENSICS;

  const [activeTab, setActiveTab] = useState<'cohorts' | 'logs'>('cohorts');
  const [hotfixDeployed, setHotfixDeployed] = useState(false);

  const handleDeployHotfix = () => {
    setHotfixDeployed((prev) => !prev);
    toast.success(
      !hotfixDeployed
        ? 'Emergency migration hotfix staged: stripped X-Robots-Tag noindex and restored 100% single-hop 1:1 301 parity.'
        : 'Reverted to post-migration incident telemetry.',
    );
  };

  return (
    <RoleActivityFrame
      exercise={currentExercise}
      onComplete={onComplete}
      toolbar={
        <button
          type="button"
          onClick={handleDeployHotfix}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
        >
          {hotfixDeployed ? <ShieldCheck className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {hotfixDeployed ? 'View Incident State' : 'Stage 1:1 301 Hotfix'}
        </button>
      }
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={activeTab === 'cohorts'}
              onClick={() => setActiveTab('cohorts')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                activeTab === 'cohorts'
                  ? 'bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Template Cohort Forensics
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
          <span className="font-mono text-xs text-slate-500">
            Pre-Event: {(forensics.preEventMonthlyVisits / 1000000).toFixed(2)}M visits/mo
          </span>
        </div>

        <div className="p-4">
          {activeTab === 'cohorts' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Monthly Run-Rate</span>
                  <p className={`mt-1 font-mono text-xl font-bold ${hotfixDeployed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {hotfixDeployed ? '1.02M' : `${Math.round(forensics.postEventMonthlyVisits / 1000)}k`}
                  </p>
                  <span className="text-xs text-slate-500">{hotfixDeployed ? '97% projected recovery' : '-46% post-launch drop'}</span>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">1:1 301 Coverage</span>
                  <p className={`mt-1 font-mono text-xl font-bold ${hotfixDeployed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    {hotfixDeployed ? '100%' : `${forensics.redirectCoveragePct}%`}
                  </p>
                  <span className="text-xs text-slate-500">Single-hop exact match</span>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Broken Chains / Leaks</span>
                  <p className={`mt-1 font-mono text-xl font-bold ${hotfixDeployed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {hotfixDeployed ? '0' : forensics.redirectChainCount.toLocaleString()}
                  </p>
                  <span className="text-xs text-slate-500">302 hops &amp; noindex leaks</span>
                </div>
              </div>

              <div className="space-y-2">
                {forensics.templateCohorts.map((cohort: any) => (
                  <div
                    key={cohort.template}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white">{cohort.template}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {hotfixDeployed ? 'Verified 200 OK indexable & single-hop 301 parity' : cohort.primaryCause}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                        hotfixDeployed || cohort.trafficDeltaPct > -10
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {hotfixDeployed ? 'RECOVERING' : `${cohort.trafficDeltaPct}%`}
                    </span>
                  </div>
                ))}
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

export default SiteMigrationForensicsActivity;
