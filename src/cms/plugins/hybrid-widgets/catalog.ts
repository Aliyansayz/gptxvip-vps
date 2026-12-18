/**
 * Built-in Hybrid Widget Warehouse for GPTX.VIP (https://gptx.vip).
 *
 * Combines inline SVG artwork with editorial text, KaTeX equations, and safe
 * interaction hooks for Admin CMS, /blog shortcodes, and MCP agents.
 */

import {
  normalizeHybridWidgetId,
  sanitizeHybridWidgetHtml,
  type HybridWidget,
  type HybridWidgetCategory,
} from '../../../shared/cmsPluginContracts';
import {
  buildEquationWidgetMarkup,
  buildExperimentWidgetMarkup,
  buildVisualSvgMcqWidgetMarkup,
} from '../../../shared/educationalWidgetsBuilder';

interface RawHybridWidget {
  widgetId: string;
  name: string;
  description: string;
  category: HybridWidgetCategory;
  htmlMarkup: string;
  defaultValues: Record<string, string>;
  usageContext: string;
  tags: string[];
}

const BUILTIN_TIMESTAMP = '2026-12-18T00:00:00.000Z';

const ARCH_ICONS = {
  formula: `<svg class="h-9 w-9 shrink-0" viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect x="4" y="6" width="32" height="28" rx="7" fill="#18181b" stroke="#d8ff38" stroke-width="1.6"/><path d="M12 26L17 14L22 26M14 22H20" stroke="#d8ff38" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M25 18H31M25 22H31" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/></svg>`,
  constants: `<svg class="h-9 w-9 shrink-0" viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="14" fill="#18181b" stroke="#a78bfa" stroke-width="1.6"/><circle cx="20" cy="20" r="3" fill="#38bdf8"/><ellipse cx="20" cy="20" rx="11" ry="4.5" transform="rotate(30 20 20)" stroke="#a78bfa" stroke-width="1.4"/><ellipse cx="20" cy="20" rx="11" ry="4.5" transform="rotate(-30 20 20)" stroke="#d8ff38" stroke-width="1.4"/></svg>`,
  units: `<svg class="h-9 w-9 shrink-0" viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect x="6" y="10" width="28" height="20" rx="5" fill="#18181b" stroke="#34d399" stroke-width="1.6"/><line x1="12" y1="10" x2="12" y2="17" stroke="#34d399" stroke-width="1.5"/><line x1="18" y1="10" x2="18" y2="15" stroke="#34d399" stroke-width="1.5"/><line x1="24" y1="10" x2="24" y2="17" stroke="#34d399" stroke-width="1.5"/><line x1="30" y1="10" x2="30" y2="15" stroke="#34d399" stroke-width="1.5"/><path d="M12 24H28" stroke="#6ee7b7" stroke-width="1.8" stroke-linecap="round"/></svg>`,
};

const RIBBON_SVG = `<svg class="absolute inset-0 h-full w-full" viewBox="0 0 260 44" preserveAspectRatio="none" aria-hidden="true"><path d="M4,10 Q130,2 256,10 L246,22 L256,36 Q130,28 4,36 L14,22 Z" fill="{{accent}}" stroke="#09090b" stroke-width="1.4" stroke-linejoin="round"/><path d="M20,14 Q130,7 240,14" fill="none" stroke="#FFFFFF" stroke-width="1" stroke-opacity="0.35" stroke-dasharray="4 3"/></svg>`;

const LAB_BENCH_SVG = `<svg class="h-20 w-full" viewBox="0 0 240 84" fill="none" aria-hidden="true"><rect x="14" y="10" width="212" height="64" rx="14" fill="#09090b" stroke="#27272a" stroke-width="1.5"/><path d="M34 54 Q76 16 120 44 T206 30" stroke="#d8ff38" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="76" cy="29" r="4.5" fill="#fbbf24" stroke="#09090b" stroke-width="1.5"/><circle cx="164" cy="40" r="4.5" fill="#34d399" stroke="#09090b" stroke-width="1.5"/><line x1="34" y1="62" x2="206" y2="62" stroke="#3f3f46" stroke-width="1.4" stroke-dasharray="3 3"/></svg>`;

const CHECK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;

const checklistItem = (emoji: string, title: string, note: string) =>
  `<li><button type="button" aria-pressed="false" data-hybrid-toggle="true" class="w-full flex items-center justify-between gap-3 rounded-xl border border-zinc-700/80 bg-zinc-900/90 px-3.5 py-2.5 text-left cursor-pointer hover:border-[#d8ff38]/60 transition-colors"><span class="flex items-start gap-2.5 min-w-0"><span class="mt-0.5 text-base leading-none select-none" aria-hidden="true">${emoji}</span><span class="min-w-0"><span class="block text-sm font-bold leading-snug text-zinc-100">${title}</span><span class="block text-xs leading-snug text-zinc-400">${note}</span></span></span><span aria-hidden="true" class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-zinc-600 bg-zinc-950 text-transparent transition-colors">${CHECK_SVG}</span></button></li>`;

const RAW_HYBRID_WIDGETS: readonly RawHybridWidget[] = [
  {
    widgetId: 'architecture-quick-facts',
    name: 'System Architecture Quick Facts',
    description:
      'Dark bento summary card with curved ribbon banner, inline SVG system icons, core invariant, SLA budget, and operational metric.',
    category: 'panel',
    usageContext: 'AI agent essays, architecture deep-dives, quantitative systems notes',
    tags: ['architecture', 'quick facts', 'agents', 'sla', 'panel'],
    defaultValues: {
      accent: '#1e28a1',
      label: 'System Invariants',
      equationLabel: 'Core Routing Law',
      equation: 'P(pass) = 1 − ∏(1 − p_i) across parallel verifiers',
      unitsLabel: 'Latency Budget',
      units: 'Edge p95 < 120 ms (Cloudflare Workers + D1)',
      constantLabel: 'Compliance Baseline',
      constant: 'SOC 2 CC6/CC7 + GDPR Art. 25 Privacy-by-Default',
      masteryPct: '84%',
    },
    htmlMarkup: `<aside aria-label="Architecture quick facts" class="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-4 text-zinc-100"><div class="flex justify-center"><div class="relative inline-flex items-center justify-center px-7 h-9 select-none">${RIBBON_SVG}<span class="relative z-10 font-mono text-xs font-bold uppercase tracking-wider text-white whitespace-nowrap">{{label}}</span></div></div><dl class="space-y-3.5"><div class="flex items-center gap-3.5">${ARCH_ICONS.formula}<div class="min-w-0"><dt class="text-[11px] font-mono uppercase tracking-wider text-[#d8ff38]">{{equationLabel}}</dt><dd class="font-mono text-base font-bold text-white leading-snug">{{equation}}</dd></div></div><div class="flex items-center gap-3.5 border-t border-zinc-800 pt-3">${ARCH_ICONS.units}<div class="min-w-0"><dt class="text-[11px] font-mono uppercase tracking-wider text-emerald-400">{{unitsLabel}}</dt><dd class="text-sm font-semibold text-zinc-200">{{units}}</dd></div></div><div class="space-y-2 border-t border-zinc-800 pt-3"><div class="flex items-center gap-3.5">${ARCH_ICONS.constants}<div class="min-w-0"><dt class="text-[11px] font-mono uppercase tracking-wider text-violet-400">{{constantLabel}}</dt><dd class="font-mono text-sm font-bold text-zinc-100">{{constant}}</dd></div></div><div class="h-2 w-full overflow-hidden rounded-full border border-zinc-800 bg-zinc-900" aria-hidden="true"><div class="h-full rounded-full" style="width: {{masteryPct}}; background-color: #d8ff38;"></div></div></div></dl></aside>`,
  },
  {
    widgetId: 'concept-ribbon-banner',
    name: 'Concept Ribbon Banner',
    description:
      'Curved accent ribbon with dashed highlight for section callouts and architecture milestones.',
    category: 'banner',
    usageContext: 'Section headings, theorem callouts, article milestones',
    tags: ['ribbon', 'banner', 'callout', 'heading', 'accent'],
    defaultValues: {
      accent: '#343edb',
      label: 'Core Architecture',
    },
    htmlMarkup: `<div class="inline-flex items-center justify-center select-none"><div class="relative inline-flex items-center justify-center px-7 h-9">${RIBBON_SVG}<span class="relative z-10 font-mono text-xs font-bold uppercase tracking-wider text-white whitespace-nowrap">{{label}}</span></div></div>`,
  },
  {
    widgetId: 'system-verification-checklist',
    name: 'Production Readiness Checklist',
    description:
      'Telemetry-wave header SVG plus tappable verification checkpoints with aria-pressed toggle states.',
    category: 'checklist',
    usageContext: 'Production launches, agent evaluation guides, security reviews',
    tags: ['checklist', 'interactive', 'verification', 'soc2', 'svg'],
    defaultValues: {
      title: 'Agent & Security Verification Steps',
      subtitle: 'Tap each checkpoint as you validate the runtime pipeline',
      footer: 'GPTX.VIP Production Verification Protocol',
      items: `${checklistItem('🛡️', 'Enforce CSRF & Origin Guards', 'Verify Origin/Referer and HttpOnly cookie flags on all mutations')}${checklistItem('⚡', 'Check Bounded Latency & Retries', 'Confirm idempotency keys and exponential backoff under load')}${checklistItem('🔒', 'Validate Zero-PII Audit Logs', 'Ensure IP addresses are salted SHA-256 hashes before D1 writes')}`,
    },
    htmlMarkup: `<div class="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-4 text-zinc-100"><div class="space-y-1.5 text-center">${LAB_BENCH_SVG}<h3 class="text-lg font-bold tracking-tight text-white">{{title}}</h3><p class="text-xs text-zinc-400">{{subtitle}}</p></div><ul class="space-y-2">{{items}}</ul><div class="border-t border-zinc-800 pt-3 flex items-center justify-between text-xs font-mono text-zinc-400"><span>{{footer}}</span><span><strong data-hybrid-count="true" class="text-[#d8ff38]">0</strong> checked</span></div></div>`,
  },
  buildEquationWidgetMarkup({
    widgetId: 'kelly-criterion-equation-card',
    name: 'Fractional Kelly Criterion Equation Card',
    domain: 'Quantitative Finance · Risk Sizing',
    title: 'Optimal Position Sizing Under Log-Utility',
    latex: 'f^* = c \\cdot \\frac{\\mu - r_f}{\\sigma^2} \\quad\\Longleftrightarrow\\quad g(f) = r_f + f(\\mu - r_f) - \\frac{1}{2}f^2\\sigma^2',
    intuition:
      'Maximizing expected geometric growth balances drift excess return against variance drag; fractional sizing c ∈ (0, 1) sharply reduces drawdown tail risk.',
    variables: [
      { symbol: 'f^*', meaning: 'Optimal Capital Allocation Fraction', unit: 'Dimensionless' },
      { symbol: '\\mu - r_f', meaning: 'Expected Excess Return', unit: '1 / year' },
      { symbol: '\\sigma^2', meaning: 'Return Variance', unit: '1 / year' },
    ],
    derivationSteps: [
      'Expand log-wealth increment Δln(W) via second-order Ito Taylor expansion.',
      'Differentiate expected log-growth g(f) with respect to leverage f and set dg/df = 0.',
    ],
    accentColor: '#d8ff38',
    tags: ['quant', 'kelly', 'risk', 'finance'],
  }),
  buildExperimentWidgetMarkup({
    widgetId: 'agent-eval-benchmark-lab',
    name: 'Multi-Agent Sandbox Evaluation Protocol',
    level: 'Agent Systems Lab · EVAL-201',
    title: 'Measuring Tool-Call Determinism & Guardrail Latency',
    objective:
      'Benchmark multi-step tool orchestration accuracy across sandboxed Worker isolates while enforcing strict schema validation and p95 latency budgets.',
    governingLatex: '\\text{Pass}@k = 1 - \\frac{\\binom{n - c}{k}}{\\binom{n}{k}}',
    apparatus: [
      'Cloudflare Worker Isolate',
      'D1 Telemetry Sink',
      'Zod Strict Schema Validator',
      'JSON-RPC 2.0 MCP Harness',
    ],
    schematicSvg: `<svg viewBox="0 0 380 120" class="w-full h-auto block" role="img" aria-label="Agent evaluation harness"><rect x="10" y="10" width="360" height="100" rx="10" fill="#09090b" stroke="#27272a" stroke-width="1.5"/><rect x="26" y="42" width="66" height="36" rx="6" fill="#18181b" stroke="#d8ff38" stroke-width="1.6"/><text x="59" y="64" text-anchor="middle" fill="#d8ff38" font-size="9.5" font-family="monospace">PLANNER</text><line x1="92" y1="60" x2="152" y2="60" stroke="#38bdf8" stroke-width="2"/><rect x="152" y="28" width="84" height="64" rx="8" fill="#18181b" stroke="#38bdf8" stroke-width="1.6"/><text x="194" y="56" text-anchor="middle" fill="#bae6fd" font-size="9.5" font-family="monospace">SANDBOX</text><text x="194" y="72" text-anchor="middle" fill="#a1a1aa" font-size="8.5" font-family="monospace">MCP TOOLS</text><line x1="236" y1="60" x2="292" y2="60" stroke="#34d399" stroke-width="2"/><rect x="292" y="42" width="62" height="36" rx="6" fill="#064e3b" stroke="#34d399" stroke-width="1.6"/><text x="323" y="64" text-anchor="middle" fill="#ecfdf5" font-size="9.5" font-family="monospace">ASSERT</text></svg>`,
    procedureSteps: [
      'Pin deterministic seed prompts and mock external API side-effects inside the Worker shim.',
      'Validate every tool invocation against Zod schema contracts and scope permissions.',
      'Record pass@1, pass@5, and p95 latency across 50 adversarial test cases.',
    ],
    errorAnalysisNote:
      'Separate schema-validation errors from semantic reasoning errors to avoid masking brittle tool descriptions.',
    tags: ['agents', 'evaluation', 'mcp', 'benchmark'],
  }),
  buildVisualSvgMcqWidgetMarkup({
    widgetId: 'rag-pipeline-svg-mcq',
    name: 'Hybrid RAG Retrieval Topology Quiz',
    topicBadge: 'AI Systems · Visual MCQ',
    questionPrompt:
      'Which SVG pipeline correctly combines sparse BM25 + dense vector retrieval with reciprocal rank fusion before reranking?',
    questionLatex: '\\text{RRF}(d) = \\sum_{r \\in R} \\frac{1}{k + \\text{rank}_r(d)}',
    options: [
      {
        label: 'Parallel Dense + BM25 → RRF → Rerank',
        svgMarkup: `<svg viewBox="0 0 180 90" class="w-full h-auto block" aria-hidden="true"><rect x="10" y="34" width="28" height="22" rx="4" fill="#18181b" stroke="#d8ff38"/><text x="24" y="48" text-anchor="middle" fill="#d8ff38" font-size="8">Q</text><line x1="38" y1="40" x2="62" y2="22" stroke="#38bdf8" stroke-width="1.6"/><line x1="38" y1="50" x2="62" y2="68" stroke="#a78bfa" stroke-width="1.6"/><rect x="62" y="10" width="44" height="22" rx="4" fill="#18181b" stroke="#38bdf8"/><text x="84" y="24" text-anchor="middle" fill="#bae6fd" font-size="7.5">DENSE</text><rect x="62" y="58" width="44" height="22" rx="4" fill="#18181b" stroke="#a78bfa"/><text x="84" y="72" text-anchor="middle" fill="#ddd6fe" font-size="7.5">BM25</text><line x1="106" y1="22" x2="128" y2="45" stroke="#34d399" stroke-width="1.6"/><line x1="106" y1="68" x2="128" y2="45" stroke="#34d399" stroke-width="1.6"/><rect x="128" y="32" width="42" height="26" rx="4" fill="#064e3b" stroke="#34d399"/><text x="149" y="48" text-anchor="middle" fill="#ecfdf5" font-size="7.5">RRF</text></svg>`,
        explanation:
          'Running dense semantic search and sparse lexical BM25 in parallel, then fusing via RRF before cross-encoder reranking captures both exact identifiers and semantic intent.',
      },
      {
        label: 'BM25 Only After LLM Generation',
        svgMarkup: `<svg viewBox="0 0 180 90" class="w-full h-auto block" aria-hidden="true"><rect x="16" y="34" width="42" height="22" rx="4" fill="#18181b" stroke="#fb7185"/><text x="37" y="48" text-anchor="middle" fill="#fda4af" font-size="8">LLM</text><line x1="58" y1="45" x2="106" y2="45" stroke="#fb7185" stroke-width="1.8"/><rect x="106" y="34" width="54" height="22" rx="4" fill="#18181b" stroke="#fb7185"/><text x="133" y="48" text-anchor="middle" fill="#fda4af" font-size="7.5">BM25</text></svg>`,
        explanation:
          'Retrieving evidence only after generation cannot ground the model response prior to token sampling.',
      },
      {
        label: 'Discard Vector Results on Tie',
        svgMarkup: `<svg viewBox="0 0 180 90" class="w-full h-auto block" aria-hidden="true"><rect x="20" y="34" width="50" height="22" rx="4" fill="#18181b" stroke="#fbbf24"/><text x="45" y="48" text-anchor="middle" fill="#fde68a" font-size="7.5">VECTOR</text><line x1="70" y1="45" x2="112" y2="45" stroke="#fbbf24" stroke-dasharray="4 3" stroke-width="1.6"/><text x="136" y="48" text-anchor="middle" fill="#fb7185" font-size="9">DROP</text></svg>`,
        explanation:
          'Dropping dense results loses semantic recall on paraphrased queries.',
      },
      {
        label: 'Unbounded Top-K Full Dump',
        svgMarkup: `<svg viewBox="0 0 180 90" class="w-full h-auto block" aria-hidden="true"><rect x="20" y="20" width="140" height="50" rx="6" fill="#18181b" stroke="#a1a1aa"/><text x="90" y="49" text-anchor="middle" fill="#d4d4d8" font-size="8.5">100% RAW CHUNKS</text></svg>`,
        explanation:
          'Stuffing unranked chunks degrades attention precision and increases token latency.',
      },
    ],
    correctIndex: 0,
    tags: ['rag', 'retrieval', 'agents', 'quiz-svg'],
  }),
];

function hydrate(raw: RawHybridWidget): HybridWidget {
  return {
    id: `builtin:hybrid-widgets:${normalizeHybridWidgetId(raw.widgetId)}`,
    widgetId: normalizeHybridWidgetId(raw.widgetId),
    name: raw.name,
    description: raw.description,
    category: raw.category,
    htmlMarkup: sanitizeHybridWidgetHtml(raw.htmlMarkup),
    defaultValues: raw.defaultValues,
    usageContext: raw.usageContext,
    tags: raw.tags,
    sourceType: 'app_builtin',
    createdBy: 'gptxvip-plugin',
    createdAt: BUILTIN_TIMESTAMP,
    updatedAt: BUILTIN_TIMESTAMP,
  };
}

export const BUILTIN_HYBRID_WIDGETS: readonly HybridWidget[] =
  RAW_HYBRID_WIDGETS.map(hydrate);

export function getBuiltinHybridWidget(widgetId: string): HybridWidget | null {
  const normalized = normalizeHybridWidgetId(widgetId);
  return BUILTIN_HYBRID_WIDGETS.find((w) => w.widgetId === normalized) ?? null;
}
