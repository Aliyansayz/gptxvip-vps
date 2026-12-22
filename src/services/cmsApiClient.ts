import type {
  AdminAuditLogDto,
  AdminAuthMeResponse,
  AdminOverviewStatsDto,
  AdminSessionUser,
  BlogArticleDto,
  BlogArticleInput,
  ContactLeadCreateInput,
  ContactLeadDto,
  ContactLeadUpdateInput,
} from '../shared/cmsContracts';
import type {
  AdminMcpKeyDto,
  CmsPluginManifest,
  CmsPluginSettingsDto,
  HybridWidget,
  McpKeyScope,
  SeoAuditResult,
  SvgVisualComponentResource,
  SvgVisualControlSpec,
} from '../shared/cmsPluginContracts';
import type {
  CmsSeo404LogDto,
  CmsSeoIndexNowLogDto,
  CmsSeoRedirectDto,
  GptxSeoSuiteSettings,
  InternalLinkSuggestion,
  SitewideSeoAuditReport,
} from '../shared/seoSuiteContracts';
import type {
  CatalogSeoAuditSummaryDto,
  CmsMediaAssetDto,
  CmsMediaCollectionDto,
  PromptCatalogItemDto,
  PromptCatalogItemInput,
  PromptCategoryDto,
  PromptCategoryInput,
  PromptPackDto,
  PromptPackInput,
  R2StorageStatsDto,
} from '../shared/mediaAndCatalogContracts';
import type {
  WatermarkCheckReport,
  WatermarkRemovalOptions,
} from '../utils/cms-watermark';

export interface SecurityEventDto {
  id: string;
  eventType: string;
  severity: 'info' | 'warn' | 'high' | 'critical';
  actorUserId: string | null;
  actorRole: string | null;
  actorIpHash: string | null;
  requestId: string | null;
  path: string;
  method: string;
  statusCode: number | null;
  detailsJson: string;
  createdAt: string;
}

export interface ComplianceNdaRequestDto {
  id: string;
  referenceCode: string;
  fullName: string;
  workEmail: string;
  organization: string;
  roleTitle: string;
  organizationType: string;
  reportScope: string;
  notes: string;
  status: 'pending' | 'nda_sent' | 'approved' | 'declined';
  createdAt: string;
  updatedAt: string;
}

export interface GdprDsarRequestDto {
  id: string;
  referenceCode: string;
  requestType: 'access' | 'export' | 'rectification' | 'erasure' | 'restriction';
  email: string;
  fullName: string;
  details: string;
  status: 'pending' | 'in_review' | 'completed' | 'rejected';
  resolutionNotes: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface ComplianceControlDto {
  id: string;
  framework: string;
  title: string;
  status: string;
  detail: string;
}

export interface ComplianceSummaryDto {
  securityEventsTotal: number;
  securityEventsLast24h: number;
  highSeverityEventsLast24h: number;
  pendingNdaRequests: number;
  totalNdaRequests: number;
  pendingDsarRequests: number;
  totalDsarRequests: number;
  consentRecordsCount: number;
  analyticsOptInCount: number;
  activeAdminSessions: number;
  activeMcpKeys: number;
  controls: ComplianceControlDto[];
}

export interface AdminSessionRowDto {
  id: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface ArticleSeoAuditSummaryDto {
  id: string;
  slug: string;
  title: string;
  status: string;
  seoTitle: string | null;
  seoDescription: string | null;
  seoFocusKeyword: string | null;
  seoTags: string[];
  canonicalUrl: string | null;
  robots: string;
  seoScore: number;
  seoAudit: SeoAuditResult;
  updatedAt: string;
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const cmsApiClient = {
  // --- Auth ---
  async getAuthMe(): Promise<AdminAuthMeResponse> {
    const res = await fetch('/api/auth/me', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) {
      return { authenticated: false, user: null };
    }
    return (await res.json()) as AdminAuthMeResponse;
  },

  async loginAdmin(
    email: string,
    accessKey: string
  ): Promise<{ ok: boolean; user?: AdminSessionUser; error?: string }> {
    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, accessKey }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: AdminSessionUser;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        return {
          ok: false,
          error: data.error || `Sign-in failed (${res.status})`,
        };
      }
      return { ok: true, user: data.user };
    } catch {
      return {
        ok: false,
        error:
          'Could not reach the CMS Worker (/api/auth/admin-login). Ensure Wrangler dev is running on port 8787 locally or deployed on Cloudflare.',
      };
    }
  },

  async logoutAdmin(): Promise<void> {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
    }).catch(() => {});
  },

  // --- Public Blog ---
  async listPublicArticles(params?: {
    search?: string;
    category?: string;
    tag?: string;
    featured?: boolean;
  }): Promise<{
    articles: BlogArticleDto[];
    categories: string[];
    tags: string[];
    total: number;
  }> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.category && params.category !== 'all') {
      qs.set('category', params.category);
    }
    if (params?.tag) qs.set('tag', params.tag);
    if (params?.featured) qs.set('featured', 'true');
    const url = qs.toString() ? `/api/blog?${qs.toString()}` : '/api/blog';
    const res = await fetch(url, { credentials: 'same-origin' });
    return parseJson<{
      articles: BlogArticleDto[];
      categories: string[];
      tags: string[];
      total: number;
    }>(res);
  },

  async getPublicArticle(slug: string): Promise<{
    article: BlogArticleDto;
    related: BlogArticleDto[];
    svgComponents?: Record<string, SvgVisualComponentResource>;
    hybridWidgets?: Record<string, HybridWidget>;
    jsonLd?: Record<string, unknown>;
  }> {
    const res = await fetch(`/api/blog/${encodeURIComponent(slug)}`, {
      credentials: 'same-origin',
    });
    return parseJson<{
      article: BlogArticleDto;
      related: BlogArticleDto[];
      svgComponents?: Record<string, SvgVisualComponentResource>;
      hybridWidgets?: Record<string, HybridWidget>;
      jsonLd?: Record<string, unknown>;
    }>(res);
  },

  // --- Public Contact / Lead Capture ---
  async submitLead(
    input: ContactLeadCreateInput
  ): Promise<{ ok: boolean; id?: string; message?: string; error?: string }> {
    const res = await fetch('/api/leads', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      id?: string;
      message?: string;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || `Submission failed (${res.status})`,
      };
    }
    return { ok: true, id: data.id, message: data.message };
  },

  // --- Admin Overview ---
  async getAdminOverview(): Promise<AdminOverviewStatsDto> {
    const res = await fetch('/api/admin/overview', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ overview: AdminOverviewStatsDto }>(res);
    return data.overview;
  },

  // --- Admin Blog ---
  async listAdminArticles(params?: {
    status?: string;
    search?: string;
  }): Promise<BlogArticleDto[]> {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    const url = qs.toString() ? `/api/admin/blog?${qs.toString()}` : '/api/admin/blog';
    const res = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ articles: BlogArticleDto[] }>(res);
    return data.articles;
  },

  async getAdminArticle(id: string): Promise<BlogArticleDto> {
    const res = await fetch(`/api/admin/blog/${encodeURIComponent(id)}`, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ article: BlogArticleDto }>(res);
    return data.article;
  },

  async createArticle(input: BlogArticleInput): Promise<BlogArticleDto> {
    const res = await fetch('/api/admin/blog', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await parseJson<{ article: BlogArticleDto }>(res);
    return data.article;
  },

  async updateArticle(
    id: string,
    patch: Partial<BlogArticleInput>
  ): Promise<BlogArticleDto> {
    const res = await fetch(`/api/admin/blog/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await parseJson<{ article: BlogArticleDto }>(res);
    return data.article;
  },

  async scheduleArticle(id: string, scheduledAt: string): Promise<BlogArticleDto> {
    const res = await fetch(`/api/admin/blog/${encodeURIComponent(id)}/schedule`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scheduledAt }),
    });
    const data = await parseJson<{ article: BlogArticleDto }>(res);
    return data.article;
  },

  async deleteArticle(id: string): Promise<void> {
    const res = await fetch(`/api/admin/blog/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    });
    await parseJson<{ ok: boolean }>(res);
  },

  // --- Admin Leads ---
  async listAdminLeads(params?: {
    status?: string;
    priority?: string;
    sourceVariant?: string;
    search?: string;
  }): Promise<{
    leads: ContactLeadDto[];
    summary: {
      total: number;
      newCount: number;
      contactedCount: number;
      qualifiedCount: number;
      wonCount: number;
    };
  }> {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.priority && params.priority !== 'all') {
      qs.set('priority', params.priority);
    }
    if (params?.sourceVariant && params.sourceVariant !== 'all') {
      qs.set('sourceVariant', params.sourceVariant);
    }
    if (params?.search) qs.set('search', params.search);
    const url = qs.toString()
      ? `/api/admin/leads?${qs.toString()}`
      : '/api/admin/leads';
    const res = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    return parseJson<{
      leads: ContactLeadDto[];
      summary: {
        total: number;
        newCount: number;
        contactedCount: number;
        qualifiedCount: number;
        wonCount: number;
      };
    }>(res);
  },

  async updateLead(
    id: string,
    patch: ContactLeadUpdateInput
  ): Promise<ContactLeadDto> {
    const res = await fetch(`/api/admin/leads/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await parseJson<{ lead: ContactLeadDto }>(res);
    return data.lead;
  },

  async deleteLead(id: string): Promise<void> {
    const res = await fetch(`/api/admin/leads/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    });
    await parseJson<{ ok: boolean }>(res);
  },

  // --- Admin Media Upload (R2) ---
  async uploadImage(file: File): Promise<{ url: string; key: string }> {
    const body = new FormData();
    body.append('file', file);
    const res = await fetch('/api/admin/media/upload', {
      method: 'POST',
      credentials: 'same-origin',
      body,
    });
    return parseJson<{ url: string; key: string }>(res);
  },

  // --- Audit Logs ---
  async listAuditLogs(): Promise<AdminAuditLogDto[]> {
    const res = await fetch('/api/admin/audit-logs', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ logs: AdminAuditLogDto[] }>(res);
    return data.logs;
  },

  // --- MCP Secure Keys ---
  async listMcpKeys(): Promise<AdminMcpKeyDto[]> {
    const res = await fetch('/api/admin/mcp-keys', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ keys: AdminMcpKeyDto[] }>(res);
    return data.keys;
  },

  async createMcpKey(input: {
    label: string;
    scopes: McpKeyScope[];
    expiresAt?: string | null;
  }): Promise<{ secureStringId: string; key: AdminMcpKeyDto }> {
    const res = await fetch('/api/admin/mcp-keys', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return parseJson<{ secureStringId: string; key: AdminMcpKeyDto }>(res);
  },

  async setMcpKeyActive(keyId: string, isActive: boolean): Promise<AdminMcpKeyDto> {
    const res = await fetch(
      `/api/admin/mcp-keys/${encodeURIComponent(keyId)}`,
      {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      }
    );
    const data = await parseJson<{ key: AdminMcpKeyDto }>(res);
    return data.key;
  },

  async deleteMcpKey(keyId: string): Promise<void> {
    const res = await fetch(
      `/api/admin/mcp-keys/${encodeURIComponent(keyId)}`,
      {
        method: 'DELETE',
        credentials: 'same-origin',
      }
    );
    await parseJson<{ ok: boolean }>(res);
  },

  // --- Universal Plugin Settings ---
  async listPluginSettings(): Promise<CmsPluginSettingsDto[]> {
    const res = await fetch('/api/admin/plugins/settings', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ plugins: CmsPluginSettingsDto[] }>(res);
    return data.plugins;
  },

  async savePluginSettings(
    pluginName: string,
    payload: {
      enabled?: boolean;
      settings?: Record<string, unknown>;
      merge?: boolean;
      displayName?: string;
      description?: string;
    }
  ): Promise<CmsPluginSettingsDto> {
    const res = await fetch(
      `/api/admin/plugins/${encodeURIComponent(pluginName)}/settings`,
      {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    const data = await parseJson<{ plugin: CmsPluginSettingsDto }>(res);
    return data.plugin;
  },

  async resetPluginSettings(pluginName: string): Promise<CmsPluginSettingsDto | null> {
    const res = await fetch(
      `/api/admin/plugins/${encodeURIComponent(pluginName)}/settings`,
      {
        method: 'DELETE',
        credentials: 'same-origin',
      }
    );
    const data = await parseJson<{ plugin: CmsPluginSettingsDto | null }>(res);
    return data.plugin;
  },

  // --- Interactive SVG Visuals ---
  async listSvgComponents(params?: {
    plugin?: string;
    category?: string;
    search?: string;
  }): Promise<{
    plugins: Array<CmsPluginManifest & { resourceCount: number }>;
    components: SvgVisualComponentResource[];
  }> {
    const qs = new URLSearchParams();
    if (params?.plugin) qs.set('plugin', params.plugin);
    if (params?.category) qs.set('category', params.category);
    if (params?.search) qs.set('search', params.search);
    const url = qs.toString()
      ? `/api/admin/plugins/svg-components?${qs.toString()}`
      : '/api/admin/plugins/svg-components';
    const res = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    return parseJson<{
      plugins: Array<CmsPluginManifest & { resourceCount: number }>;
      components: SvgVisualComponentResource[];
    }>(res);
  },

  async upsertSvgComponent(input: {
    pluginName: string;
    componentId: string;
    title: string;
    description?: string;
    category?: string;
    viewBox?: string;
    svgTemplate: string;
    controls?: SvgVisualControlSpec[];
    caption?: string;
    tags?: string[];
  }): Promise<SvgVisualComponentResource> {
    const res = await fetch('/api/admin/plugins/svg-components', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await parseJson<{ component: SvgVisualComponentResource }>(res);
    return data.component;
  },

  async deleteSvgComponent(componentId: string): Promise<void> {
    const res = await fetch(
      `/api/admin/plugins/svg-components/${encodeURIComponent(componentId)}`,
      {
        method: 'DELETE',
        credentials: 'same-origin',
      }
    );
    await parseJson<{ ok: boolean }>(res);
  },

  // --- Hybrid Widget Warehouse ---
  async listHybridWidgets(params?: {
    category?: string;
    search?: string;
  }): Promise<HybridWidget[]> {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.search) qs.set('search', params.search);
    const url = qs.toString()
      ? `/api/admin/hybrid-widgets?${qs.toString()}`
      : '/api/admin/hybrid-widgets';
    const res = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ widgets: HybridWidget[] }>(res);
    return data.widgets;
  },

  async upsertHybridWidget(input: {
    widgetId: string;
    name: string;
    description?: string;
    category?: string;
    htmlMarkup: string;
    defaultValues?: Record<string, string>;
    usageContext?: string;
    tags?: string[];
  }): Promise<HybridWidget> {
    const res = await fetch('/api/admin/hybrid-widgets', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await parseJson<{ widget: HybridWidget }>(res);
    return data.widget;
  },

  async createEducationalWidget(input: Record<string, unknown>): Promise<HybridWidget> {
    const res = await fetch('/api/admin/hybrid-widgets/educational', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await parseJson<{ widget: HybridWidget }>(res);
    return data.widget;
  },

  async deleteHybridWidget(idOrWidgetId: string): Promise<void> {
    const res = await fetch(
      `/api/admin/hybrid-widgets/${encodeURIComponent(idOrWidgetId)}`,
      {
        method: 'DELETE',
        credentials: 'same-origin',
      }
    );
    await parseJson<{ ok: boolean }>(res);
  },

  // --- SEO Suite ---
  async getSeoSuite(): Promise<{
    settings: GptxSeoSuiteSettings;
    robotsWarnings: string[];
  }> {
    const res = await fetch('/api/admin/seo/suite', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    return parseJson<{
      settings: GptxSeoSuiteSettings;
      robotsWarnings: string[];
    }>(res);
  },

  async saveSeoSuite(
    patch: Partial<GptxSeoSuiteSettings>
  ): Promise<{ settings: GptxSeoSuiteSettings; robotsWarnings: string[] }> {
    const res = await fetch('/api/admin/seo/suite', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    return parseJson<{
      settings: GptxSeoSuiteSettings;
      robotsWarnings: string[];
    }>(res);
  },

  async saveRobotsTxt(robotsTxt: string): Promise<{
    robotsTxt: string;
    warnings: string[];
  }> {
    const res = await fetch('/api/admin/seo/robots', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ robotsTxt }),
    });
    return parseJson<{ robotsTxt: string; warnings: string[] }>(res);
  },

  async listSeoRedirects(search?: string): Promise<CmsSeoRedirectDto[]> {
    const url = search
      ? `/api/admin/seo/redirects?search=${encodeURIComponent(search)}`
      : '/api/admin/seo/redirects';
    const res = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ redirects: CmsSeoRedirectDto[] }>(res);
    return data.redirects;
  },

  async upsertSeoRedirect(input: {
    id?: string;
    sourcePath: string;
    targetUrl?: string;
    statusCode?: number;
    matchType?: 'exact' | 'prefix';
    enabled?: boolean;
    note?: string;
  }): Promise<CmsSeoRedirectDto> {
    const res = await fetch('/api/admin/seo/redirects', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await parseJson<{ redirect: CmsSeoRedirectDto }>(res);
    return data.redirect;
  },

  async deleteSeoRedirect(id: string): Promise<void> {
    const res = await fetch(
      `/api/admin/seo/redirects/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        credentials: 'same-origin',
      }
    );
    await parseJson<{ ok: boolean }>(res);
  },

  async listSeo404Logs(includeResolved = false): Promise<CmsSeo404LogDto[]> {
    const res = await fetch(
      `/api/admin/seo/404-logs?includeResolved=${includeResolved ? 'true' : 'false'}`,
      {
        credentials: 'same-origin',
        cache: 'no-store',
      }
    );
    const data = await parseJson<{ logs: CmsSeo404LogDto[] }>(res);
    return data.logs;
  },

  async resolveSeo404(
    id: string,
    targetUrl: string,
    statusCode = 301
  ): Promise<{ redirect: CmsSeoRedirectDto }> {
    const res = await fetch(
      `/api/admin/seo/404-logs/${encodeURIComponent(id)}/resolve`,
      {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUrl, statusCode }),
      }
    );
    return parseJson<{ redirect: CmsSeoRedirectDto }>(res);
  },

  async clearSeo404Logs(id?: string): Promise<void> {
    const url = id
      ? `/api/admin/seo/404-logs/${encodeURIComponent(id)}`
      : '/api/admin/seo/404-logs';
    const res = await fetch(url, {
      method: 'DELETE',
      credentials: 'same-origin',
    });
    await parseJson<{ ok: boolean }>(res);
  },

  async getSeoArticleAudits(): Promise<ArticleSeoAuditSummaryDto[]> {
    const res = await fetch('/api/admin/seo/audit', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ articles: ArticleSeoAuditSummaryDto[] }>(res);
    return data.articles;
  },

  async getSitewideSeoAudit(): Promise<SitewideSeoAuditReport> {
    const res = await fetch('/api/admin/seo/sitewide-audit', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ report: SitewideSeoAuditReport }>(res);
    return data.report;
  },

  async suggestInternalLinks(idOrSlug: string): Promise<InternalLinkSuggestion[]> {
    const res = await fetch(
      `/api/admin/seo/internal-links/${encodeURIComponent(idOrSlug)}`,
      {
        credentials: 'same-origin',
        cache: 'no-store',
      }
    );
    const data = await parseJson<{ suggestions: InternalLinkSuggestion[] }>(res);
    return data.suggestions;
  },

  async generateIndexNowKey(): Promise<{
    indexNowKey: string;
    settings: GptxSeoSuiteSettings;
  }> {
    const res = await fetch('/api/admin/seo/indexnow/generate-key', {
      method: 'POST',
      credentials: 'same-origin',
    });
    return parseJson<{
      indexNowKey: string;
      settings: GptxSeoSuiteSettings;
    }>(res);
  },

  async submitIndexNowUrls(
    urls: string[],
    options?: { dryRun?: boolean; force?: boolean }
  ): Promise<{
    ok: boolean;
    error?: string;
    log?: CmsSeoIndexNowLogDto;
  }> {
    const res = await fetch('/api/admin/seo/indexnow/submit', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ urls, ...options }),
    });
    return (await res.json()) as {
      ok: boolean;
      error?: string;
      log?: CmsSeoIndexNowLogDto;
    };
  },

  async listIndexNowLogs(): Promise<CmsSeoIndexNowLogDto[]> {
    const res = await fetch('/api/admin/seo/indexnow/logs', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ logs: CmsSeoIndexNowLogDto[] }>(res);
    return data.logs;
  },

  // --- SOC 2 & GDPR EU Compliance ---
  async getComplianceSummary(): Promise<ComplianceSummaryDto> {
    const res = await fetch('/api/admin/compliance/summary', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ summary: ComplianceSummaryDto }>(res);
    return data.summary;
  },

  async listSecurityEvents(): Promise<SecurityEventDto[]> {
    const res = await fetch('/api/admin/security-events', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ events: SecurityEventDto[] }>(res);
    return data.events;
  },

  async listNdaRequests(): Promise<ComplianceNdaRequestDto[]> {
    const res = await fetch('/api/admin/nda-requests', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ requests: ComplianceNdaRequestDto[] }>(res);
    return data.requests;
  },

  async updateNdaRequestStatus(
    requestId: string,
    status: ComplianceNdaRequestDto['status']
  ): Promise<void> {
    const res = await fetch(
      `/api/admin/nda-requests/${encodeURIComponent(requestId)}`,
      {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }
    );
    await parseJson<{ ok: boolean }>(res);
  },

  async listDsarRequests(): Promise<GdprDsarRequestDto[]> {
    const res = await fetch('/api/admin/compliance/dsar-requests', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ requests: GdprDsarRequestDto[] }>(res);
    return data.requests;
  },

  async updateDsarRequestStatus(
    requestId: string,
    status: GdprDsarRequestDto['status'],
    resolutionNotes?: string
  ): Promise<void> {
    const res = await fetch(
      `/api/admin/compliance/dsar-requests/${encodeURIComponent(requestId)}`,
      {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, resolutionNotes }),
      }
    );
    await parseJson<{ ok: boolean }>(res);
  },

  async exportSubjectData(email: string): Promise<Record<string, unknown>> {
    const res = await fetch(
      `/api/admin/compliance/lead-export?email=${encodeURIComponent(email)}`,
      {
        credentials: 'same-origin',
        cache: 'no-store',
      }
    );
    return parseJson<Record<string, unknown>>(res);
  },

  async eraseSubjectData(
    email: string,
    confirmPhrase: 'ERASE SUBJECT DATA'
  ): Promise<{
    erased: boolean;
    receiptHash: string;
    erasedLeadsCount: number;
    erasedNdaCount: number;
  }> {
    const res = await fetch('/api/admin/compliance/lead-erase', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, confirmPhrase }),
    });
    return parseJson<{
      erased: boolean;
      receiptHash: string;
      erasedLeadsCount: number;
      erasedNdaCount: number;
    }>(res);
  },

  async listAdminSessions(): Promise<AdminSessionRowDto[]> {
    const res = await fetch('/api/admin/sessions', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ sessions: AdminSessionRowDto[] }>(res);
    return data.sessions;
  },

  async revokeAdminSessions(includeCurrent = false): Promise<{
    ok: boolean;
    revokedCurrent: boolean;
  }> {
    const res = await fetch('/api/admin/sessions/revoke-all', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ includeCurrent }),
    });
    return parseJson<{ ok: boolean; revokedCurrent: boolean }>(res);
  },

  // --- Public Compliance Submissions ---
  async submitSoc2NdaRequest(input: {
    fullName: string;
    workEmail: string;
    organization: string;
    roleTitle?: string;
    organizationType?: string;
    reportScope?: string;
    notes?: string;
    ndaAccepted: true;
  }): Promise<{
    ok: boolean;
    referenceCode: string;
    message: string;
  }> {
    const res = await fetch('/api/compliance/soc2-nda-request', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return parseJson<{
      ok: boolean;
      referenceCode: string;
      message: string;
    }>(res);
  },

  async submitGdprDsarRequest(input: {
    requestType: 'access' | 'export' | 'rectification' | 'erasure' | 'restriction';
    email: string;
    fullName?: string;
    details?: string;
  }): Promise<{
    ok: boolean;
    referenceCode: string;
    message: string;
  }> {
    const res = await fetch('/api/compliance/dsar-request', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return parseJson<{
      ok: boolean;
      referenceCode: string;
      message: string;
    }>(res);
  },

  // --- Cloudflare R2 Media Gallery & Collections ---
  async listMediaCollections(): Promise<{
    collections: CmsMediaCollectionDto[];
    uncategorizedCount: number;
  }> {
    const res = await fetch('/api/admin/media-collections', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    return parseJson<{
      collections: CmsMediaCollectionDto[];
      uncategorizedCount: number;
    }>(res);
  },

  async createMediaCollection(input: {
    name: string;
    slug?: string;
    description?: string;
    color?: string;
  }): Promise<CmsMediaCollectionDto> {
    const res = await fetch('/api/admin/media-collections', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await parseJson<{ collection: CmsMediaCollectionDto }>(res);
    return data.collection;
  },

  async deleteMediaCollection(idOrSlug: string): Promise<void> {
    const res = await fetch(
      `/api/admin/media-collections/${encodeURIComponent(idOrSlug)}`,
      { method: 'DELETE', credentials: 'same-origin' }
    );
    await parseJson<{ ok: boolean }>(res);
  },

  async listMediaGallery(params?: {
    search?: string;
    collectionId?: string;
  }): Promise<{ assets: CmsMediaAssetDto[]; stats: R2StorageStatsDto }> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.collectionId) qs.set('collectionId', params.collectionId);
    const url = qs.toString()
      ? `/api/admin/media-gallery?${qs.toString()}`
      : '/api/admin/media-gallery';
    const res = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    return parseJson<{ assets: CmsMediaAssetDto[]; stats: R2StorageStatsDto }>(res);
  },

  async uploadMediaGalleryForm(formData: FormData): Promise<{
    asset: CmsMediaAssetDto;
    watermarkReport: WatermarkCheckReport | null;
  }> {
    const res = await fetch('/api/admin/media-gallery', {
      method: 'POST',
      credentials: 'same-origin',
      body: formData,
    });
    return parseJson<{
      asset: CmsMediaAssetDto;
      watermarkReport: WatermarkCheckReport | null;
    }>(res);
  },

  async uploadMediaGalleryRemote(input: {
    sourceUrl: string;
    filename: string;
    altText?: string;
    caption?: string;
    tags?: string[];
    collectionId?: string | null;
  }): Promise<{
    asset: CmsMediaAssetDto;
    watermarkReport: WatermarkCheckReport | null;
  }> {
    const res = await fetch('/api/admin/media-gallery', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return parseJson<{
      asset: CmsMediaAssetDto;
      watermarkReport: WatermarkCheckReport | null;
    }>(res);
  },

  async replaceMediaGalleryBytes(
    id: string,
    formData: FormData
  ): Promise<{
    asset: CmsMediaAssetDto;
    watermarkReport: WatermarkCheckReport | null;
  }> {
    const res = await fetch(
      `/api/admin/media-gallery/${encodeURIComponent(id)}/replace-bytes`,
      {
        method: 'PUT',
        credentials: 'same-origin',
        body: formData,
      }
    );
    return parseJson<{
      asset: CmsMediaAssetDto;
      watermarkReport: WatermarkCheckReport | null;
    }>(res);
  },

  async cleanSingleGalleryWatermark(
    id: string,
    options?: WatermarkRemovalOptions
  ): Promise<{ asset: CmsMediaAssetDto; report: WatermarkCheckReport }> {
    const res = await fetch(
      `/api/admin/media-gallery/${encodeURIComponent(id)}/watermark-clean`,
      {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(options ?? {}),
      }
    );
    return parseJson<{ asset: CmsMediaAssetDto; report: WatermarkCheckReport }>(
      res
    );
  },

  async scanAndCleanGalleryWatermarks(
    options?: WatermarkRemovalOptions & { limit?: number }
  ): Promise<{
    scannedCount: number;
    watermarkedCount: number;
    replacedCount: number;
  }> {
    const res = await fetch('/api/admin/media-gallery/watermark-scan', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options ?? {}),
    });
    return parseJson<{
      scannedCount: number;
      watermarkedCount: number;
      replacedCount: number;
    }>(res);
  },

  async updateMediaGalleryAsset(
    id: string,
    patch: {
      altText?: string;
      caption?: string;
      tags?: string[];
      collectionId?: string | null;
    }
  ): Promise<CmsMediaAssetDto> {
    const res = await fetch(
      `/api/admin/media-gallery/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }
    );
    const data = await parseJson<{ asset: CmsMediaAssetDto }>(res);
    return data.asset;
  },

  async deleteMediaGalleryAsset(id: string): Promise<void> {
    const res = await fetch(
      `/api/admin/media-gallery/${encodeURIComponent(id)}`,
      { method: 'DELETE', credentials: 'same-origin' }
    );
    await parseJson<{ ok: boolean }>(res);
  },

  // --- Prompt Catalog (/catalog) Admin & Public ---
  async listAdminPromptCategories(search?: string): Promise<PromptCategoryDto[]> {
    const url = search
      ? `/api/admin/catalog/categories?search=${encodeURIComponent(search)}`
      : '/api/admin/catalog/categories';
    const res = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ categories: PromptCategoryDto[] }>(res);
    return data.categories;
  },

  async createPromptCategory(
    input: PromptCategoryInput
  ): Promise<PromptCategoryDto> {
    const res = await fetch('/api/admin/catalog/categories', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await parseJson<{ category: PromptCategoryDto }>(res);
    return data.category;
  },

  async updatePromptCategory(
    idOrSlug: string,
    patch: Partial<PromptCategoryInput>
  ): Promise<PromptCategoryDto> {
    const res = await fetch(
      `/api/admin/catalog/categories/${encodeURIComponent(idOrSlug)}`,
      {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }
    );
    const data = await parseJson<{ category: PromptCategoryDto }>(res);
    return data.category;
  },

  async deletePromptCategory(idOrSlug: string): Promise<void> {
    const res = await fetch(
      `/api/admin/catalog/categories/${encodeURIComponent(idOrSlug)}`,
      { method: 'DELETE', credentials: 'same-origin' }
    );
    await parseJson<{ ok: boolean }>(res);
  },

  async listAdminCatalogPrompts(params?: {
    category?: string;
    model?: string;
    search?: string;
  }): Promise<PromptCatalogItemDto[]> {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.model) qs.set('model', params.model);
    if (params?.search) qs.set('search', params.search);
    const url = qs.toString()
      ? `/api/admin/catalog/prompts?${qs.toString()}`
      : '/api/admin/catalog/prompts';
    const res = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ prompts: PromptCatalogItemDto[] }>(res);
    return data.prompts;
  },

  async createCatalogPrompt(
    input: PromptCatalogItemInput
  ): Promise<PromptCatalogItemDto> {
    const res = await fetch('/api/admin/catalog/prompts', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await parseJson<{ prompt: PromptCatalogItemDto }>(res);
    return data.prompt;
  },

  async updateCatalogPrompt(
    idOrSlug: string,
    patch: Partial<PromptCatalogItemInput>
  ): Promise<PromptCatalogItemDto> {
    const res = await fetch(
      `/api/admin/catalog/prompts/${encodeURIComponent(idOrSlug)}`,
      {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }
    );
    const data = await parseJson<{ prompt: PromptCatalogItemDto }>(res);
    return data.prompt;
  },

  async deleteCatalogPrompt(idOrSlug: string): Promise<void> {
    const res = await fetch(
      `/api/admin/catalog/prompts/${encodeURIComponent(idOrSlug)}`,
      { method: 'DELETE', credentials: 'same-origin' }
    );
    await parseJson<{ ok: boolean }>(res);
  },

  async listAdminPromptPacks(search?: string): Promise<PromptPackDto[]> {
    const url = search
      ? `/api/admin/catalog/packs?search=${encodeURIComponent(search)}`
      : '/api/admin/catalog/packs';
    const res = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ packs: PromptPackDto[] }>(res);
    return data.packs;
  },

  async createPromptPack(input: PromptPackInput): Promise<PromptPackDto> {
    const res = await fetch('/api/admin/catalog/packs', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await parseJson<{ pack: PromptPackDto }>(res);
    return data.pack;
  },

  async updatePromptPack(
    idOrSlug: string,
    patch: Partial<PromptPackInput>
  ): Promise<PromptPackDto> {
    const res = await fetch(
      `/api/admin/catalog/packs/${encodeURIComponent(idOrSlug)}`,
      {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }
    );
    const data = await parseJson<{ pack: PromptPackDto }>(res);
    return data.pack;
  },

  async deletePromptPack(idOrSlug: string): Promise<void> {
    const res = await fetch(
      `/api/admin/catalog/packs/${encodeURIComponent(idOrSlug)}`,
      { method: 'DELETE', credentials: 'same-origin' }
    );
    await parseJson<{ ok: boolean }>(res);
  },

  async seedPromptCatalogMockup(): Promise<{
    seeded: boolean;
    categoriesCreated: number;
    promptsCreated: number;
    packsCreated: number;
  }> {
    const res = await fetch('/api/admin/catalog/seed-mockup', {
      method: 'POST',
      credentials: 'same-origin',
    });
    return parseJson<{
      seeded: boolean;
      categoriesCreated: number;
      promptsCreated: number;
      packsCreated: number;
    }>(res);
  },

  async getCatalogSeoAudit(): Promise<CatalogSeoAuditSummaryDto> {
    const res = await fetch('/api/admin/catalog/seo-audit', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await parseJson<{ report: CatalogSeoAuditSummaryDto }>(res);
    return data.report;
  },

  async getPublicCatalog(params?: {
    search?: string;
    model?: string;
    category?: string;
  }): Promise<{
    categories: PromptCategoryDto[];
    prompts: PromptCatalogItemDto[];
    seo: {
      title: string;
      description: string;
      canonicalUrl: string;
      robots?: string;
      keywords?: string[];
      imageUrl?: string | null;
    };
    jsonLd: Record<string, unknown>;
  }> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.model) qs.set('model', params.model);
    if (params?.category) qs.set('category', params.category);
    const url = qs.toString() ? `/api/catalog?${qs.toString()}` : '/api/catalog';
    const res = await fetch(url, { credentials: 'same-origin' });
    return parseJson<{
      categories: PromptCategoryDto[];
      prompts: PromptCatalogItemDto[];
      seo: {
        title: string;
        description: string;
        canonicalUrl: string;
        robots?: string;
        keywords?: string[];
        imageUrl?: string | null;
      };
      jsonLd: Record<string, unknown>;
    }>(res);
  },

  async getPublicCatalogCategory(slug: string): Promise<{
    category: PromptCategoryDto;
    prompts: PromptCatalogItemDto[];
    seo: {
      title: string;
      description: string;
      canonicalUrl: string;
      robots: string;
      keywords?: string[];
      imageUrl?: string | null;
    };
    jsonLd: Record<string, unknown>;
  }> {
    const res = await fetch(
      `/api/catalog/categories/${encodeURIComponent(slug)}`,
      { credentials: 'same-origin' }
    );
    return parseJson<{
      category: PromptCategoryDto;
      prompts: PromptCatalogItemDto[];
      seo: {
        title: string;
        description: string;
        canonicalUrl: string;
        robots: string;
        keywords?: string[];
        imageUrl?: string | null;
      };
      jsonLd: Record<string, unknown>;
    }>(res);
  },

  async getPublicCatalogModelHubs(): Promise<{
    models: Array<{
      slug: string;
      name: string;
      summary: string;
      promptCount: number;
      hubUrl: string;
    }>;
  }> {
    const res = await fetch('/api/catalog/models', {
      credentials: 'same-origin',
    });
    return parseJson<{
      models: Array<{
        slug: string;
        name: string;
        summary: string;
        promptCount: number;
        hubUrl: string;
      }>;
    }>(res);
  },

  async getPublicCatalogModelHub(slug: string): Promise<{
    model: {
      slug: string;
      name: string;
      summary: string;
      intro: string;
      accentColor: string;
    };
    prompts: PromptCatalogItemDto[];
    seo: {
      title: string;
      description: string;
      canonicalUrl: string;
      robots: string;
      keywords?: string[];
      imageUrl?: string | null;
    };
    jsonLd: Record<string, unknown>;
  }> {
    const res = await fetch(
      `/api/catalog/models/${encodeURIComponent(slug)}`,
      { credentials: 'same-origin' }
    );
    return parseJson<{
      model: {
        slug: string;
        name: string;
        summary: string;
        intro: string;
        accentColor: string;
      };
      prompts: PromptCatalogItemDto[];
      seo: {
        title: string;
        description: string;
        canonicalUrl: string;
        robots: string;
        keywords?: string[];
        imageUrl?: string | null;
      };
      jsonLd: Record<string, unknown>;
    }>(res);
  },

  async getPublicCatalogPrompt(slug: string): Promise<{
    prompt: PromptCatalogItemDto;
    category: PromptCategoryDto;
    related: PromptCatalogItemDto[];
    seo?: {
      title: string;
      description: string;
      canonicalUrl: string;
      robots: string;
      keywords?: string[];
      imageUrl?: string | null;
    };
    jsonLd: Record<string, unknown>;
  }> {
    const res = await fetch(
      `/api/catalog/prompts/${encodeURIComponent(slug)}`,
      { credentials: 'same-origin' }
    );
    return parseJson<{
      prompt: PromptCatalogItemDto;
      category: PromptCategoryDto;
      related: PromptCatalogItemDto[];
      seo?: {
        title: string;
        description: string;
        canonicalUrl: string;
        robots: string;
        keywords?: string[];
        imageUrl?: string | null;
      };
      jsonLd: Record<string, unknown>;
    }>(res);
  },

  async getPublicCatalogPacks(): Promise<PromptPackDto[]> {
    const res = await fetch('/api/catalog/packs', {
      credentials: 'same-origin',
    });
    const data = await parseJson<{ packs: PromptPackDto[] }>(res);
    return data.packs;
  },

  async getPublicCatalogPack(slug: string): Promise<{
    pack: PromptPackDto;
    prompts: PromptCatalogItemDto[];
  }> {
    const res = await fetch(
      `/api/catalog/packs/${encodeURIComponent(slug)}`,
      { credentials: 'same-origin' }
    );
    return parseJson<{
      pack: PromptPackDto;
      prompts: PromptCatalogItemDto[];
    }>(res);
  },

  async trackPromptCopy(slug: string): Promise<{ copyCount: number }> {
    const res = await fetch(
      `/api/catalog/prompts/${encodeURIComponent(slug)}/copy`,
      { method: 'POST', credentials: 'same-origin' }
    );
    return parseJson<{ copyCount: number }>(res);
  },
};
