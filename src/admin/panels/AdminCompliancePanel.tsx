import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCheck2,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  cmsApiClient,
  type AdminSessionRowDto,
  type ComplianceNdaRequestDto,
  type ComplianceSummaryDto,
  type GdprDsarRequestDto,
  type SecurityEventDto,
} from '../../services/cmsApiClient';

export const AdminCompliancePanel: React.FC = () => {
  const [summary, setSummary] = useState<ComplianceSummaryDto | null>(null);
  const [events, setEvents] = useState<SecurityEventDto[]>([]);
  const [ndaRequests, setNdaRequests] = useState<ComplianceNdaRequestDto[]>(
    []
  );
  const [dsarRequests, setDsarRequests] = useState<GdprDsarRequestDto[]>([]);
  const [sessions, setSessions] = useState<AdminSessionRowDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [subjectEmail, setSubjectEmail] = useState('');
  const [eraseConfirm, setEraseConfirm] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const loadCompliance = useCallback(async () => {
    setLoading(true);
    try {
      const [sum, ev, nda, dsar, sess] = await Promise.all([
        cmsApiClient.getComplianceSummary(),
        cmsApiClient.listSecurityEvents(),
        cmsApiClient.listNdaRequests(),
        cmsApiClient.listDsarRequests(),
        cmsApiClient.listAdminSessions(),
      ]);
      setSummary(sum);
      setEvents(ev);
      setNdaRequests(nda);
      setDsarRequests(dsar);
      setSessions(sess);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Failed to load SOC 2 & GDPR compliance telemetry'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCompliance();
  }, [loadCompliance]);

  const handleExportSubject = async () => {
    if (!subjectEmail.trim()) {
      toast.error('Enter a data subject email first');
      return;
    }
    setBusyAction(true);
    try {
      const data = await cmsApiClient.exportSubjectData(subjectEmail.trim());
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gdpr-export-${subjectEmail.trim().replace(/[^a-z0-9@._-]/gi, '_')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('GDPR Art. 15/20 JSON export downloaded');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setBusyAction(false);
    }
  };

  const handleEraseSubject = async () => {
    if (!subjectEmail.trim()) {
      toast.error('Enter a data subject email first');
      return;
    }
    if (eraseConfirm.trim() !== 'ERASE SUBJECT DATA') {
      toast.error('Type ERASE SUBJECT DATA to confirm Art. 17 erasure');
      return;
    }
    setBusyAction(true);
    try {
      const res = await cmsApiClient.eraseSubjectData(
        subjectEmail.trim(),
        'ERASE SUBJECT DATA'
      );
      toast.success(
        `Erased ${res.erasedLeadsCount} lead(s) & ${res.erasedNdaCount} NDA(s). Receipt: ${res.receiptHash.slice(0, 12)}…`
      );
      setEraseConfirm('');
      void loadCompliance();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erasure failed');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRevokeOtherSessions = async () => {
    setBusyAction(true);
    try {
      await cmsApiClient.revokeAdminSessions(false);
      toast.success('All other admin sessions revoked');
      void loadCompliance();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to revoke sessions'
      );
    } finally {
      setBusyAction(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-xs text-zinc-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading SOC 2 &amp; GDPR EU Compliance Posture…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#d8ff38]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>SOC 2 Type II Controls &amp; GDPR EU (2016/679)</span>
          </div>
          <h2 className="mt-1 text-xl font-bold text-white">
            Security Posture, DSAR Queue &amp; Audit Readiness
          </h2>
        </div>
        <button
          type="button"
          onClick={() => void loadCompliance()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh Telemetry</span>
        </button>
      </div>

      {summary && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            <MetricBox
              label="24h Security Events"
              value={summary.securityEventsLast24h}
            />
            <MetricBox
              label="24h High Severity"
              value={summary.highSeverityEventsLast24h}
            />
            <MetricBox
              label="Open DSARs"
              value={summary.pendingDsarRequests}
            />
            <MetricBox
              label="Pending NDAs"
              value={summary.pendingNdaRequests}
            />
            <MetricBox
              label="Consent Records"
              value={summary.consentRecordsCount}
            />
            <MetricBox
              label="Active Sessions"
              value={summary.activeAdminSessions}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {summary.controls.map((ctrl) => (
              <div
                key={ctrl.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#d8ff38]">
                    {ctrl.framework} · {ctrl.id}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    {ctrl.status}
                  </span>
                </div>
                <div className="text-sm font-bold text-white">{ctrl.title}</div>
                <p className="text-xs leading-relaxed text-zinc-400">
                  {ctrl.detail}
                </p>
              </div>
            ))}
          </div>
        </>
      )}

      {/* GDPR Art. 15/20 Export & Art. 17 Erasure Tools + Session Hygiene */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <FileCheck2 className="h-4 w-4 text-[#d8ff38]" />
            <span>GDPR Art. 15/20 Export &amp; Art. 17 Right to Erasure</span>
          </div>
          <input
            type="email"
            value={subjectEmail}
            onChange={(e) => setSubjectEmail(e.target.value)}
            placeholder="Data subject email (e.g. user@example.eu)"
            className="min-h-[40px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void handleExportSubject()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-zinc-800 px-3.5 text-xs font-bold text-white hover:bg-zinc-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#d8ff38]" />
              <span>Export Subject JSON (Art. 15/20)</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-zinc-800 pt-3">
            <input
              type="text"
              value={eraseConfirm}
              onChange={(e) => setEraseConfirm(e.target.value)}
              placeholder='Type "ERASE SUBJECT DATA" to confirm'
              className="min-h-[38px] flex-1 rounded-xl border border-rose-500/30 bg-zinc-950 px-3 text-xs text-white"
            />
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void handleEraseSubject()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Erase Subject (Art. 17)</span>
            </button>
          </div>
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <KeyRound className="h-4 w-4 text-[#d8ff38]" />
              <span>Active Admin Sessions ({sessions.length})</span>
            </div>
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void handleRevokeOtherSessions()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5 text-[#d8ff38]" />
              <span>Revoke Other Sessions</span>
            </button>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
              >
                <div className="font-mono text-zinc-300">
                  {s.id.slice(0, 12)}…{' '}
                  {s.isCurrent && (
                    <span className="ml-1 rounded bg-[#d8ff38]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#d8ff38]">
                      CURRENT
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-zinc-500">
                  Expires {new Date(s.expiresAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* DSAR & SOC 2 NDA Queues */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-3">
          <h3 className="text-sm font-bold text-white">
            GDPR DSAR Requests ({dsarRequests.length})
          </h3>
          {dsarRequests.length === 0 ? (
            <p className="text-xs text-zinc-500">No DSAR submissions yet.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {dsarRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">
                      {req.referenceCode} · {req.requestType.toUpperCase()}
                    </span>
                    <select
                      value={req.status}
                      onChange={(e) =>
                        void cmsApiClient
                          .updateDsarRequestStatus(
                            req.id,
                            e.target.value as GdprDsarRequestDto['status']
                          )
                          .then(() => {
                            toast.success('DSAR status updated');
                            void loadCompliance();
                          })
                      }
                      className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-white"
                    >
                      <option value="pending">pending</option>
                      <option value="in_review">in_review</option>
                      <option value="completed">completed</option>
                      <option value="rejected">rejected</option>
                    </select>
                  </div>
                  <div className="text-zinc-400">
                    {req.email} {req.fullName ? `(${req.fullName})` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-3">
          <h3 className="text-sm font-bold text-white">
            SOC 2 / Trust NDA Requests ({ndaRequests.length})
          </h3>
          {ndaRequests.length === 0 ? (
            <p className="text-xs text-zinc-500">No NDA requests submitted yet.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {ndaRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">
                      {req.referenceCode} · {req.organization}
                    </span>
                    <select
                      value={req.status}
                      onChange={(e) =>
                        void cmsApiClient
                          .updateNdaRequestStatus(
                            req.id,
                            e.target.value as ComplianceNdaRequestDto['status']
                          )
                          .then(() => {
                            toast.success('NDA status updated');
                            void loadCompliance();
                          })
                      }
                      className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-white"
                    >
                      <option value="pending">pending</option>
                      <option value="nda_sent">nda_sent</option>
                      <option value="approved">approved</option>
                      <option value="declined">declined</option>
                    </select>
                  </div>
                  <div className="text-zinc-400">
                    {req.fullName} ({req.workEmail}) · Scope: {req.reportScope}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* SOC 2 Security Event Stream */}
      <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <ShieldAlert className="h-4 w-4 text-[#d8ff38]" />
          <span>Security Event Stream (Salted IP Pseudonyms)</span>
        </div>
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                    ev.severity === 'high' || ev.severity === 'critical'
                      ? 'bg-rose-500/20 text-rose-300'
                      : ev.severity === 'warn'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  {ev.severity}
                </span>
                <span className="font-mono text-white">{ev.eventType}</span>
                <span className="text-zinc-500">
                  {ev.method} {ev.path}
                </span>
              </div>
              <div className="font-mono text-[11px] text-zinc-500">
                ip:{ev.actorIpHash || 'anon'} ·{' '}
                {new Date(ev.createdAt).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const MetricBox: React.FC<{ label: string; value: number }> = ({
  label,
  value,
}) => (
  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
      {label}
    </div>
    <div className="mt-1 text-2xl font-bold text-white tabular-nums">
      {value}
    </div>
  </div>
);
