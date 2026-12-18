import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Lock,
  Scale,
  Send,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { cmsApiClient } from '../services/cmsApiClient';
import {
  getStoredConsentPreferences,
  openConsentManager,
} from './ConsentService';
import { GdprConsentBanner } from './GdprConsentBanner';
import type { LegalPageId } from './legalTypes';

function resolveInitialPage(): LegalPageId {
  if (typeof window === 'undefined') return 'privacy';
  const path = window.location.pathname.toLowerCase();
  if (path.includes('terms')) return 'terms';
  if (path.includes('security') || path.includes('soc2')) return 'security';
  if (path.includes('data') || path.includes('dsar') || path.includes('gdpr')) {
    return 'data';
  }
  return 'privacy';
}

export const LegalComplianceHubApp: React.FC = () => {
  const [page, setPage] = useState<LegalPageId>(() => resolveInitialPage());
  const [consentSnapshot, setConsentSnapshot] = useState(() =>
    getStoredConsentPreferences()
  );

  // SOC 2 NDA form
  const [ndaName, setNdaName] = useState('');
  const [ndaEmail, setNdaEmail] = useState('');
  const [ndaOrg, setNdaOrg] = useState('');
  const [ndaRole, setNdaRole] = useState('');
  const [ndaScope, setNdaScope] = useState('soc2_type2');
  const [ndaNotes, setNdaNotes] = useState('');
  const [ndaAccepted, setNdaAccepted] = useState(false);
  const [ndaRefCode, setNdaRefCode] = useState<string | null>(null);
  const [submittingNda, setSubmittingNda] = useState(false);

  // GDPR DSAR form
  const [dsarType, setDsarType] = useState<
    'access' | 'export' | 'rectification' | 'erasure' | 'restriction'
  >('access');
  const [dsarEmail, setDsarEmail] = useState('');
  const [dsarName, setDsarName] = useState('');
  const [dsarDetails, setDsarDetails] = useState('');
  const [dsarRefCode, setDsarRefCode] = useState<string | null>(null);
  const [submittingDsar, setSubmittingDsar] = useState(false);

  useEffect(() => {
    document.title = `Trust, Privacy & Compliance — GPTX.VIP`;
  }, [page]);

  const switchPage = (next: LegalPageId) => {
    setPage(next);
    const nextUrl = `/${next}`;
    if (window.location.pathname !== nextUrl) {
      window.history.pushState({}, '', nextUrl);
    }
  };

  const handleSubmitNda = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ndaAccepted) {
      toast.error('Please accept mutual confidentiality terms to continue.');
      return;
    }
    setSubmittingNda(true);
    try {
      const res = await cmsApiClient.submitSoc2NdaRequest({
        fullName: ndaName.trim(),
        workEmail: ndaEmail.trim(),
        organization: ndaOrg.trim(),
        roleTitle: ndaRole.trim(),
        reportScope: ndaScope,
        notes: ndaNotes.trim(),
        ndaAccepted: true,
      });
      setNdaRefCode(res.referenceCode);
      toast.success(`SOC 2 packet request logged (${res.referenceCode})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setSubmittingNda(false);
    }
  };

  const handleSubmitDsar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingDsar(true);
    try {
      const res = await cmsApiClient.submitGdprDsarRequest({
        requestType: dsarType,
        email: dsarEmail.trim(),
        fullName: dsarName.trim(),
        details: dsarDetails.trim(),
      });
      setDsarRefCode(res.referenceCode);
      toast.success(`GDPR DSAR recorded (${res.referenceCode})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'DSAR failed');
    } finally {
      setSubmittingDsar(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <Toaster position="top-center" />
      <GdprConsentBanner onOpenLegalPage={switchPage} />

      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-[#09090b]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <a
              href="/"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>GPTX.VIP Home</span>
            </a>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#d8ff38]">
              Trust &amp; Legal Hub
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              openConsentManager();
              setConsentSnapshot(getStoredConsentPreferences());
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#d8ff38]" />
            <span>Cookie Settings</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-8">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['privacy', 'GDPR Privacy Policy', FileText],
              ['security', 'SOC 2 & Security', ShieldCheck],
              ['data', 'Your Data Rights (DSAR)', Lock],
              ['terms', 'Terms of Service', Scale],
            ] as Array<[LegalPageId, string, React.ElementType]>
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => switchPage(id)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-2xl px-4 text-xs font-bold cursor-pointer transition-colors ${
                page === id
                  ? 'bg-[#d8ff38] text-black'
                  : 'border border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {page === 'privacy' && (
          <section className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6 sm:p-8 space-y-5 text-sm leading-relaxed text-zinc-300">
            <h1 className="font-display text-2xl font-bold text-white">
              GDPR &amp; EU Privacy Notice — GPTX.VIP
            </h1>
            <p>
              GPTX.VIP processes personal data strictly under Regulation (EU) 2016/679
              (GDPR) and UK GDPR principles: data minimization, purpose limitation,
              storage limitation, and cryptographic pseudonymization of transient
              security metadata.
            </p>
            <div className="grid gap-4 sm:grid-cols-2 text-xs">
              <InfoBlock
                title="Lawful Bases (Art. 6 GDPR)"
                body="Contact leads and enterprise security inquiries are processed under Art. 6(1)(b) pre-contractual steps and Art. 6(1)(f) legitimate security interest. Non-essential analytics require explicit opt-in consent under Art. 6(1)(a)."
              />
              <InfoBlock
                title="IP Pseudonymization & Retention"
                body="Rate-limiting and SOC 2 security event logs hash client IP addresses with a per-deployment cryptographic salt before storage. Subjects may request Art. 15 export or Art. 17 erasure anytime."
              />
              <InfoBlock
                title="EU/EEA Sub-Processors"
                body="Edge routing, Worker compute, D1 storage, and R2 media run on Cloudflare Global Network infrastructure with Standard Contractual Clauses (SCCs) and TLS 1.3 transport security."
              />
              <InfoBlock
                title="Your Consent Snapshot"
                body={
                  consentSnapshot
                    ? `Functional: ${consentSnapshot.functional ? 'ON' : 'OFF'} · Analytics: ${consentSnapshot.analytics ? 'ON' : 'OFF'} · Version ${consentSnapshot.policyVersion}`
                    : 'No non-essential storage enabled; click Cookie Settings anytime to customize.'
                }
              />
            </div>
          </section>
        )}

        {page === 'terms' && (
          <section className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6 sm:p-8 space-y-4 text-sm leading-relaxed text-zinc-300">
            <h1 className="font-display text-2xl font-bold text-white">
              Terms of Service — GPTX.VIP
            </h1>
            <p>
              Access to GPTX.VIP interactive engineering tools, research publications,
              and API/MCP integrations is governed by fair-use rate limits, intellectual
              property protections, and automated abuse prevention controls.
            </p>
            <p className="text-xs text-zinc-400">
              All published articles, quantitative widgets, and interactive diagrams are
              provided for technical and educational research purposes and do not
              constitute regulated financial advice.
            </p>
          </section>
        )}

        {page === 'security' && (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6 space-y-4">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8ff38]">
                SOC 2 Trust Services Criteria
              </div>
              <h1 className="font-display text-2xl font-bold text-white">
                Security Architecture &amp; Controls
              </h1>
              <ul className="space-y-2.5 text-xs text-zinc-300">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    <strong>CC6 Logical Access:</strong> PBKDF2 / SHA-256 session tokens,
                    HttpOnly/SameSite cookies, CSRF Origin &amp; Sec-Fetch-Site validation,
                    and least-privilege scoped MCP tokens.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    <strong>CC7 System Operations:</strong> Distributed D1 brute-force rate
                    limiting, CSP / HSTS / nosniff headers, sanitized SVG &amp; HTML
                    rendering, and persistent security event streams.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    <strong>CC8 Change &amp; Auditability:</strong> Parameterized Drizzle
                    ORM queries, automated schema migrations, and tamper-evident admin
                    audit logs.
                  </span>
                </li>
              </ul>
            </div>

            <form
              onSubmit={handleSubmitNda}
              className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-white">
                Request SOC 2 Compliance Packet (Under NDA)
              </h2>
              {ndaRefCode && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                  Request logged. Reference Code:{' '}
                  <strong className="font-mono">{ndaRefCode}</strong>
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  required
                  type="text"
                  value={ndaName}
                  onChange={(e) => setNdaName(e.target.value)}
                  placeholder="Full Name"
                  className="min-h-[42px] rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
                />
                <input
                  required
                  type="email"
                  value={ndaEmail}
                  onChange={(e) => setNdaEmail(e.target.value)}
                  placeholder="Work Email"
                  className="min-h-[42px] rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
                />
                <input
                  required
                  type="text"
                  value={ndaOrg}
                  onChange={(e) => setNdaOrg(e.target.value)}
                  placeholder="Organization"
                  className="min-h-[42px] rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
                />
                <input
                  type="text"
                  value={ndaRole}
                  onChange={(e) => setNdaRole(e.target.value)}
                  placeholder="Role / Title"
                  className="min-h-[42px] rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
                />
              </div>
              <select
                value={ndaScope}
                onChange={(e) => setNdaScope(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
              >
                <option value="soc2_type2">SOC 2 Type II Architecture Packet</option>
                <option value="soc2_plus_dpa">SOC 2 + EU GDPR DPA</option>
                <option value="security_packet">Enterprise Security Questionnaire</option>
              </select>
              <textarea
                rows={2}
                value={ndaNotes}
                onChange={(e) => setNdaNotes(e.target.value)}
                placeholder="Additional scope notes (optional)"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-900 p-3 text-xs text-white"
              />
              <label className="flex items-start gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ndaAccepted}
                  onChange={(e) => setNdaAccepted(e.target.checked)}
                  className="mt-0.5 accent-[#d8ff38]"
                />
                <span>
                  I accept the mutual non-disclosure terms governing confidential
                  GPTX.VIP security documentation.
                </span>
              </label>
              <button
                type="submit"
                disabled={submittingNda}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#d8ff38] px-4 text-xs font-bold uppercase tracking-wider text-black cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Submit SOC 2 NDA Request</span>
              </button>
            </form>
          </section>
        )}

        {page === 'data' && (
          <section className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6 sm:p-8 space-y-6">
            <div>
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#d8ff38]">
                GDPR Articles 15, 16, 17, 18 &amp; 20
              </div>
              <h1 className="mt-1 font-display text-2xl font-bold text-white">
                Data Subject Access &amp; Erasure Request (DSAR)
              </h1>
              <p className="mt-1 text-xs text-zinc-400">
                Submit a verifiable request to access, export (JSON), rectify, or erase
                personal data associated with your email address within 30 calendar days.
              </p>
            </div>

            {dsarRefCode && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs text-emerald-200">
                DSAR received cleanly. Tracking Reference:{' '}
                <strong className="font-mono">{dsarRefCode}</strong>
              </div>
            )}

            <form onSubmit={handleSubmitDsar} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={dsarType}
                  onChange={(e) =>
                    setDsarType(e.target.value as typeof dsarType)
                  }
                  className="min-h-[42px] rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
                >
                  <option value="access">Art. 15 Right of Access</option>
                  <option value="export">Art. 20 Data Portability (JSON)</option>
                  <option value="erasure">Art. 17 Right to Erasure</option>
                  <option value="rectification">Art. 16 Rectification</option>
                  <option value="restriction">Art. 18 Restriction</option>
                </select>
                <input
                  required
                  type="email"
                  value={dsarEmail}
                  onChange={(e) => setDsarEmail(e.target.value)}
                  placeholder="Your email address"
                  className="min-h-[42px] rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
                />
                <input
                  type="text"
                  value={dsarName}
                  onChange={(e) => setDsarName(e.target.value)}
                  placeholder="Full name (optional)"
                  className="min-h-[42px] rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
                />
              </div>

              <textarea
                rows={3}
                value={dsarDetails}
                onChange={(e) => setDsarDetails(e.target.value)}
                placeholder="Additional context for your privacy request (optional)"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-900 p-3 text-xs text-white"
              />

              <button
                type="submit"
                disabled={submittingDsar}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#d8ff38] px-5 text-xs font-bold uppercase tracking-wider text-black cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Submit GDPR Request</span>
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
};

const InfoBlock: React.FC<{ title: string; body: string }> = ({
  title,
  body,
}) => (
  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-1.5">
    <div className="font-bold text-white">{title}</div>
    <p className="text-zinc-400 leading-relaxed">{body}</p>
  </div>
);

export default LegalComplianceHubApp;
