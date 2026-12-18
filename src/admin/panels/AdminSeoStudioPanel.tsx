import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Gauge,
  Globe,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  auditRobotsTxtSafety,
  DEFAULT_SEO_SUITE_SETTINGS,
  type CmsSeo404LogDto,
  type CmsSeoIndexNowLogDto,
  type CmsSeoRedirectDto,
  type CmsSeoRedirectStatusCode,
  type GptxSeoSuiteSettings,
  type InternalLinkSuggestion,
  type SitewideSeoAuditReport,
} from '../../shared/seoSuiteContracts';
import {
  cmsApiClient,
  type ArticleSeoAuditSummaryDto,
} from '../../services/cmsApiClient';

type SeoSubTab =
  | 'global'
  | 'robots'
  | 'redirects'
  | 'audit'
  | 'indexnow';

export const AdminSeoStudioPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<SeoSubTab>('global');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [settings, setSettings] = useState<GptxSeoSuiteSettings>(
    DEFAULT_SEO_SUITE_SETTINGS
  );
  const [robotsDraft, setRobotsDraft] = useState('');
  const [redirects, setRedirects] = useState<CmsSeoRedirectDto[]>([]);
  const [logs404, setLogs404] = useState<CmsSeo404LogDto[]>([]);
  const [articleAudits, setArticleAudits] = useState<
    ArticleSeoAuditSummaryDto[]
  >([]);
  const [sitewideAudit, setSitewideAudit] =
    useState<SitewideSeoAuditReport | null>(null);
  const [indexNowLogs, setIndexNowLogs] = useState<CmsSeoIndexNowLogDto[]>([]);

  const [newSourcePath, setNewSourcePath] = useState('');
  const [newTargetUrl, setNewTargetUrl] = useState('/blog');
  const [newStatusCode, setNewStatusCode] =
    useState<CmsSeoRedirectStatusCode>(301);
  const [newNote, setNewNote] = useState('');

  const [indexNowUrlsText, setIndexNowUrlsText] = useState(
    'https://gptx.vip/\nhttps://gptx.vip/blog'
  );
  const [indexNowDryRun, setIndexNowDryRun] = useState(true);

  const [linkSuggestionsSlug, setLinkSuggestionsSlug] = useState<string | null>(
    null
  );
  const [linkSuggestions, setLinkSuggestions] = useState<
    InternalLinkSuggestion[]
  >([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [suiteRes, redirList, notFoundList, audits, sitewide, inLogs] =
        await Promise.all([
          cmsApiClient.getSeoSuite(),
          cmsApiClient.listSeoRedirects(),
          cmsApiClient.listSeo404Logs(false),
          cmsApiClient.getSeoArticleAudits(),
          cmsApiClient.getSitewideSeoAudit(),
          cmsApiClient.listIndexNowLogs(),
        ]);
      setSettings(suiteRes.settings);
      setRobotsDraft(suiteRes.settings.robotsTxt);
      setRedirects(redirList);
      setLogs404(notFoundList);
      setArticleAudits(audits);
      setSitewideAudit(sitewide);
      setIndexNowLogs(inLogs);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load SEO Studio data'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const liveRobotsWarnings = useMemo(
    () => auditRobotsTxtSafety(robotsDraft),
    [robotsDraft]
  );

  const handleSaveGlobal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await cmsApiClient.saveSeoSuite(settings);
      setSettings(res.settings);
      toast.success('Global SEO Suite settings saved');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save SEO settings'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRobots = async () => {
    setSaving(true);
    try {
      const res = await cmsApiClient.saveRobotsTxt(robotsDraft);
      setRobotsDraft(res.robotsTxt);
      setSettings((prev) => ({ ...prev, robotsTxt: res.robotsTxt }));
      toast.success('robots.txt saved to Cloudflare D1');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save robots.txt'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddRedirect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourcePath.trim()) {
      toast.error('Enter a source path (e.g. /old-post)');
      return;
    }
    try {
      const created = await cmsApiClient.upsertSeoRedirect({
        sourcePath: newSourcePath.trim(),
        targetUrl: newStatusCode === 410 ? '' : newTargetUrl.trim(),
        statusCode: newStatusCode,
        note: newNote.trim(),
      });
      setRedirects((prev) => [
        created,
        ...prev.filter((r) => r.id !== created.id),
      ]);
      setNewSourcePath('');
      setNewNote('');
      toast.success('Redirect rule saved');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to create redirect'
      );
    }
  };

  const handleResolve404 = async (log: CmsSeo404LogDto) => {
    try {
      const res = await cmsApiClient.resolveSeo404(log.id, '/blog', 301);
      setRedirects((prev) => [res.redirect, ...prev]);
      setLogs404((prev) => prev.filter((item) => item.id !== log.id));
      toast.success(`Resolved ${log.path} -> /blog (301)`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to resolve 404 log'
      );
    }
  };

  const handleInspectLinks = async (slug: string) => {
    try {
      const items = await cmsApiClient.suggestInternalLinks(slug);
      setLinkSuggestionsSlug(slug);
      setLinkSuggestions(items);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to fetch link suggestions'
      );
    }
  };

  const handleSubmitIndexNow = async () => {
    const urls = indexNowUrlsText
      .split(/\r?\n/)
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length === 0) {
      toast.error('Enter at least one URL');
      return;
    }
    setSaving(true);
    try {
      const res = await cmsApiClient.submitIndexNowUrls(urls, {
        dryRun: indexNowDryRun,
      });
      if (!res.ok) {
        toast.error(res.error || 'IndexNow submission returned error');
      } else {
        toast.success(
          indexNowDryRun
            ? 'IndexNow dry-run logged cleanly'
            : 'Submitted URLs to IndexNow'
        );
      }
      const logs = await cmsApiClient.listIndexNowLogs();
      setIndexNowLogs(logs);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'IndexNow failed');
    } finally {
      setSaving(false);
    }
  };

  const subTabs: Array<{ id: SeoSubTab; label: string }> = [
    { id: 'global', label: 'Meta & Verification' },
    { id: 'robots', label: 'Robots & Sitemap' },
    { id: 'redirects', label: `Redirects (${redirects.length}) & 404 (${logs404.length})` },
    { id: 'audit', label: `Sitewide Audit (${sitewideAudit?.siteHealthScore ?? '--'})` },
    { id: 'indexnow', label: 'IndexNow' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#d8ff38]">
            <Search className="h-3.5 w-3.5" />
            <span>GPTX.VIP Search &amp; Crawl Controls</span>
          </div>
          <h2 className="mt-1 text-xl font-bold text-white">SEO Settings Studio</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/robots.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            <span>/robots.txt</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            <span>/sitemap.xml</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {subTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`min-h-[40px] rounded-xl px-4 text-xs font-bold transition-colors cursor-pointer ${
              subTab === t.id
                ? 'bg-[#d8ff38] text-black'
                : 'border border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-zinc-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading SEO Studio…
        </div>
      ) : subTab === 'global' ? (
        <form
          onSubmit={handleSaveGlobal}
          className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FieldInput
              label="Site Name"
              value={settings.siteName}
              onChange={(v) => setSettings({ ...settings, siteName: v })}
            />
            <FieldInput
              label="Title Separator"
              value={settings.titleSeparator}
              onChange={(v) => setSettings({ ...settings, titleSeparator: v })}
            />
            <FieldInput
              label="Home Title"
              value={settings.homeTitle}
              onChange={(v) => setSettings({ ...settings, homeTitle: v })}
            />
            <FieldInput
              label="Article Title Template"
              value={settings.articlesTitleTemplate}
              onChange={(v) =>
                setSettings({ ...settings, articlesTitleTemplate: v })
              }
            />
            <FieldInput
              label="Default OG Image URL"
              value={settings.defaultOgImageUrl}
              onChange={(v) =>
                setSettings({ ...settings, defaultOgImageUrl: v })
              }
            />
            <FieldInput
              label="Twitter Handle"
              value={settings.twitterHandle}
              onChange={(v) => setSettings({ ...settings, twitterHandle: v })}
            />
            <FieldInput
              label="Catalog Title Template"
              value={settings.catalogTitleTemplate}
              onChange={(v) =>
                setSettings({ ...settings, catalogTitleTemplate: v })
              }
            />
            <FieldInput
              label="Catalog Default Description"
              value={settings.catalogDefaultDescription}
              onChange={(v) =>
                setSettings({ ...settings, catalogDefaultDescription: v })
              }
            />
          </div>

          <label className="block space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Default Meta Description
            </span>
            <textarea
              rows={2}
              value={settings.homeDescription}
              onChange={(e) =>
                setSettings({ ...settings, homeDescription: e.target.value })
              }
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-xs text-white focus:border-[#d8ff38] focus:outline-none"
            />
          </label>

          <div className="border-t border-zinc-800 pt-4">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#d8ff38]">
              Search Engine &amp; Domain Verification Tags
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FieldInput
                label="Google Search Console"
                value={settings.googleSiteVerification}
                onChange={(v) =>
                  setSettings({ ...settings, googleSiteVerification: v })
                }
              />
              <FieldInput
                label="Bing Webmaster"
                value={settings.bingSiteVerification}
                onChange={(v) =>
                  setSettings({ ...settings, bingSiteVerification: v })
                }
              />
              <FieldInput
                label="Yandex Verification"
                value={settings.yandexVerification}
                onChange={(v) =>
                  setSettings({ ...settings, yandexVerification: v })
                }
              />
              <FieldInput
                label="Pinterest p:domain_verify"
                value={settings.pinterestVerification}
                onChange={(v) =>
                  setSettings({ ...settings, pinterestVerification: v })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-zinc-800 pt-4 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ['sitemapEnabled', 'Dynamic /sitemap.xml'],
                ['sitemapIncludeCatalog', 'Include /catalog Libraries & Prompts'],
                ['sitemapIncludeLegalPages', 'Include Legal & Trust URLs'],
                ['autoRedirectOnSlugChange', 'Auto 301 on Article Slug Change'],
                ['monitor404Enabled', 'Monitor Unknown 404 Hits'],
                ['schemaBreadcrumbsEnabled', 'Inject BreadcrumbList JSON-LD'],
                ['schemaFaqAutoExtract', 'Extract FAQPage JSON-LD'],
              ] as Array<[keyof GptxSeoSuiteSettings, string]>
            ).map(([key, labelText]) => (
              <label
                key={key}
                className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5 text-xs text-zinc-200 cursor-pointer"
              >
                <span>{labelText}</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings[key])}
                  onChange={(e) =>
                    setSettings({ ...settings, [key]: e.target.checked })
                  }
                  className="accent-[#d8ff38]"
                />
              </label>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#d8ff38] px-5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#e5ff6e] disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Save SEO Suite</span>
            </button>
          </div>
        </form>
      ) : subTab === 'robots' ? (
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <FileText className="h-4 w-4 text-[#d8ff38]" />
              <span>Dynamic `/robots.txt` Directives</span>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveRobots()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#d8ff38] px-4 text-xs font-bold text-black hover:bg-[#e5ff6e] cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save robots.txt</span>
            </button>
          </div>
          {liveRobotsWarnings.length > 0 && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200 space-y-1">
              {liveRobotsWarnings.map((w) => (
                <div key={w} className="flex items-center gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}
          <textarea
            rows={12}
            value={robotsDraft}
            onChange={(e) => setRobotsDraft(e.target.value)}
            className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 p-4 font-mono text-xs text-zinc-100 focus:border-[#d8ff38] focus:outline-none"
          />
        </div>
      ) : subTab === 'redirects' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Edge Redirects (301 / 302 / 307 / 410)
            </h3>
            <form onSubmit={handleAddRedirect} className="space-y-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={newSourcePath}
                  onChange={(e) => setNewSourcePath(e.target.value)}
                  placeholder="/old-path"
                  className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                />
                <input
                  type="text"
                  disabled={newStatusCode === 410}
                  value={newTargetUrl}
                  onChange={(e) => setNewTargetUrl(e.target.value)}
                  placeholder="/target-path or https://..."
                  className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white disabled:opacity-40"
                />
                <select
                  value={newStatusCode}
                  onChange={(e) =>
                    setNewStatusCode(
                      Number(e.target.value) as CmsSeoRedirectStatusCode
                    )
                  }
                  className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                >
                  <option value={301}>301 Permanent</option>
                  <option value={302}>302 Found</option>
                  <option value={307}>307 Temporary</option>
                  <option value={410}>410 Gone</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Optional audit note"
                  className="min-h-[40px] flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#d8ff38] px-4 text-xs font-bold text-black cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Rule</span>
                </button>
              </div>
            </form>

            <div className="space-y-2 max-h-96 overflow-y-auto">
              {redirects.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-white">
                      {r.sourcePath}{' '}
                      <span className="text-[#d8ff38]">[{r.statusCode}]</span>{' '}
                      {r.statusCode !== 410 ? `-> ${r.targetUrl}` : ''}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      Hits: {r.hitCount} {r.note ? `· ${r.note}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void cmsApiClient
                        .deleteSeoRedirect(r.id)
                        .then(() =>
                          setRedirects((prev) =>
                            prev.filter((item) => item.id !== r.id)
                          )
                        )
                    }
                    className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                404 Monitor ({logs404.length})
              </h3>
              {logs404.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    void cmsApiClient
                      .clearSeo404Logs()
                      .then(() => setLogs404([]))
                  }
                  className="text-xs text-rose-300 hover:underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>
            {logs404.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-800 p-8 text-center text-xs text-zinc-500">
                No unresolved 404 paths recorded.
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {logs404.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-white truncate">
                        {log.path}
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        Hits: {log.hitCount} · Seen{' '}
                        {new Date(log.lastSeenAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleResolve404(log)}
                      className="rounded-lg bg-zinc-800 px-2.5 py-1 text-[11px] font-semibold text-[#d8ff38] hover:bg-zinc-700 cursor-pointer"
                    >
                      Redirect -&gt; /blog
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : subTab === 'audit' ? (
        <div className="space-y-6">
          {sitewideAudit && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile
                label="Site Health Score"
                value={`${sitewideAudit.siteHealthScore}/100`}
              />
              <StatTile
                label="Published Articles"
                value={sitewideAudit.summary.publishedArticlesCount}
              />
              <StatTile
                label="Orphan Articles"
                value={sitewideAudit.summary.orphanArticlesCount}
              />
              <StatTile
                label="Cannibalized Keywords"
                value={sitewideAudit.summary.cannibalizedKeywordsCount}
              />
            </div>
          )}

          <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Gauge className="h-4 w-4 text-[#d8ff38]" />
              <span>Article SEO Audits &amp; Internal Link Suggester</span>
            </div>
            <div className="space-y-2">
              {articleAudits.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-3.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white">{a.title}</div>
                    <div className="font-mono text-[11px] text-zinc-500">
                      /blog/{a.slug} · {a.status} · Robots: {a.robots}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 font-mono font-bold text-[#d8ff38]">
                      {a.seoScore}/100 ({a.seoAudit.grade})
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleInspectLinks(a.slug)}
                      className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                    >
                      <Link2 className="h-3 w-3" />
                      <span>Suggest Links</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {linkSuggestionsSlug && (
              <div className="mt-4 rounded-2xl border border-[#d8ff38]/30 bg-zinc-950 p-4 space-y-2">
                <div className="text-xs font-bold text-[#d8ff38]">
                  Internal Link Opportunities for `/blog/{linkSuggestionsSlug}`
                </div>
                {linkSuggestions.length === 0 ? (
                  <p className="text-xs text-zinc-400">
                    No unlinked internal target suggestions detected.
                  </p>
                ) : (
                  linkSuggestions.map((s, idx) => (
                    <div
                      key={`${s.targetUrl}-${idx}`}
                      className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-2.5 text-xs"
                    >
                      <span className="font-bold text-white">{s.anchorText}</span>{' '}
                      -&gt;{' '}
                      <code className="text-[#d8ff38]">{s.targetUrl}</code>{' '}
                      <span className="text-zinc-400">({s.targetTitle})</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white">
                IndexNow Instant Crawling Ping
              </h3>
              <p className="font-mono text-xs text-zinc-400">
                Current Key: {settings.indexNowKey || '(none generated yet)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void cmsApiClient.generateIndexNowKey().then((res) => {
                  setSettings(res.settings);
                  toast.success(`Generated key: ${res.indexNowKey}`);
                })
              }
              className="rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 cursor-pointer"
            >
              Generate New Key
            </button>
          </div>

          <textarea
            rows={4}
            value={indexNowUrlsText}
            onChange={(e) => setIndexNowUrlsText(e.target.value)}
            className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs text-white"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={indexNowDryRun}
                onChange={(e) => setIndexNowDryRun(e.target.checked)}
                className="accent-[#d8ff38]"
              />
              <span>Dry Run (Validate &amp; log without external HTTP call)</span>
            </label>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmitIndexNow()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#d8ff38] px-4 text-xs font-bold text-black cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Ping IndexNow</span>
            </button>
          </div>

          <div className="space-y-2 border-t border-zinc-800 pt-4">
            <div className="text-xs font-bold text-zinc-300">
              Recent Pings ({indexNowLogs.length})
            </div>
            {indexNowLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${
                      log.ok ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  />
                  <span className="text-white">
                    {log.urlCount} URLs · HTTP {log.httpStatus}
                  </span>
                  <span className="text-zinc-500">({log.triggerSource})</span>
                </div>
                <span className="font-mono text-[11px] text-zinc-500">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const FieldInput: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => (
  <label className="block space-y-1.5">
    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
      {label}
    </span>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="min-h-[40px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white focus:border-[#d8ff38] focus:outline-none"
    />
  </label>
);

const StatTile: React.FC<{ label: string; value: string | number }> = ({
  label,
  value,
}) => (
  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
      <span>{label}</span>
      <Globe className="h-3.5 w-3.5 text-[#d8ff38]" />
    </div>
    <div className="mt-1.5 text-2xl font-bold text-white tabular-nums">
      {value}
    </div>
  </div>
);
