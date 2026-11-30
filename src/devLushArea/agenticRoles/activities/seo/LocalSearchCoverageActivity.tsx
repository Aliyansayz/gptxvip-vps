import React, { useState } from 'react';
import { MapPin, Play, Terminal } from 'lucide-react';
import { toast } from 'sonner';
import { ActivityComponentProps } from '../FallbackRoleActivity';
import RoleActivityFrame from '../../views/components/RoleActivityFrame';

const DISTRICTS = [
  { name: 'North District', monthlyQueries: 18400, storeVisitSharePct: 6, hasLocationPage: false, priority: 'Critical Gap' },
  { name: 'Central Metro', monthlyQueries: 14200, storeVisitSharePct: 48, hasLocationPage: true, priority: 'Healthy' },
  { name: 'West Harbor', monthlyQueries: 9100, storeVisitSharePct: 31, hasLocationPage: true, priority: 'Healthy' },
  { name: 'South Corridor', monthlyQueries: 6800, storeVisitSharePct: 15, hasLocationPage: true, priority: 'Monitor' },
];

export const LocalSearchCoverageActivity: React.FC<ActivityComponentProps> = ({
  step,
  exercises,
  onComplete,
}) => {
  const currentExercise = exercises[step] || exercises[0];
  const [activeTab, setActiveTab] = useState<'coverage' | 'logs'>('coverage');
  const [branchBriefQueued, setBranchBriefQueued] = useState(false);

  const handleRunGeoAudit = () => {
    setBranchBriefQueued(true);
    toast.success('Local demand brief generated: North District flagged for verified pickup landing page.');
  };

  return (
    <RoleActivityFrame
      exercise={currentExercise}
      onComplete={onComplete}
      toolbar={
        <button
          type="button"
          onClick={handleRunGeoAudit}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
        >
          <Play className="h-3.5 w-3.5" />
          Run Local Coverage Audit
        </button>
      }
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={activeTab === 'coverage'}
              onClick={() => setActiveTab('coverage')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                activeTab === 'coverage'
                  ? 'bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              District Demand Matrix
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
          <span className="font-mono text-xs text-slate-500">4 Service Areas Audited</span>
        </div>

        <div className="p-4">
          {activeTab === 'coverage' ? (
            <div className="space-y-3">
              {DISTRICTS.map((d) => (
                <div
                  key={d.name}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{d.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Pickup Page: {d.hasLocationPage ? 'Verified Live' : 'Missing (0 indexed URLs)'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
                    <span className="text-slate-700 dark:text-slate-300">
                      {d.monthlyQueries.toLocaleString()} queries/mo
                    </span>
                    <span className={d.storeVisitSharePct < 10 ? 'font-bold text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}>
                      {d.storeVisitSharePct}% visit share
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        !d.hasLocationPage
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {d.priority}
                    </span>
                  </div>
                </div>
              ))}
              {branchBriefQueued && (
                <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
                  Opportunity brief queued: North District captures 2x local query demand with only 6% store visit share. Launch one verified district pickup page with LocalBusiness schema and branch-owner sign-off.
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

export default LocalSearchCoverageActivity;
