/**
 * Pure TypeScript builders for interactive Educational & Technical Hybrid Widgets:
 *   1. Mathematical & Quantitative Equation Cards (KaTeX `data-latex` + variable table + derivation)
 *   2. Interactive Lab / Benchmark Protocols (inline schematic SVG + components + interactive tabs/checklist)
 *   3. Visual SVG Multiple-Choice Quiz Widgets (interactive diagram options + instant feedback)
 *
 * Shared cleanly between Admin CMS UI, built-in catalog, and the CMS MCP Server.
 * Every builder emits sanitized markup using `sanitizeHybridWidgetHtml`.
 */

import {
  normalizeHybridWidgetId,
  sanitizeHybridWidgetHtml,
  type HybridWidgetCategory,
} from './cmsPluginContracts';

export interface EquationVariableRow {
  symbol: string;
  meaning: string;
  unit: string;
}

export interface EquationWidgetSpec {
  widgetId: string;
  name: string;
  domain?: string;
  title: string;
  latex: string;
  intuition?: string;
  variables?: EquationVariableRow[];
  derivationSteps?: string[];
  accentColor?: string;
  tags?: string[];
}

export interface ExperimentWidgetSpec {
  widgetId: string;
  name: string;
  level?: string;
  title: string;
  objective: string;
  governingLatex?: string;
  apparatus?: string[];
  schematicSvg?: string;
  procedureSteps?: string[];
  errorAnalysisNote?: string;
  accentColor?: string;
  tags?: string[];
}

export type UniversityExperimentWidgetSpec = ExperimentWidgetSpec;

export interface VisualSvgMcqOptionSpec {
  id?: string;
  label: string;
  svgMarkup: string;
  explanation?: string;
}

export interface VisualSvgMcqWidgetSpec {
  widgetId: string;
  name: string;
  topicBadge?: string;
  questionPrompt: string;
  questionLatex?: string;
  options: VisualSvgMcqOptionSpec[];
  correctIndex: number;
  tags?: string[];
}

function escapeHtmlText(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlAttr(raw: string): string {
  return escapeHtmlText(raw).replace(/"/g, '&quot;');
}

function sanitizeSvgSnippet(rawSvg: string): string {
  const trimmed = String(rawSvg || '').trim();
  if (!trimmed) {
    return `<svg viewBox="0 0 220 90" class="w-full h-auto block" aria-hidden="true"><rect x="10" y="10" width="200" height="70" rx="10" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5"/><path d="M26 55 Q80 20 120 45 T194 35" stroke="#d8ff38" stroke-width="2.5" fill="none"/></svg>`;
  }
  return sanitizeHybridWidgetHtml(trimmed);
}

export function buildEquationWidgetMarkup(spec: EquationWidgetSpec): {
  widgetId: string;
  name: string;
  description: string;
  category: HybridWidgetCategory;
  htmlMarkup: string;
  defaultValues: Record<string, string>;
  usageContext: string;
  tags: string[];
} {
  const widgetId = normalizeHybridWidgetId(spec.widgetId);
  const accent = /^#[0-9a-fA-F]{3,8}$/.test(spec.accentColor || '')
    ? spec.accentColor!
    : '#d8ff38';
  const domain = spec.domain?.trim() || 'Quantitative Systems & Applied Math';
  const variables = Array.isArray(spec.variables) ? spec.variables : [];
  const derivationSteps = Array.isArray(spec.derivationSteps)
    ? spec.derivationSteps
    : [];

  const varsHtml =
    variables.length > 0
      ? `<div class="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/70"><table class="w-full text-left text-xs border-collapse"><thead><tr class="border-b border-zinc-800 text-zinc-400 font-mono text-[10px] uppercase"><th class="py-2 px-3">Symbol</th><th class="py-2 px-3">Definition</th><th class="py-2 px-3">Unit / Scale</th></tr></thead><tbody>${variables
          .map(
            (v) =>
              `<tr class="border-b border-zinc-800/60"><td class="py-2 px-3 font-mono font-bold text-[#d8ff38]">${escapeHtmlText(
                v.symbol
              )}</td><td class="py-2 px-3 text-zinc-200">${escapeHtmlText(
                v.meaning
              )}</td><td class="py-2 px-3 font-mono text-emerald-300">${escapeHtmlText(
                v.unit
              )}</td></tr>`
          )
          .join('')}</tbody></table></div>`
      : '';

  const derivationHtml =
    derivationSteps.length > 0
      ? `<details class="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-xs text-zinc-200"><summary class="cursor-pointer font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8ff38]">Derivation &amp; Proof Steps (${derivationSteps.length})</summary><ol class="mt-2.5 space-y-1.5 list-decimal pl-4 text-zinc-300 leading-relaxed">${derivationSteps
          .map((step) => `<li>${escapeHtmlText(step)}</li>`)
          .join('')}</ol></details>`
      : '';

  const intuitionHtml = spec.intuition?.trim()
    ? `<div class="rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-xs sm:text-sm text-sky-100 leading-relaxed"><strong class="font-mono text-[10px] uppercase tracking-wider text-sky-300 block mb-1">System Intuition</strong>${escapeHtmlText(
        spec.intuition.trim()
      )}</div>`
    : '';

  const rawHtml = `<aside aria-label="${escapeHtmlAttr(
    spec.title
  )}" class="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6 space-y-4 text-zinc-100 shadow-lg" style="border-top: 3px solid ${accent};"><header class="flex flex-wrap items-center justify-between gap-2"><span class="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#d8ff38]/15 border border-[#d8ff38]/30 font-mono text-[10px] font-bold uppercase tracking-wider text-[#d8ff38]">${escapeHtmlText(
    domain
  )}</span><span class="font-mono text-[10px] uppercase text-zinc-400">Equation Card</span></header><h3 class="text-lg sm:text-xl font-extrabold text-white m-0">${escapeHtmlText(
    spec.title
  )}</h3><div class="rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-4 text-center overflow-x-auto"><div data-latex="${escapeHtmlAttr(
    spec.latex
  )}" data-display-mode="true" class="font-mono text-base sm:text-lg font-bold text-white">${escapeHtmlText(
    spec.latex
  )}</div></div>${intuitionHtml}${varsHtml}${derivationHtml}</aside>`;

  return {
    widgetId,
    name: spec.name.trim() || spec.title.trim(),
    description:
      spec.intuition?.trim() ||
      `Interactive mathematical equation widget for ${spec.title.trim()} with KaTeX rendering and variable table.`,
    category: 'equation',
    htmlMarkup: sanitizeHybridWidgetHtml(rawHtml),
    defaultValues: {
      latex: spec.latex,
      title: spec.title,
    },
    usageContext: 'Technical essays, quantitative models, AI architecture notes',
    tags: Array.from(
      new Set(
        ['equation', 'latex', 'math', 'quant', ...(spec.tags ?? [])].filter(Boolean)
      )
    ),
  };
}

export function buildExperimentWidgetMarkup(spec: ExperimentWidgetSpec): {
  widgetId: string;
  name: string;
  description: string;
  category: HybridWidgetCategory;
  htmlMarkup: string;
  defaultValues: Record<string, string>;
  usageContext: string;
  tags: string[];
} {
  const widgetId = normalizeHybridWidgetId(spec.widgetId);
  const groupId = `exp-${widgetId}`;
  const level = spec.level?.trim() || 'Engineering Lab · Protocol';
  const apparatus = Array.isArray(spec.apparatus) ? spec.apparatus : [];
  const steps = Array.isArray(spec.procedureSteps) ? spec.procedureSteps : [];
  const svgBlock = sanitizeSvgSnippet(
    spec.schematicSvg ||
      `<svg viewBox="0 0 360 120" class="w-full h-auto block" role="img" aria-label="Architecture setup schematic"><rect x="12" y="12" width="336" height="96" rx="12" fill="#09090b" stroke="#27272a" stroke-width="1.5"/><circle cx="72" cy="60" r="18" fill="#18181b" stroke="#38bdf8" stroke-width="2"/><line x1="92" y1="60" x2="268" y2="60" stroke="#d8ff38" stroke-width="2.5" stroke-dasharray="5 3"/><rect x="268" y="34" width="44" height="52" rx="6" fill="#18181b" stroke="#f59e0b" stroke-width="2"/><text x="72" y="64" text-anchor="middle" fill="#38bdf8" font-size="10" font-family="monospace">INPUT</text><text x="290" y="64" text-anchor="middle" fill="#fbbf24" font-size="10" font-family="monospace">EVAL</text></svg>`
  );

  const apparatusHtml =
    apparatus.length > 0
      ? `<div class="flex flex-wrap gap-1.5">${apparatus
          .map(
            (item) =>
              `<span class="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 font-mono text-[11px] text-zinc-200">${escapeHtmlText(
                item
              )}</span>`
          )
          .join('')}</div>`
      : '';

  const equationBanner = spec.governingLatex?.trim()
    ? `<div class="rounded-xl border border-zinc-800 bg-zinc-900/90 px-4 py-3 flex flex-wrap items-center justify-between gap-2"><span class="font-mono text-[10px] uppercase tracking-wider text-[#d8ff38] font-bold">Core Metric</span><span data-latex="${escapeHtmlAttr(
        spec.governingLatex.trim()
      )}" class="font-mono text-sm font-bold text-white">${escapeHtmlText(
        spec.governingLatex.trim()
      )}</span></div>`
    : '';

  const checklistHtml = steps
    .map(
      (step, idx) =>
        `<li><button type="button" aria-pressed="false" data-hybrid-toggle="true" class="w-full flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/90 px-3.5 py-2.5 text-left cursor-pointer hover:border-[#d8ff38]/60 transition-colors"><span class="flex items-start gap-2.5 min-w-0"><span class="font-mono text-[11px] font-bold text-[#d8ff38] shrink-0 mt-0.5">0${
          idx + 1
        }</span><span class="text-xs sm:text-sm text-zinc-200 leading-snug">${escapeHtmlText(
          step
        )}</span></span><span aria-hidden="true" class="h-4 w-4 shrink-0 rounded-full border border-zinc-600 bg-zinc-950 text-transparent flex items-center justify-center font-mono text-[10px]">✓</span></button></li>`
    )
    .join('');

  const errorNote =
    spec.errorAnalysisNote?.trim() ||
    'Track p95 latency, variance across runs, and edge failure modes before shipping to production.';

  const rawHtml = `<section aria-label="${escapeHtmlAttr(
    spec.title
  )}" data-exp-group="${escapeHtmlAttr(
    groupId
  )}" class="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6 space-y-4 text-zinc-100 shadow-lg"><header class="flex flex-wrap items-center justify-between gap-2"><span class="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">${escapeHtmlText(
    level
  )}</span><span class="font-mono text-[11px] text-zinc-400"><strong data-hybrid-count="true" class="text-[#d8ff38]">0</strong>/${
    steps.length
  } verified</span></header><div class="space-y-1"><h3 class="text-lg sm:text-xl font-extrabold text-white m-0">${escapeHtmlText(
    spec.title
  )}</h3><p class="text-xs sm:text-sm text-zinc-300 m-0 leading-relaxed">${escapeHtmlText(
    spec.objective
  )}</p></div><div class="rounded-xl border border-zinc-800 bg-[#09090b] p-3">${svgBlock}</div>${equationBanner}<div class="flex flex-wrap gap-1.5 border-b border-zinc-800 pb-2"><button type="button" data-exp-tab="setup" aria-pressed="true" class="px-3 py-1 rounded-lg bg-sky-600 text-white font-mono text-[11px] font-bold cursor-pointer">Stack &amp; Setup</button><button type="button" data-exp-tab="protocol" aria-pressed="false" class="px-3 py-1 rounded-lg bg-zinc-900 text-zinc-300 border border-zinc-700 font-mono text-[11px] font-bold cursor-pointer">Checklist (${
    steps.length
  })</button><button type="button" data-exp-tab="error" aria-pressed="false" class="px-3 py-1 rounded-lg bg-zinc-900 text-zinc-300 border border-zinc-700 font-mono text-[11px] font-bold cursor-pointer">Failure Modes</button></div><div data-exp-panel="setup" class="space-y-2.5"><div class="font-mono text-[10px] uppercase tracking-wider text-zinc-400 font-bold">Required Components</div>${apparatusHtml}</div><div data-exp-panel="protocol" style="display: none;" class="space-y-2"><ul class="space-y-2 list-none p-0 m-0">${checklistHtml}</ul></div><div data-exp-panel="error" style="display: none;" class="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs sm:text-sm text-amber-100 leading-relaxed"><strong class="font-mono text-[10px] uppercase tracking-wider text-amber-300 block mb-1">Diagnostics &amp; Guardrails</strong>${escapeHtmlText(
    errorNote
  )}</div></section>`;

  return {
    widgetId,
    name: spec.name.trim() || spec.title.trim(),
    description: spec.objective.trim(),
    category: 'experiment',
    htmlMarkup: sanitizeHybridWidgetHtml(rawHtml),
    defaultValues: {
      title: spec.title,
      objective: spec.objective,
    },
    usageContext: 'System architecture runbooks, benchmark protocols, interactive labs',
    tags: Array.from(
      new Set(
        ['experiment', 'lab', 'protocol', 'svg', ...(spec.tags ?? [])].filter(
          Boolean
        )
      )
    ),
  };
}

export const buildUniversityExperimentWidgetMarkup = buildExperimentWidgetMarkup;

export function buildVisualSvgMcqWidgetMarkup(spec: VisualSvgMcqWidgetSpec): {
  widgetId: string;
  name: string;
  description: string;
  category: HybridWidgetCategory;
  htmlMarkup: string;
  defaultValues: Record<string, string>;
  usageContext: string;
  tags: string[];
} {
  const widgetId = normalizeHybridWidgetId(spec.widgetId);
  const badge = spec.topicBadge?.trim() || 'Visual SVG Concept Check';
  const safeOptions = (spec.options || []).slice(0, 4);
  const safeCorrectIdx =
    spec.correctIndex >= 0 && spec.correctIndex < safeOptions.length
      ? spec.correctIndex
      : 0;

  const latexBlock = spec.questionLatex?.trim()
    ? `<div class="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-center overflow-x-auto"><span data-latex="${escapeHtmlAttr(
        spec.questionLatex.trim()
      )}" class="font-mono text-sm font-bold text-[#d8ff38]">${escapeHtmlText(
        spec.questionLatex.trim()
      )}</span></div>`
    : '';

  const optionsHtml = safeOptions
    .map((opt, idx) => {
      const optLetter = String.fromCharCode(65 + idx);
      const isCorrect = idx === safeCorrectIdx;
      const expl =
        opt.explanation?.trim() ||
        (isCorrect
          ? `Correct — option ${optLetter} (${opt.label}) accurately matches the system behavior.`
          : `Not quite — inspect the flow and topology in option ${optLetter} (${opt.label}).`);

      return `<button type="button" data-quiz-option="${optLetter}" data-quiz-correct="${
        isCorrect ? 'true' : 'false'
      }" data-quiz-explanation="${escapeHtmlAttr(
        expl
      )}" aria-pressed="false" class="group rounded-xl border border-zinc-800 bg-zinc-900/90 hover:border-[#d8ff38]/70 p-3 text-left space-y-2.5 cursor-pointer transition-all"><div class="flex items-center justify-between gap-2"><span class="px-2 py-0.5 rounded bg-zinc-800 border border-zinc-700 font-mono text-[10px] font-bold text-[#d8ff38]">Option ${optLetter}</span><span class="text-xs font-bold text-zinc-100 truncate">${escapeHtmlText(
        opt.label
      )}</span></div><div class="rounded-lg border border-zinc-800 bg-[#09090b] p-2 overflow-hidden">${sanitizeSvgSnippet(
        opt.svgMarkup
      )}</div></button>`;
    })
    .join('');

  const rawHtml = `<section data-quiz-widget="true" aria-label="${escapeHtmlAttr(
    spec.name
  )}" class="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6 space-y-4 text-zinc-100 shadow-lg"><header class="flex flex-wrap items-center justify-between gap-2"><span class="px-2.5 py-0.5 rounded-lg bg-violet-500/15 border border-violet-500/35 font-mono text-[10px] font-bold uppercase tracking-wider text-violet-300">${escapeHtmlText(
    badge
  )}</span><button type="button" data-quiz-reset="true" class="px-2.5 py-1 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 font-mono text-[10px] font-bold text-zinc-300 cursor-pointer">Reset Quiz</button></header><h3 class="text-base sm:text-lg font-extrabold text-white leading-snug m-0">${escapeHtmlText(
    spec.questionPrompt
  )}</h3>${latexBlock}<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${optionsHtml}</div><div data-quiz-feedback="true" class="rounded-xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 text-xs text-zinc-300">Select the matching SVG diagram above to verify your reasoning.</div></section>`;

  return {
    widgetId,
    name: spec.name.trim() || 'Visual SVG MCQ Quiz',
    description: spec.questionPrompt.trim(),
    category: 'quiz-svg',
    htmlMarkup: sanitizeHybridWidgetHtml(rawHtml),
    defaultValues: {
      question: spec.questionPrompt,
    },
    usageContext: 'Interactive articles, architecture checkpoints, technical assessments',
    tags: Array.from(
      new Set(
        ['quiz', 'quiz-svg', 'svg-mcq', 'interactive', ...(spec.tags ?? [])].filter(
          Boolean
        )
      )
    ),
  };
}
