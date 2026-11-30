import React, { useState } from 'react';
import { Globe2, Play, ShieldCheck, Terminal } from 'lucide-react';
import { toast } from 'sonner';
import { ActivityComponentProps } from '../FallbackRoleActivity';
import RoleActivityFrame from '../../views/components/RoleActivityFrame';

const DEFAULT_I18N = {
  xDefaultUrl: 'https://example.com/en-us/pricing',
  locales: [
    { locale: 'en-US', url: 'https://example.com/en-us/pricing', canonicalUrl: 'https://example.com/en-us/pricing', hasReturnTag: true, ipRedirectBlocked: false, status: 'valid' },
    { locale: 'en-GB', url: 'https://example.com/en-gb/pricing', canonicalUrl: 'https://example.com/en-gb/pricing', hasReturnTag: false, ipRedirectBlocked: true, status: 'broken' },
    { locale: 'de-DE', url: 'https://example.com/de-de/pricing', canonicalUrl: 'https://example.com/en-us/pricing', hasReturnTag: true, ipRedirectBlocked: false, status: 'broken' },
  ],
};

export const InternationalHreflangActivity: React.FC<ActivityComponentProps> = ({
  step,
  exercises,
  onComplete,
}) => {
  const currentExercise = exercises[step] || exercises[0];
  const i18n = (currentExercise?.roleSpecificData as any)?.data?.internationalHreflangAudit || DEFAULT_I18N;

  const [activeTab, setActiveTab] = useState<'matrix' | 'logs'>('matrix');
  const [repaired, setRepaired] = useState(false);

  const handleToggleRepair = () => {
    setRepaired((prev) => !prev);
    toast.success(
      !repaired
        ? 'Applied self-canonicals, reciprocal hreflang + x-default, and non-blocking locale banner.'
        : 'Restored broken multi-region configuration.',
    );
  };

  return (
    <RoleActivityFrame
      exercise={currentExercise}
      onComplete={onComplete}
      toolbar={
        <button
          type="button"
          onClick={handleToggleRepair}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
        >
          {repaired ? <ShieldCheck className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {repaired ? 'Show Broken Cluster' : 'Repair Hreflang Matrix'}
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
              <Globe2 className="h-3.5 w-3.5" />
              Hreflang Reciprocity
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
          <span className="font-mono text-xs text-slate-500">x-default: {i18n.xDefaultUrl}</span>
        </div>

        <div className="p-4">
          {activeTab === 'matrix' ? (
            <div className="space-y-3">
              {i18n.locales.map((loc: any) => {
                const canonicalSelf = repaired ? true : loc.canonicalUrl === loc.url;
                const returnOk = repaired ? true : loc.hasReturnTag;
                const ipOk = repaired ? true : !loc.ipRedirectBlocked;
                const allGood = canonicalSelf && returnOk && ipOk;
                return (
                  <div
                    key={loc.locale}
                    className="rounded-lg border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {loc.locale} · <span className="font-normal text-slate-500">{loc.url}</span>
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold uppercase ${
                          allGood
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {allGood ? 'valid' : 'broken'}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-3 font-mono text-xs">
                      <span className={canonicalSelf ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                        Self-Canonical: {canonicalSelf ? 'PASS' : `CONFLICT (${loc.canonicalUrl})`}
                      </span>
                      <span className={returnOk ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                        Return Tag: {returnOk ? 'PASS' : 'MISSING'}
                      </span>
                      <span className={ipOk ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                        US Googlebot Access: {ipOk ? '200 OK' : 'BLOCKED (302 IP Redirect)'}
                      </span>
                    </div>
                  </div>
                );
              })}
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

export default InternationalHreflangActivity;
