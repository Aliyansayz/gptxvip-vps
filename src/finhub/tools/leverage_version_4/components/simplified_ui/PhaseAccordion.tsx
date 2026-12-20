import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface PhaseAccordionProps {
  phase: string;
  title: string;
  subtitle?: string;
  badge?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export const PhaseAccordion: React.FC<PhaseAccordionProps> = ({
  phase,
  title,
  subtitle,
  badge,
  defaultOpen = false,
  children,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-zinc-800/40 transition-colors cursor-pointer"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/25 shrink-0">
              {phase}
            </span>
            <span className="text-xs font-bold text-zinc-100 truncate">{title}</span>
            {badge && (
              <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/60 shrink-0">
                {badge}
              </span>
            )}
          </div>
          {subtitle && <p className="text-[10px] text-zinc-500 mt-0.5 truncate">{subtitle}</p>}
        </div>
        {isOpen ? (
          <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
        )}
      </button>

      {isOpen && <div className="border-t border-zinc-800/80 p-3 space-y-4">{children}</div>}
    </div>
  );
};
