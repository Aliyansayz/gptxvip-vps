import {
  PRIVACY_POLICY_VERSION,
  type ConsentPreferences,
} from './legalTypes';

const STORAGE_KEY = 'gptx_gdpr_consent_v1';
export const OPEN_CONSENT_MANAGER_EVENT = 'gptx:open-cookie-settings';
export const CONSENT_UPDATED_EVENT = 'gptx:consent-updated';

export function isGlobalPrivacyControlEnabled(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    globalPrivacyControl?: boolean;
    doNotTrack?: string;
  };
  return Boolean(nav.globalPrivacyControl || nav.doNotTrack === '1');
}

export function getStoredConsentPreferences(): ConsentPreferences | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ConsentPreferences>;
    if (
      typeof parsed.functional === 'boolean' &&
      typeof parsed.analytics === 'boolean' &&
      typeof parsed.policyVersion === 'string'
    ) {
      return {
        essential: true,
        functional: parsed.functional,
        analytics: isGlobalPrivacyControlEnabled() ? false : parsed.analytics,
        policyVersion: parsed.policyVersion,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
        gpcRespected: isGlobalPrivacyControlEnabled(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function hasExplicitConsentChoice(): boolean {
  const existing = getStoredConsentPreferences();
  return Boolean(existing && existing.policyVersion === PRIVACY_POLICY_VERSION);
}

export function saveConsentPreferences(
  input: {
    functional: boolean;
    analytics: boolean;
  },
  source: 'banner' | 'data_center' | 'api' = 'banner'
): ConsentPreferences {
  const gpc = isGlobalPrivacyControlEnabled();
  const next: ConsentPreferences = {
    essential: true,
    functional: Boolean(input.functional),
    analytics: gpc ? false : Boolean(input.analytics),
    policyVersion: PRIVACY_POLICY_VERSION,
    updatedAt: new Date().toISOString(),
    gpcRespected: gpc,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(
        new CustomEvent(CONSENT_UPDATED_EVENT, { detail: next })
      );
    } catch {
      // Ignore storage quota / private mode failures gracefully
    }
  }

  // Persist auditable GDPR Art. 7 consent proof in Cloudflare D1 asynchronously
  if (typeof fetch !== 'undefined') {
    void fetch('/api/compliance/consent', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        functional: next.functional,
        analytics: next.analytics,
        policyVersion: next.policyVersion,
        source,
      }),
    }).catch(() => undefined);
  }

  return next;
}

export function openConsentManager(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_CONSENT_MANAGER_EVENT));
}
