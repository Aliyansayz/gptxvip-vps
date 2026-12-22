import { Hono } from 'hono';
import type { CmsWorkerEnv, CmsWorkerVariables } from './env';
import { attachAdminSession, createAdminAuthRoutes } from './auth/adminAuth';
import { createPublicBlogRoutes } from './routes/blogRoutes';
import { createPublicCatalogRoutes } from './routes/catalogRoutes';
import { createCatalogSeoRoutes } from './routes/catalogSeoRoutes';
import { createBlogSeoRoutes } from './routes/blogSeoRoutes';
import { createPublicLeadRoutes } from './routes/leadRoutes';
import { createAdminRoutes } from './routes/adminRoutes';
import { createMediaRoutes } from './routes/mediaRoutes';
import { createComplianceRoutes } from './routes/complianceRoutes';
import {
  createPluginDirectoryRoutes,
  createPublicPluginApiRoutes,
} from './routes/publicPluginRoutes';
import { createMcpServerRoutes } from './routes/mcpServerRoutes';
import { promoteDueScheduledArticles } from './services/svgAndMcpService';
import {
  buildDynamicSitemapXml,
  getSeoSuiteSettings,
  matchSeoRedirect,
  record404Hit,
} from './services/seoSuiteService';
import { isValidIndexNowKey } from '../../shared/seoSuiteContracts';
import {
  bodySizeLimitMiddleware,
  csrfOriginGuardMiddleware,
  requestCorrelationMiddleware,
  securityHeadersMiddleware,
} from './middleware/securityHeaders';
import {
  createRateLimitMiddleware,
  RATE_LIMIT_TIERS,
} from './middleware/rateLimiter';
import { recordSecurityAuditEvent } from './security/auditLogger';

export function createCmsApp() {
  const app = new Hono<{
    Bindings: CmsWorkerEnv;
    Variables: CmsWorkerVariables;
  }>();

  // Global correlation ID & defense-in-depth security headers (SOC 2 CC6 & CC7)
  app.use('*', requestCorrelationMiddleware);
  app.use('*', securityHeadersMiddleware);

  // Search engine governance on API, auth, and MCP routes
  app.use('/api/*', async (c, next) => {
    await next();
    c.header('X-Robots-Tag', 'noindex, nofollow');
  });
  app.use('/mcp', async (c, next) => {
    await next();
    c.header('X-Robots-Tag', 'noindex, nofollow');
  });
  app.use('/mcp/*', async (c, next) => {
    await next();
    c.header('X-Robots-Tag', 'noindex, nofollow');
  });

  // Payload size & CSRF Origin/Referer/Sec-Fetch-Site guards on mutating requests
  app.use('/api/*', bodySizeLimitMiddleware);
  app.use('/api/*', csrfOriginGuardMiddleware);
  app.use('/mcp', bodySizeLimitMiddleware);
  app.use('/mcp', csrfOriginGuardMiddleware);
  app.use('/mcp/*', bodySizeLimitMiddleware);
  app.use('/mcp/*', csrfOriginGuardMiddleware);

  // Attach authenticated admin session before user-aware rate limits & routes
  app.use('/api/*', attachAdminSession);

  // Tiered cybersecurity rate limits (D1-backed distributed counters)
  app.use('/api/auth/admin-login', createRateLimitMiddleware(RATE_LIMIT_TIERS.adminLogin));
  app.use('/api/leads', createRateLimitMiddleware(RATE_LIMIT_TIERS.leadSubmit));
  app.use('/api/compliance/soc2-nda', createRateLimitMiddleware(RATE_LIMIT_TIERS.ndaRequest));
  app.use('/api/compliance/gdpr/export', createRateLimitMiddleware(RATE_LIMIT_TIERS.gdprExport));
  app.use('/api/compliance/gdpr/delete', createRateLimitMiddleware(RATE_LIMIT_TIERS.gdprDelete));
  app.use('/api/compliance/gdpr/*', createRateLimitMiddleware(RATE_LIMIT_TIERS.gdprRequest));
  app.use('/api/mcp', createRateLimitMiddleware(RATE_LIMIT_TIERS.mcpApi));
  app.use('/mcp', createRateLimitMiddleware(RATE_LIMIT_TIERS.mcpApi));
  app.use('/api/*', createRateLimitMiddleware(RATE_LIMIT_TIERS.apiGlobal));

  app.get('/api/health', (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json({
      ok: true,
      service: 'gptxvip-vps',
      environment: c.env?.ENVIRONMENT ?? 'development',
      hasD1: Boolean(c.env?.DB),
      hasR2: Boolean(c.env?.BUCKET),
      adminAuthConfigured: Boolean(
        c.env?.ADMIN_ACCESS_KEY?.trim() &&
          (c.env?.ADMIN_LOGIN_EMAIL?.trim() ||
            c.env?.ADMIN_BOOTSTRAP_EMAILS?.trim())
      ),
      timestamp: new Date().toISOString(),
    });
  });

  // Dynamic robots.txt & sitemap.xml & IndexNow verification file
  app.get('/robots.txt', async (c) => {
    const settings = await getSeoSuiteSettings(c.env?.DB);
    c.header('Content-Type', 'text/plain; charset=utf-8');
    c.header('Cache-Control', 'public, max-age=300');
    return c.text(settings.robotsTxt);
  });

  app.get('/sitemap.xml', async (c) => {
    const settings = await getSeoSuiteSettings(c.env?.DB);
    if (!settings.sitemapEnabled) {
      return c.json({ ok: false, error: 'Dynamic sitemap is disabled' }, 404);
    }
    const origin = c.env?.APP_ORIGIN || new URL(c.req.url).origin;
    const xml = await buildDynamicSitemapXml(c.env?.DB, origin);
    return c.body(xml, 200, {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    });
  });

  app.get('/:keyFile', async (c, next) => {
    const keyFile = c.req.param('keyFile');
    if (!c.env?.DB || !/^[a-zA-Z0-9-]{8,128}\.txt$/.test(keyFile)) {
      return next();
    }
    const settings = await getSeoSuiteSettings(c.env.DB);
    const expectedKey = (settings.indexNowKey || '').trim();
    if (
      settings.enabled &&
      settings.indexNowEnabled &&
      isValidIndexNowKey(expectedKey) &&
      keyFile === `${expectedKey}.txt`
    ) {
      return c.text(expectedKey, 200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      });
    }
    return next();
  });

  // Edge SEO redirect resolver
  app.use('*', async (c, next) => {
    if (c.req.method === 'GET' && c.env?.DB) {
      const p = c.req.path;
      if (
        !p.startsWith('/api/') &&
        !p.startsWith('/admin') &&
        !p.startsWith('/media/') &&
        !p.startsWith('/mcp') &&
        !p.startsWith('/plugins/') &&
        !p.startsWith('/assets/')
      ) {
        const matched = await matchSeoRedirect(c.env.DB, p);
        if (matched) {
          if (matched.rule.statusCode === 410) {
            return c.text('410 Gone', 410);
          }
          return c.redirect(matched.resolvedTargetUrl, matched.rule.statusCode);
        }
      }
    }
    await next();
  });

  app.route('/api/auth', createAdminAuthRoutes());
  app.route('/api/compliance', createComplianceRoutes());
  app.route('/api/blog', createPublicBlogRoutes());
  app.route('/api/catalog', createPublicCatalogRoutes());
  app.route('/api/leads', createPublicLeadRoutes());
  app.route('/api', createPublicPluginApiRoutes());
  app.route('/api/admin', createAdminRoutes());
  app.route('/media', createMediaRoutes());
  app.route('/plugins', createPluginDirectoryRoutes());
  app.route('/mcp', createMcpServerRoutes());
  app.route('/api/mcp', createMcpServerRoutes());

  // Edge-rendered SEO pages + canonical URL redirects for the Prompt Catalog
  app.route('/', createCatalogSeoRoutes());

  // Edge-rendered SEO pages for the blog (canonical, meta, JSON-LD, real 404s)
  app.route('/', createBlogSeoRoutes());

  // Fall back to Cloudflare Workers Static Assets for any unmatched route (SPA + static JSON)
  app.all('*', async (c) => {
    if (c.env?.ASSETS) {
      const assetRes = await c.env.ASSETS.fetch(c.req.raw);
      if (assetRes.status === 404 && c.env.DB && c.req.method === 'GET') {
        const settings = await getSeoSuiteSettings(c.env.DB);
        if (settings.monitor404Enabled) {
          await record404Hit(
            c.env.DB,
            c.req.path,
            c.req.header('referer') ?? '',
            c.req.header('user-agent') ?? ''
          );
        }
      }
      return assetRes;
    }
    if (c.env?.DB && c.req.method === 'GET') {
      const settings = await getSeoSuiteSettings(c.env.DB);
      if (settings.monitor404Enabled) {
        await record404Hit(
          c.env.DB,
          c.req.path,
          c.req.header('referer') ?? '',
          c.req.header('user-agent') ?? ''
        );
      }
    }
    return c.json({ ok: false, error: 'Not found' }, 404);
  });

  // Sanitized global error handler — never leak internal stack traces or SQL details
  app.onError(async (err, c) => {
    const requestId = c.get('requestId') ?? crypto.randomUUID();
    console.error(
      JSON.stringify({
        type: 'worker_unhandled_error',
        requestId,
        method: c.req.method,
        path: c.req.path,
        message: err instanceof Error ? err.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      })
    );
    await recordSecurityAuditEvent(c, {
      eventType: 'system.unhandled_error',
      severity: 'high',
      statusCode: 500,
      details: { name: err instanceof Error ? err.name : 'Error' },
    });
    return c.json(
      {
        ok: false,
        error: 'Internal server error',
        requestId,
      },
      500
    );
  });

  return app;
}

export async function scheduled(
  _controller: ScheduledController,
  env: CmsWorkerEnv,
  _ctx: ExecutionContext
): Promise<void> {
  if (!env?.DB) return;
  try {
    await promoteDueScheduledArticles(env.DB);
  } catch (err) {
    console.error('Scheduled article promotion failed:', err);
  }
}

const app = createCmsApp();
(
  app as unknown as {
    scheduled?: typeof scheduled;
  }
).scheduled = scheduled;

export default app;
