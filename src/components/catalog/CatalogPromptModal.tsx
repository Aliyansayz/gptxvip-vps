import React, { useEffect } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { PromptCatalogItemDto } from '../../shared/mediaAndCatalogContracts';
import { CatalogImageFrame } from './CatalogImageFrame';

export interface CatalogPromptModalProps {
  prompt: PromptCatalogItemDto | null;
  copied: boolean;
  onClose: () => void;
  onCopy: (prompt: PromptCatalogItemDto) => void;
}

const FOCUS_RING_DARK =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8ff38] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]';

export const CatalogPromptModal: React.FC<CatalogPromptModalProps> = ({
  prompt,
  copied,
  onClose,
  onCopy,
}) => {
  useEffect(() => {
    if (!prompt) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [prompt, onClose]);

  if (!prompt) return null;

  const copyCountLabel = `${prompt.copyCount} ${
    prompt.copyCount === 1 ? 'copy' : 'copies'
  }`;
  const hasAside =
    Boolean(prompt.previewImageUrl) ||
    Boolean(prompt.summary) ||
    prompt.modelTags.length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="catalog-prompt-title"
      className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/70 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-zinc-800 bg-[#09090b] text-zinc-100 shadow-2xl sm:max-h-[88dvh] sm:rounded-3xl">
        <header className="flex items-start justify-between gap-4 border-b border-zinc-800/80 px-5 py-4 sm:px-7 sm:py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#d8ff38]">
              {prompt.categoryName && <span>{prompt.categoryName}</span>}
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span>{prompt.aspectRatio}</span>
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span className="font-medium normal-case tracking-normal text-zinc-400 tabular-nums">
                {copyCountLabel}
              </span>
            </div>
            <h2
              id="catalog-prompt-title"
              className="mt-1.5 text-balance text-xl font-bold leading-[1.2] tracking-[-0.02em] text-white sm:text-2xl"
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}
            >
              {prompt.title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void onCopy(prompt);
              }}
              aria-label={copied ? 'Prompt copied' : 'Copy prompt'}
              className={`inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.96] sm:px-4 ${FOCUS_RING_DARK} ${
                copied
                  ? 'bg-emerald-400 text-emerald-950'
                  : 'bg-[#d8ff38] text-black hover:bg-[#e5ff6e]'
              }`}
            >
              {copied ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span aria-live="polite" className="hidden sm:inline">
                {copied ? 'Copied!' : 'Copy prompt'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              autoFocus
              aria-label="Close prompt details"
              className={`inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-zinc-800 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white ${FOCUS_RING_DARK}`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <span role="status" aria-live="polite" className="sr-only">
            {copied ? 'Prompt copied to clipboard' : ''}
          </span>
        </header>

        <div className="overflow-y-auto overscroll-contain">
          <div
            className={`grid gap-6 p-5 sm:p-7 ${
              hasAside
                ? 'lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-start'
                : ''
            }`}
          >
            {hasAside && (
              <aside className="min-w-0 space-y-4">
                {prompt.previewImageUrl && (
                  <CatalogImageFrame
                    src={prompt.previewImageUrl}
                    alt={prompt.previewImageAlt || prompt.title}
                    aspectRatio={prompt.aspectRatio}
                    fallbackRatio={4 / 5}
                    maxHeight={480}
                    tone="dark"
                    className="rounded-2xl"
                  />
                )}

                {prompt.summary && (
                  <p className="max-w-[65ch] text-base leading-[1.6] text-pretty text-zinc-300">
                    {prompt.summary}
                  </p>
                )}

                {prompt.modelTags.length > 0 && (
                  <div>
                    <div className="mb-2 font-mono text-xs font-bold uppercase tracking-[0.08em] text-zinc-500">
                      Works with
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {prompt.modelTags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </aside>
            )}

            <section className="min-w-0">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-zinc-400">
                  Full prompt
                </h3>
                <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                  {prompt.promptText.length.toLocaleString()} chars
                </span>
              </div>

              <div className="max-w-[75ch] whitespace-pre-wrap break-words rounded-2xl border border-zinc-800 bg-zinc-950 p-4 font-mono text-[0.8125rem] leading-[1.65] text-zinc-100">
                {prompt.promptText}
              </div>

              {prompt.negativePrompt && (
                <div className="mt-5">
                  <h3 className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-zinc-400">
                    Negative prompt / avoid
                  </h3>
                  <p className="mt-2 max-w-[75ch] whitespace-pre-wrap break-words rounded-xl border border-rose-900/60 bg-rose-950/20 px-4 py-3 text-[0.8125rem] leading-[1.6] text-rose-200">
                    {prompt.negativePrompt}
                  </p>
                </div>
              )}

              {prompt.usageNotes && (
                <div className="mt-5 max-w-[75ch] rounded-xl border border-[#d8ff38]/20 border-l-4 border-l-[#d8ff38] bg-[#d8ff38]/[0.06] px-4 py-3 text-sm leading-[1.6] text-pretty text-zinc-200">
                  <strong className="font-bold text-[#d8ff38]">Tip: </strong>
                  {prompt.usageNotes}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
