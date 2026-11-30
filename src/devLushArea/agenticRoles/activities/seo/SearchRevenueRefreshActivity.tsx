import React, { useState } from 'react';
import { Play, RefreshCw, Terminal } from 'lucide-react';
import { toast } from 'sonner';
import { ActivityComponentProps } from '../FallbackRoleActivity';
import RoleActivityFrame from '../../views/components/RoleActivityFrame';

const GUIDES = [
  { url: '/guides/best-ergonomic-chairs', monthlyVisits: 48200, assistedOrdersDeltaPct: -30, skuStatus: 'Out of Stock', revenueRiskUsd: 28400 },
  { url: '/guides/standing-desk-setup', monthlyVisits: 31500, assistedOrdersDeltaPct: +4, skuStatus: 'In Stock', revenueRiskUsd: 0 },
  { url: '/guides/monitor-arm-weights', monthlyVisits: 19800, assistedOrdersDeltaPct: -8, skuStatus: 'Low Stock (6 units)', revenueRiskUsd: 4200 },
];

export const SearchRevenueRefreshActivity: React.FC<ActivityComponentProps> = ({
  step,
  exercises,
  onComplete,
}) => {
  const currentExercise = exercises[step] || exercises[0];
  const [activeTab, setActiveTab] = useState<'revenue' | 'logs'>('revenue');
  const [refreshQueued, setRefreshQueued] = useState(false);

  const handleQueueRefresh = () => {
    setRefreshQueued(true);
    toast.success('Stock-aware content refresh queued for /guides/best-ergonomic-chairs.');
  };

  return (
    <RoleActivityFrame
      exercise={currentExercise}
      onComplete={onComplete}
      toolbar={
        <button
          type="button"
          onClick={handleQueueRefresh}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
        >
          <Play className="h-3.5 w-3.5" />
          Audit Revenue Leakage
        </button>
      }
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={activeTab === 'revenue'}
              onClick={() => setActiveTab('revenue')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                activeTab === 'revenue'
                  ? 'bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Revenue Decay Queue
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
          <span className="font-mono text-xs text-slate-500">Joined: GSC + Orders + Inventory</span>
        </div>

        <div className="p-4">
          {activeTab === 'revenue' ? (
            <div className="space-y-3">
              {GUIDES.map((g) => (
                <div
                  key={g.url}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-white">{g.url}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {g.monthlyVisits.toLocaleString()} organic visits/mo · Primary SKU: {g.skuStatus}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
                    <span className={g.assistedOrdersDeltaPct < -15 ? 'font-bold text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}>
                      {g.assistedOrdersDeltaPct > 0 ? `+${g.assistedOrdersDeltaPct}%` : `${g.assistedOrdersDeltaPct}%`} assisted orders
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      ${g.revenueRiskUsd.toLocaleString()}/mo at risk
                    </span>
                  </div>
                </div>
              ))}
              {refreshQueued && (
                <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
                  Prioritized refresh queued: Swap out-of-stock SKU recommendations on `/guides/best-ergonomic-chairs` to verified in-stock alternatives and track assisted-order recovery over 14 days.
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

export default SearchRevenueRefreshActivity;
