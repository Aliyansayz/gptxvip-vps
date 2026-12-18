import katex from 'katex';

/**
 * Renders any `[data-latex]` spans/divs inside a Hybrid Widget container using KaTeX.
 */
export function hydrateHybridWidgetMath(root: HTMLElement | null): void {
  if (!root || typeof document === 'undefined') return;
  const nodes = root.querySelectorAll<HTMLElement>('[data-latex]');
  nodes.forEach((node) => {
    const expr = node.getAttribute('data-latex');
    if (!expr) return;
    const displayMode = node.getAttribute('data-display-mode') === 'true';
    try {
      katex.render(expr, node, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      node.textContent = expr;
    }
  });
}

/**
 * Handles interactive clicks inside a rendered Hybrid Widget:
 *   1. Checklist toggle buttons (`data-hybrid-toggle="true"`) + counter (`[data-hybrid-count]`)
 *   2. Lab / Experiment tabs (`data-exp-tab`) switching panels (`data-exp-panel`)
 *   3. Visual SVG Multiple-Choice Quiz options (`data-quiz-option`) + feedback + reset (`data-quiz-reset`)
 */
export function handleHybridWidgetInteraction(
  target: HTMLElement | null,
  root: HTMLElement | null
): void {
  if (!target || !root || !root.contains(target)) return;

  // 1. Interactive Checklist Toggles
  const toggleBtn = target.closest<HTMLButtonElement>('[data-hybrid-toggle="true"]');
  if (toggleBtn && root.contains(toggleBtn)) {
    const pressed = toggleBtn.getAttribute('aria-pressed') === 'true';
    toggleBtn.setAttribute('aria-pressed', String(!pressed));
    toggleBtn.classList.toggle('is-checked', !pressed);
    const badge = toggleBtn.querySelector<HTMLElement>('span[aria-hidden="true"]:last-child');
    if (badge) {
      badge.classList.toggle('text-transparent', pressed);
      badge.classList.toggle('text-emerald-400', !pressed);
      badge.classList.toggle('border-emerald-500', !pressed);
      badge.classList.toggle('bg-emerald-500/15', !pressed);
    }
    const counter = root.querySelector<HTMLElement>('[data-hybrid-count]');
    if (counter) {
      counter.textContent = String(
        root.querySelectorAll('[data-hybrid-toggle="true"][aria-pressed="true"]').length
      );
    }
    return;
  }

  // 2. Lab / Experiment Tabs
  const expTabBtn = target.closest<HTMLButtonElement>('[data-exp-tab]');
  if (expTabBtn && root.contains(expTabBtn)) {
    const tabKey = expTabBtn.getAttribute('data-exp-tab');
    if (!tabKey) return;
    const scope = expTabBtn.closest<HTMLElement>('[data-exp-group]') ?? root;
    scope.querySelectorAll<HTMLButtonElement>('[data-exp-tab]').forEach((btn) => {
      const isSelected = btn === expTabBtn;
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.classList.toggle('bg-sky-600', isSelected);
      btn.classList.toggle('text-white', isSelected);
      btn.classList.toggle('bg-zinc-900', !isSelected);
      btn.classList.toggle('text-zinc-300', !isSelected);
    });
    scope.querySelectorAll<HTMLElement>('[data-exp-panel]').forEach((panel) => {
      const match = panel.getAttribute('data-exp-panel') === tabKey;
      panel.style.display = match ? '' : 'none';
    });
    return;
  }

  // 3. Visual SVG Multiple-Choice Quiz Reset
  const resetBtn = target.closest<HTMLButtonElement>('[data-quiz-reset="true"]');
  if (resetBtn && root.contains(resetBtn)) {
    const quizBox = resetBtn.closest<HTMLElement>('[data-quiz-widget="true"]') ?? root;
    quizBox.querySelectorAll<HTMLButtonElement>('[data-quiz-option]').forEach((opt) => {
      opt.setAttribute('aria-pressed', 'false');
      opt.classList.remove(
        'border-emerald-500',
        'bg-emerald-950/40',
        'border-rose-500',
        'bg-rose-950/40'
      );
      opt.classList.add('border-zinc-800', 'bg-zinc-900/90');
    });
    const feedback = quizBox.querySelector<HTMLElement>('[data-quiz-feedback="true"]');
    if (feedback) {
      feedback.textContent =
        'Select the matching SVG diagram above to verify your reasoning.';
      feedback.className =
        'rounded-xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 text-xs text-zinc-300';
    }
    return;
  }

  // 4. Visual SVG Multiple-Choice Quiz Option Selection
  const optionBtn = target.closest<HTMLButtonElement>('[data-quiz-option]');
  if (optionBtn && root.contains(optionBtn)) {
    const quizBox = optionBtn.closest<HTMLElement>('[data-quiz-widget="true"]') ?? root;
    const isCorrect = optionBtn.getAttribute('data-quiz-correct') === 'true';
    const explanation = optionBtn.getAttribute('data-quiz-explanation') || '';
    const letter = optionBtn.getAttribute('data-quiz-option') || '';

    quizBox.querySelectorAll<HTMLButtonElement>('[data-quiz-option]').forEach((opt) => {
      opt.setAttribute('aria-pressed', String(opt === optionBtn));
      opt.classList.remove(
        'border-emerald-500',
        'bg-emerald-950/40',
        'border-rose-500',
        'bg-rose-950/40'
      );
      opt.classList.add('border-zinc-800', 'bg-zinc-900/90');
    });

    optionBtn.classList.remove('border-zinc-800', 'bg-zinc-900/90');
    if (isCorrect) {
      optionBtn.classList.add('border-emerald-500', 'bg-emerald-950/40');
    } else {
      optionBtn.classList.add('border-rose-500', 'bg-rose-950/40');
    }

    const feedback = quizBox.querySelector<HTMLElement>('[data-quiz-feedback="true"]');
    if (feedback) {
      feedback.textContent = `${
        isCorrect ? `Correct (${letter})` : `Option ${letter} — Try another`
      }: ${explanation}`;
      feedback.className = isCorrect
        ? 'rounded-xl border border-emerald-500/50 bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-200'
        : 'rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-3 text-xs font-semibold text-rose-200';
    }
  }
}
