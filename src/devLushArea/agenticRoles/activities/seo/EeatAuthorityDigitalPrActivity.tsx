import React, { useState } from 'react';
import { Award, Play, Terminal } from 'lucide-react';
import { toast } from 'sonner';
import { ActivityComponentProps } from '../FallbackRoleActivity';
import RoleActivityFrame from '../../views/components/RoleActivityFrame';

const DEFAULT_AUDIT = {
  domainRating: 58,
  referringDomains: 1420,
  brandedAnchorPct: 22,
  exactMatchAnchorPct: 48,
  toxicScorePct: 34,
  eeatChecks: [
    { signal: 'Verified Credentialed Authors (Person @id)', status: 'fail', detail: "74% of YMYL pages authored by generic 'Admin' bio" },
    { signal: 'Anchor Text Naturalness', status: 'fail', detail: '48% exact-match commercial anchors (target <10%)' },
    { signal: 'Unlinked High-DR Brand Mentions', status: 'warn', detail: '64 editorial mentions on DR 75+ outlets missing clickable links' },
    { signal: 'Editorial Policy & Primary Citations', status: 'pass', detail: 'Fact-check methodology linked in footer' },
  ],
};

export const EeatAuthorityDigitalPrActivity: React.FC<ActivityComponentProps> = ({
  step,
  exercises,
  onComplete,
}) => {
  const currentExercise = exercises[step] || exercises[0];
  const audit = (currentExercise?.roleSpecificData as any)?.data?.authorityLinkAudit || DEFAULT_AUDIT;

  const [activeTab, setActiveTab] = useState<'eeat' | 'logs'>('eeat');
  const [audited, setAudited] = useState(false);

  const handleRunAudit = () => {
    setAudited(true);
    toast.success('Off-page & E-E-A-T audit complete: flagged 48% exact-match anchor risk and 64 unlinked DR 75+ PR mentions.');
  };

  return (
    <RoleActivityFrame
      exercise={currentExercise}
      onComplete={onComplete}
      toolbar={
        <button
          type="button"
          onClick={handleRunAudit}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
        >
          <Play className="h-3.5 w-3.5" />
          Audit E-E-A-T &amp; Links
        </button>
      }
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={activeTab === 'eeat'}
              onClick={() => setActiveTab('eeat')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                activeTab === 'eeat'
                  ? 'bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              Authority &amp; E-E-A-T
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
          <span className="font-mono text-xs text-slate-500">DR {audit.domainRating} · {audit.referringDomains.toLocaleString()} Ref Domains</span>
        </div>

        <div className="p-4">
          {activeTab === 'eeat' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Branded Anchors</span>
                  <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">{audit.brandedAnchorPct}%</p>
                  <span className="text-xs text-slate-500">Healthy target: 50%+</span>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Exact-Match Anchors</span>
                  <p className="mt-1 font-mono text-xl font-bold text-rose-600 dark:text-rose-400">{audit.exactMatchAnchorPct}%</p>
                  <span className="text-xs text-slate-500">Spam ceiling: &lt; 10%</span>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Toxic Footprint</span>
                  <p className="mt-1 font-mono text-xl font-bold text-amber-600 dark:text-amber-400">{audit.toxicScorePct}%</p>
                  <span className="text-xs text-slate-500">Paid guest-post networks</span>
                </div>
              </div>

              <div className="space-y-2">
                {audit.eeatChecks.map((check: any) => (
                  <div
                    key={check.signal}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{check.signal}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{check.detail}</div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold uppercase ${
                        check.status === 'pass'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : check.status === 'warn'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {check.status}
                    </span>
                  </div>
                ))}
              </div>

              {audited && (
                <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
                  Action Plan: Halt paid exact-match link placements, upgrade YMYL bylines to verified credentialed Person @ids, reclaim 64 unlinked DR 75+ press mentions, and publish an original quarterly benchmark dataset.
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

export default EeatAuthorityDigitalPrActivity;
