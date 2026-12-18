import React, { useEffect, useState } from 'react';
import { ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import {
  getStoredConsentPreferences,
  hasExplicitConsentChoice,
  isGlobalPrivacyControlEnabled,
  OPEN_CONSENT_MANAGER_EVENT,
  saveConsentPreferences,
} from './ConsentService';
import type { LegalPageId } from './legalTypes';

interface GdprConsentBannerProps {
  onOpenLegalPage?: (page: LegalPageId) => void;
}

export const GdprConsentBanner: React.FC<GdprConsentBannerProps> = ({
  onOpenLegalPage,
}) => {
  const [visible, setVisible] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [functional, setFunctional] = useState(true);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    const existing = getStoredConsentPreferences();
    if (existing) {
      setFunctional(existing.functional);
      setAnalytics(existing.analytics);
    }
    if (!hasExplicitConsentChoice()) {
      setVisible(true);
    }

    const handleReopen = () => {
      const current = getStoredConsentPreferences();
      if (current) {
        setFunctional(current.functional);
        setAnalytics(current.analytics);
      }
      setCustomizeOpen(true);
      setVisible(true);
    };

    window.addEventListener(OPEN_CONSENT_MANAGER_EVENT, handleReopen);
    return () => {
      window.removeEventListener(OPEN_CONSENT_MANAGER_EVENT, handleReopen);
    };
  }, []);

  if (!visible) return null;

  const gpcActive = isGlobalPrivacyControlEnabled();

  const applyChoice = (nextFunctional: boolean, nextAnalytics: boolean) => {
    saveConsentPreferences(
      { functional: nextFunctional, analytics: nextAnalytics },
      'banner'
    );
    setFunctional(nextFunctional);
    setAnalytics(nextAnalytics);
    setCustomizeOpen(false);
    setVisible(false);
  };

  const navigateLegal = (page: LegalPageId) => {
    if (onOpenLegalPage) {
      onOpenLegalPage(page);
    } else {
      window.location.assign(`/${page}`);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie and GDPR Privacy Preferences"
      className="fixed inset-x-0 bottom-0 z-[90] p-3 sm:p-5 pointer-events-none"
    >
      <div className="mx-auto max-w-4xl rounded-3xl border border-zinc-800 bg-[#09090b]/95 p-5 text-zinc-100 shadow-2xl backdrop-blur-xl pointer-events-auto">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#d8ff38]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>GDPR EU &amp; Privacy Controls</span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-300">
              GPTX.VIP uses strictly necessary storage for security and admin session
              protection. Optional functional preferences and privacy-preserving product
              analytics run only with your explicit opt-in under GDPR Article 6(1)(a).
              {gpcActive && (
                <span className="ml-1 font-semibold text-emerald-300">
                  Global Privacy Control (GPC) detected — non-essential analytics defaulted off.
                </span>
              )}
            </p>
            <div className="flex flex-wrap gap-3 text-[11px] text-zinc-400">
              <button
                type="button"
                onClick={() => navigateLegal('privacy')}
                className="underline hover:text-white cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => navigateLegal('security')}
                className="underline hover:text-white cursor-pointer"
              >
                SOC 2 Trust Center
              </button>
              <button
                type="button"
                onClick={() => navigateLegal('data')}
                className="underline hover:text-white cursor-pointer"
              >
                Your Data Rights (DSAR)
              </button>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close banner keeping essential cookies only"
            onClick={() => applyChoice(false, false)}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {customizeOpen && (
          <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-zinc-800 pt-4 sm:grid-cols-3 text-xs">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3">
              <div className="flex items-center justify-between font-bold text-white">
                <span>Strictly Necessary</span>
                <span className="font-mono text-[10px] text-emerald-400">
                  ALWAYS ON
                </span>
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">
                CSRF origin defense, rate limiting, and HttpOnly session cookies.
              </p>
            </div>

            <label className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3 cursor-pointer">
              <div className="flex items-center justify-between font-bold text-white">
                <span>Functional Preferences</span>
                <input
                  type="checkbox"
                  checked={functional}
                  onChange={(e) => setFunctional(e.target.checked)}
                  className="accent-[#d8ff38]"
                />
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">
                Remembers interactive diagram &amp; reader layout preferences.
              </p>
            </label>

            <label className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3 cursor-pointer">
              <div className="flex items-center justify-between font-bold text-white">
                <span>Analytics (Opt-In)</span>
                <input
                  type="checkbox"
                  disabled={gpcActive}
                  checked={gpcActive ? false : analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="accent-[#d8ff38]"
                />
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">
                Aggregated article readership diagnostics with salted IP hashes.
              </p>
            </label>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setCustomizeOpen((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{customizeOpen ? 'Hide Options' : 'Customize'}</span>
          </button>

          <button
            type="button"
            onClick={() => applyChoice(false, false)}
            className="min-h-[38px] rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-xs font-bold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            Reject Non-Essential
          </button>

          {customizeOpen ? (
            <button
              type="button"
              onClick={() => applyChoice(functional, analytics)}
              className="min-h-[38px] rounded-xl bg-[#d8ff38] px-4 text-xs font-bold text-black hover:bg-[#e5ff6e] cursor-pointer"
            >
              Save Preferences
            </button>
          ) : (
            <button
              type="button"
              onClick={() => applyChoice(true, true)}
              className="min-h-[38px] rounded-xl bg-[#d8ff38] px-4 text-xs font-bold text-black hover:bg-[#e5ff6e] cursor-pointer"
            >
              Accept All
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
