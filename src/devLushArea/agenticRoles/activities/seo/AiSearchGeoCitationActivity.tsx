import React, { useState } from 'react';
import { Play, Sparkles, Terminal } from 'lucide-react';
import { toast } from 'sonner';
import { ActivityComponentProps } from '../FallbackRoleActivity';
import RoleActivityFrame from '../../views/components/RoleActivityFrame';

const DEFAULT_GEO = {
  targetQuery: 'PostgreSQL vs MongoDB write throughput',
  aiOverviewTriggered: true,
  citationSharePct: 11,
  passageRetrievalScore: 0.54,
  variants: [
    {
      id: 'baseline',
      label: 'Variant A · Narrative Wall of Text',
      retrievalScore: 0.54,
      citationProbabilityPct: 11,
      excerpt: 'Choosing a database has always been a nuanced journey for engineering leaders. Many factors influence write speeds over time depending on your team...',
    },
    {
      id: 'citation-ready',
      label: 'Variant B · Answer-First + Benchmark Table',
      retrievalScore: 0.89,
      citationProbabilityPct: 74,
      excerpt: 'In 2026 YCSB-A benchmarks (64-core NVMe), MongoDB 8.0 sustains 142k ops/sec for unstructured document inserts, while PostgreSQL 17 achieves 118k ops/sec with full ACID joins and 28% lower p99 latency under mixed read/write load.',
    },
  ],
};

export const AiSearchGeoCitationActivity: React.FC<ActivityComponentProps> = ({
  step,
  exercises,
  onComplete,
}) => {
  const currentExercise = exercises[step] || exercises[0];
  const geo = (currentExercise?.roleSpecificData as any)?.data?.aiSearchGeoAudit || DEFAULT_GEO;
  const variants = geo.variants || DEFAULT_GEO.variants;

  const [selectedId, setSelectedId] = useState<string>(variants[0]?.id || 'baseline');
  const [activeTab, setActiveTab] = useState<'geo' | 'logs'>('geo');

  const activeVariant = variants.find((v: any) => v.id === selectedId) || variants[0];

  const handleScorePassage = () => {
    toast.success(
      activeVariant.citationProbabilityPct >= 50
        ? `GEO score passed: ${activeVariant.citationProbabilityPct}% AI Overview citation probability (cosine ${activeVariant.retrievalScore}).`
        : `GEO gap detected: ${activeVariant.citationProbabilityPct}% citation probability. Switch to Answer-First + Benchmark structure.`,
    );
  };

  return (
    <RoleActivityFrame
      exercise={currentExercise}
      onComplete={onComplete}
      toolbar={
        <button
          type="button"
          onClick={handleScorePassage}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
        >
          <Play className="h-3.5 w-3.5" />
          Score AI Citation
        </button>
      }
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={activeTab === 'geo'}
              onClick={() => setActiveTab('geo')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                activeTab === 'geo'
                  ? 'bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              RAG Passage Simulator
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
          <div className="flex flex-wrap gap-1.5">
            {variants.map((v: any) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={selectedId === v.id}
                onClick={() => setSelectedId(v.id)}
                className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedId === v.id
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4">
          {activeTab === 'geo' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">Passage Retrieval Cosine</span>
                  <p className={`mt-1 font-mono text-xl font-bold ${activeVariant.retrievalScore >= 0.8 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {activeVariant.retrievalScore.toFixed(2)}
                  </p>
                  <span className="text-xs text-slate-500">Threshold for top-3 RAG chunk: 0.80+</span>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="font-mono text-xs uppercase text-slate-500">AI Overview Citation Prob.</span>
                  <p className={`mt-1 font-mono text-xl font-bold ${activeVariant.citationProbabilityPct >= 50 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {activeVariant.citationProbabilityPct}%
                  </p>
                  <span className="text-xs text-slate-500">Query: &ldquo;{geo.targetQuery}&rdquo;</span>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-1.5 font-mono text-xs uppercase text-slate-500">Extracted Candidate Passage</div>
                <p className="text-sm leading-6 text-slate-800 dark:text-slate-200">{activeVariant.excerpt}</p>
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

export default AiSearchGeoCitationActivity;
