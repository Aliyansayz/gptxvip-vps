/**
 * Edge HTML document renderer for the GPTX.VIP Vite SPA.
 *
 * Fetches the built `index.html` shell from Cloudflare Static Assets (ASSETS)
 * and injects route-specific <head> metadata, Open Graph / Twitter tags,
 * canonical URL, JSON-LD structured data and crawlable prerendered body HTML
 * inside `#root`. React replaces `#root` on hydration, so users still get the
 * full interactive SPA while crawlers and AI retrievers receive complete HTML.
 */

export interface SpaDocumentSeo {
  title: string;
  description?: string | null;
  canonicalUrl?: string | null;
  robots?: string | null;
  keywords?: string[] | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  imageWidth?: number | null;
  imageHeight?: number | null;
  ogType?: 'website' | 'article';
  siteName?: string;
  locale?: string;
  jsonLd?: unknown | null;
}

export interface SpaDocumentInput {
  seo: SpaDocumentSeo;
  /** Semantic, escaped HTML rendered inside <div id="root"> before hydration. */
  bodyHtml: string;
  /** Optional extra markup appended inside <head>. */
  extraHeadHtml?: string;
}

const FALLBACK_SHELL = `<!doctype html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GPTX.VIP</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.tsx"></script>
</body>
</html>`;

export function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** JSON.stringify safe for embedding inside an inline <script> tag. */
export function serializeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export interface AssetFetcherEnvLike {
  ASSETS?: Fetcher;
}

export interface RequestUrlLike {
  url: string;
}

/** Loads the built SPA shell (`/index.html`) from static assets when available. */
export async function fetchSpaShell(ctx: {
  env?: AssetFetcherEnvLike;
  req: RequestUrlLike;
}): Promise<string> {
  const assets = ctx.env?.ASSETS;
  if (!assets) return FALLBACK_SHELL;
  try {
    const shellUrl = new URL('/index.html', ctx.req.url).toString();
    const res = await assets.fetch(
      new Request(shellUrl, {
        method: 'GET',
        headers: { accept: 'text/html' },
      })
    );
    if (res && res.ok) {
      const text = await res.text();
      if (text && /<head[\s>]/i.test(text) && /<body[\s>]/i.test(text)) {
        return text;
      }
    }
  } catch {
    // fall through to the minimal shell
  }
  return FALLBACK_SHELL;
}

const MANAGED_META_KEYS = [
  'description',
  'robots',
  'keywords',
  'og:title',
  'og:description',
  'og:url',
  'og:type',
  'og:site_name',
  'og:locale',
  'og:image',
  'og:image:url',
  'og:image:secure_url',
  'og:image:type',
  'og:image:width',
  'og:image:height',
  'og:image:alt',
  'twitter:card',
  'twitter:title',
  'twitter:description',
  'twitter:image',
  'twitter:image:alt',
];

const MANAGED_META_PATTERN = new RegExp(
  `<meta\\b[^>]*\\b(?:name|property)\\s*=\\s*["'](?:${MANAGED_META_KEYS.map((k) =>
    k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  ).join('|')})["'][^>]*>\\s*`,
  'gi'
);

function buildHeadTags(seo: SpaDocumentSeo): string {
  const siteName = seo.siteName || 'GPTX.VIP';
  const title = escapeHtml(seo.title || siteName);
  const description = (seo.description || '').trim();
  const robots = (seo.robots || 'index, follow').trim();
  const canonical = (seo.canonicalUrl || '').trim();
  const image = (seo.imageUrl || '').trim();
  const imageAlt = (seo.imageAlt || seo.title || siteName).trim();
  const ogType = seo.ogType || 'website';
  const locale = seo.locale || 'en_US';

  const tags: string[] = [`<title>${title}</title>`];

  if (description) {
    tags.push(
      `<meta name="description" content="${escapeHtml(description)}" />`
    );
  }
  tags.push(`<meta name="robots" content="${escapeHtml(robots)}" />`);
  if (seo.keywords && seo.keywords.length > 0) {
    tags.push(
      `<meta name="keywords" content="${escapeHtml(seo.keywords.join(', '))}" />`
    );
  }
  if (canonical) {
    tags.push(`<link rel="canonical" href="${escapeHtml(canonical)}" />`);
  }

  tags.push(`<meta property="og:site_name" content="${escapeHtml(siteName)}" />`);
  tags.push(`<meta property="og:type" content="${escapeHtml(ogType)}" />`);
  tags.push(`<meta property="og:locale" content="${escapeHtml(locale)}" />`);
  tags.push(`<meta property="og:title" content="${title}" />`);
  if (description) {
    tags.push(
      `<meta property="og:description" content="${escapeHtml(description)}" />`
    );
  }
  if (canonical) {
    tags.push(`<meta property="og:url" content="${escapeHtml(canonical)}" />`);
  }
  if (image) {
    const safeImage = escapeHtml(image);
    tags.push(`<meta property="og:image" content="${safeImage}" />`);
    tags.push(`<meta property="og:image:alt" content="${escapeHtml(imageAlt)}" />`);
    if (seo.imageWidth) {
      tags.push(
        `<meta property="og:image:width" content="${Math.round(seo.imageWidth)}" />`
      );
    }
    if (seo.imageHeight) {
      tags.push(
        `<meta property="og:image:height" content="${Math.round(seo.imageHeight)}" />`
      );
    }
  }

  tags.push(`<meta name="twitter:card" content="summary_large_image" />`);
  tags.push(`<meta name="twitter:title" content="${title}" />`);
  if (description) {
    tags.push(
      `<meta name="twitter:description" content="${escapeHtml(description)}" />`
    );
  }
  if (image) {
    tags.push(
      `<meta name="twitter:image" content="${escapeHtml(image)}" />`
    );
    tags.push(
      `<meta name="twitter:image:alt" content="${escapeHtml(imageAlt)}" />`
    );
  }

  return tags.join('\n  ');
}

function injectIntoHead(shell: string, headHtml: string): string {
  if (/<\/head>/i.test(shell)) {
    return shell.replace(/<\/head>/i, () => `${headHtml}\n</head>`);
  }
  return `${headHtml}\n${shell}`;
}

/**
 * Injects route SEO metadata and prerendered body HTML into an SPA shell.
 */
export function renderSpaDocument(
  shell: string,
  input: SpaDocumentInput
): string {
  const { seo, bodyHtml, extraHeadHtml = '' } = input;
  let html = shell;

  // Remove the shell's default title, managed meta tags, canonical, and any
  // previously injected route JSON-LD so route-level values are authoritative.
  html = html.replace(/<title[^>]*>[\s\S]*?<\/title>\s*/i, '');
  html = html.replace(MANAGED_META_PATTERN, '');
  html = html.replace(
    /<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*>\s*/gi,
    ''
  );
  html = html.replace(
    /<script\b[^>]*\bid\s*=\s*["']gptx-route-jsonld["'][^>]*>[\s\S]*?<\/script>\s*/gi,
    ''
  );

  const headChunks: string[] = [buildHeadTags(seo)];
  if (seo.jsonLd) {
    headChunks.push(
      `<script type="application/ld+json" id="gptx-route-jsonld">${serializeJsonForScript(
        seo.jsonLd
      )}</script>`
    );
  }
  if (extraHeadHtml) headChunks.push(extraHeadHtml);
  html = injectIntoHead(html, headChunks.join('\n  '));

  // Replace the empty SPA mount point with semantic prerendered content.
  const emptyRootPattern = /<div\s+id=["']root["'][^>]*>\s*<\/div>/i;
  const rootWithFallbackPattern =
    /<div\s+id=["']root["'][^>]*>[\s\S]*?<\/div>\s*(?=<script)/i;
  if (emptyRootPattern.test(html)) {
    html = html.replace(
      emptyRootPattern,
      () => `<div id="root">${bodyHtml}</div>`
    );
  } else if (rootWithFallbackPattern.test(html)) {
    html = html.replace(
      rootWithFallbackPattern,
      () => `<div id="root">${bodyHtml}</div>\n  `
    );
  } else if (/<\/body>/i.test(html)) {
    html = html.replace(
      /<\/body>/i,
      () => `<div id="root">${bodyHtml}</div>\n</body>`
    );
  } else {
    html += `\n<div id="root">${bodyHtml}</div>`;
  }

  return html;
}
