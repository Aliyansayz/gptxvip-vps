export type LegalPageId = 'privacy' | 'terms' | 'security' | 'data';

export interface ConsentPreferences {
  essential: true;
  functional: boolean;
  analytics: boolean;
  policyVersion: string;
  updatedAt: string;
  gpcRespected?: boolean;
}

export const PRIVACY_POLICY_VERSION = '2026-12-18';
