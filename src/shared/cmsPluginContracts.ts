/**
 * Pure TypeScript contracts, SEO scoring engine, safe SVG sanitizer/interpolator,
 * Hybrid Widget Warehouse sanitizer/interpolator, and MCP access key types
 * shared between the Vite SPA (`src/`) and the Cloudflare Workers CMS (`src/cms/`).
 *
 * Keep this module free of DOM, Node, and Workers-only runtime imports.
 */

import {
  slugifyTitle,
  stripHtmlToText,
  type BlogArticleDto,
  type BlogArticleSchemaType,
  type BlogArticleTwitterCard,
} from './cmsContracts';

export interface SeoAuditCheckItem {
  id: string;
  label: string;
  passed: boolean;
  points: number;
  maxPoints: number;
  tip: string;
}

export interface SeoAuditResult {
  score: number;
  grade: 'Excellent' | 'Good' | 'Needs Work' | 'Poor';
  checks: SeoAuditCheckItem[];
}

export interface SvgVisualControlSpec {
  id: string;
  label: string;
  type: 'slider' | 'toggle';
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
}

export interface SvgVisualComponentResource {
  id: string;
  pluginName: string;
  componentId: string;
  resourcePath: string;
  title: string;
  description: string;
  category: string;
  viewBox: string;
  svgTemplate: string;
  controls: SvgVisualControlSpec[];
  caption: string;
  tags: string[];
  sourceType: 'plugin_builtin' | 'admin_ui' | 'mcp_agent';
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type CmsPluginSettingFieldType =
  | 'boolean'
  | 'string'
  | 'textarea'
  | 'number'
  | 'color'
  | 'select'
  | 'string_array'
  | 'color_triplet'
  | 'json';

export interface CmsPluginSettingFieldSpec {
  key: string;
  label: string;
  type: CmsPluginSettingFieldType;
  description?: string;
  defaultValue?: unknown;
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
  step?: number;
}

export interface CmsPluginManifest {
  name: string;
  displayName: string;
  version: string;
  description: string;
  resourcesDirectory: string;
  capabilities: string[];
  defaultSettings?: Record<string, unknown>;
  settingsSchema?: CmsPluginSettingFieldSpec[];
}

export interface CmsPluginSettingsDto {
  pluginName: string;
  displayName: string;
  description: string;
  version: string;
  enabled: boolean;
  isBuiltin: boolean;
  isCustomized: boolean;
  capabilities: string[];
  resourcesDirectory: string;
  resourceCount: number;
  defaultSettings: Record<string, unknown>;
  settings: Record<string, unknown>;
  settingsSchema: CmsPluginSettingFieldSpec[];
  updatedBy: string | null;
  updatedAt: string | null;
}

export type McpKeyScope =
  | 'articles:read'
  | 'articles:write'
  | 'articles:schedule'
  | 'seo:read'
  | 'seo:write'
  | 'plugins:svg:read'
  | 'plugins:svg:write'
  | 'plugins:read'
  | 'plugins:write'
  | 'widgets:read'
  | 'widgets:write'
  | 'media:read'
  | 'media:write'
  | 'catalog:read'
  | 'catalog:write'
  | 'leads:read';

export const ALL_MCP_KEY_SCOPES: readonly McpKeyScope[] = [
  'articles:read',
  'articles:write',
  'articles:schedule',
  'seo:read',
  'seo:write',
  'plugins:svg:read',
  'plugins:svg:write',
  'plugins:read',
  'plugins:write',
  'widgets:read',
  'widgets:write',
  'media:read',
  'media:write',
  'catalog:read',
  'catalog:write',
  'leads:read',
] as const;

export interface AdminMcpKeyDto {
  id: string;
  keyPrefix: string;
  label: string;
  scopes: McpKeyScope[];
  isActive: boolean;
  expiresAt: string | null;
  lastUsedAt: string | null;
  requestCount: number;
  createdByAdminId: string | null;
  createdAt: string;
  updatedAt: string;
}

export function normalizePluginName(raw: string): string {
  return (
    String(raw || 'interactive-svg-visuals')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'interactive-svg-visuals'
  );
}

export function normalizeSvgComponentId(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function isValidSvgComponentId(raw: string): boolean {
  return /^[a-z0-9][a-z0-9_-]{1,63}$/.test(raw);
}

export function isValidPluginName(raw: string): boolean {
  return /^[a-z0-9][a-z0-9_-]{1,47}$/.test(raw);
}

export function buildPluginResourcePath(
  pluginName: string,
  componentId: string
): string {
  const safePlugin = normalizePluginName(pluginName);
  const safeId = normalizeSvgComponentId(componentId);
  return `/plugins/${safePlugin}/resources/${safeId}.json`;
}

export function extractEmbeddedSvgIds(content: string): string[] {
  const found = new Set<string>();
  const text = String(content || '');

  for (const m of text.matchAll(/\{\{\s*svg\s*:\s*([a-zA-Z0-9_-]{2,64})\s*\}\}/g)) {
    const id = normalizeSvgComponentId(m[1]);
    if (isValidSvgComponentId(id)) found.add(id);
  }
  for (const m of text.matchAll(/\[\s*svg\s*:\s*([a-zA-Z0-9_-]{2,64})\s*\]/g)) {
    const id = normalizeSvgComponentId(m[1]);
    if (isValidSvgComponentId(id)) found.add(id);
  }
  for (const m of text.matchAll(/data-svg-component=["']([a-zA-Z0-9_-]{2,64})["']/gi)) {
    const id = normalizeSvgComponentId(m[1]);
    if (isValidSvgComponentId(id)) found.add(id);
  }

  return Array.from(found);
}

export function sanitizeCmsHtml(rawHtml: string): string {
  return String(rawHtml || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(
      /<(iframe|object|embed|form|input|button|textarea|meta|link|base)[^>]*>[\s\S]*?<\/\1>/gi,
      ''
    )
    .replace(
      /<(iframe|object|embed|form|input|button|textarea|meta|link|base)[^>]*\/?>/gi,
      ''
    )
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(
      /(href|src)\s*=\s*(["'])\s*(?:javascript|vbscript|data:(?!image\/(?:png|jpeg|jpg|webp|gif|avif);base64,))[^"']*\2/gi,
      '$1="#"'
    )
    .trim();
}

export function markdownOrHtmlToArticleHtml(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (/<(p|h1|h2|h3|ul|ol|blockquote|pre|div|figure|section)\b/i.test(trimmed)) {
    return sanitizeCmsHtml(trimmed);
  }

  const lines = trimmed.split(/\r?\n/);
  const out: string[] = [];
  let inList = false;
  let inCode = false;
  let codeLines: string[] = [];

  const formatInline = (line: string): string =>
    line
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(
        /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
      );

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (line.trim().startsWith('```')) {
      if (inCode) {
        out.push(`<pre><code>${codeLines.join('\n')}</code></pre>`);
        codeLines = [];
        inCode = false;
      } else {
        if (inList) {
          out.push('</ul>');
          inList = false;
        }
        inCode = true;
      }
      continue;
    }

    if (inCode) {
      codeLines.push(
        line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      );
      continue;
    }

    const trimmedLine = line.trim();
    if (!trimmedLine) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      continue;
    }

    const svgToken = trimmedLine.match(
      /^(?:\{\{\s*svg\s*:\s*([a-zA-Z0-9_-]{2,64})\s*\}\}|\[\s*svg\s*:\s*([a-zA-Z0-9_-]{2,64})\s*\])$/
    );
    if (svgToken) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      const id = normalizeSvgComponentId(svgToken[1] || svgToken[2]);
      out.push(`<div data-svg-component="${id}">{{svg:${id}}}</div>`);
      continue;
    }

    const widgetToken = trimmedLine.match(
      /^(?:\{\{\s*widget\s*:\s*([a-zA-Z0-9_-]{2,64})\s*\}\}|\[\s*widget\s*:\s*([a-zA-Z0-9_-]{2,64})\s*\])$/
    );
    if (widgetToken) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      const id = normalizeHybridWidgetId(widgetToken[1] || widgetToken[2]);
      out.push(`<div data-hybrid-widget="${id}">{{widget:${id}}}</div>`);
      continue;
    }

    if (/^###\s+/.test(trimmedLine)) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push(`<h3>${formatInline(trimmedLine.replace(/^###\s+/, ''))}</h3>`);
    } else if (/^##\s+/.test(trimmedLine)) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push(`<h2>${formatInline(trimmedLine.replace(/^##\s+/, ''))}</h2>`);
    } else if (/^#\s+/.test(trimmedLine)) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push(`<h1>${formatInline(trimmedLine.replace(/^#\s+/, ''))}</h1>`);
    } else if (/^>\s+/.test(trimmedLine)) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push(
        `<blockquote>${formatInline(trimmedLine.replace(/^>\s+/, ''))}</blockquote>`
      );
    } else if (/^[-*]\s+/.test(trimmedLine)) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${formatInline(trimmedLine.replace(/^[-*]\s+/, ''))}</li>`);
    } else if (/^---+$/.test(trimmedLine)) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push('<hr />');
    } else {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push(`<p>${formatInline(trimmedLine)}</p>`);
    }
  }

  if (inList) out.push('</ul>');
  if (inCode && codeLines.length > 0) {
    out.push(`<pre><code>${codeLines.join('\n')}</code></pre>`);
  }

  return sanitizeCmsHtml(out.join('\n'));
}

export function analyzeArticleSeo(article: {
  title: string;
  slug?: string;
  contentHtml: string;
  coverImageUrl?: string | null;
  coverImageAlt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoFocusKeyword?: string | null;
  seoTags?: string[];
  tags?: string[];
  canonicalUrl?: string | null;
  ogTitle?: string | null;
}): SeoAuditResult {
  const seoTitle = (article.seoTitle || article.title || '').trim();
  const seoDesc = (article.seoDescription || '').trim();
  const focusKw = (article.seoFocusKeyword || '').trim().toLowerCase();
  const seoTags =
    article.seoTags && article.seoTags.length > 0
      ? article.seoTags
      : (article.tags ?? []);
  const plainBody = stripHtmlToText(article.contentHtml);
  const words = plainBody ? plainBody.split(/\s+/).filter(Boolean).length : 0;
  const hasH2 = /<h2\b/i.test(article.contentHtml);
  const hasCoverAlt =
    !article.coverImageUrl || Boolean((article.coverImageAlt || '').trim());

  const checks: SeoAuditCheckItem[] = [
    {
      id: 'seo-title-len',
      label: 'SEO title length (35–65 chars)',
      passed: seoTitle.length >= 35 && seoTitle.length <= 65,
      points:
        seoTitle.length >= 35 && seoTitle.length <= 65
          ? 18
          : seoTitle.length >= 15
            ? 9
            : 0,
      maxPoints: 18,
      tip: 'Aim for 50–60 characters so search engines do not truncate your title.',
    },
    {
      id: 'meta-desc-len',
      label: 'Meta description length (110–165 chars)',
      passed: seoDesc.length >= 110 && seoDesc.length <= 165,
      points:
        seoDesc.length >= 110 && seoDesc.length <= 165
          ? 18
          : seoDesc.length >= 50
            ? 9
            : 0,
      maxPoints: 18,
      tip: 'Write a 120–160 character summary for stronger click-through rates.',
    },
    {
      id: 'focus-keyword',
      label: 'Focus keyword in title & body',
      passed:
        Boolean(focusKw) &&
        seoTitle.toLowerCase().includes(focusKw) &&
        plainBody.toLowerCase().includes(focusKw),
      points:
        Boolean(focusKw) &&
        seoTitle.toLowerCase().includes(focusKw) &&
        plainBody.toLowerCase().includes(focusKw)
          ? 16
          : focusKw
            ? 8
            : 0,
      maxPoints: 16,
      tip: 'Set a clear focus keyword and weave it naturally into your SEO title and body.',
    },
    {
      id: 'seo-tags',
      label: 'At least 3 SEO tags / keywords',
      passed: seoTags.length >= 3,
      points: seoTags.length >= 3 ? 12 : seoTags.length > 0 ? 6 : 0,
      maxPoints: 12,
      tip: 'Add 3–8 topic tags for structured discovery and internal taxonomy.',
    },
    {
      id: 'content-depth',
      label: 'Article depth (>= 250 words) & H2 headings',
      passed: words >= 250 && hasH2,
      points: words >= 250 && hasH2 ? 16 : words >= 100 || hasH2 ? 8 : 0,
      maxPoints: 16,
      tip: 'Use scannable H2 section headings and thorough explanations (>= 250 words).',
    },
    {
      id: 'og-canonical',
      label: 'Canonical URL & Open Graph metadata',
      passed:
        Boolean((article.canonicalUrl || '').trim()) &&
        Boolean((article.ogTitle || seoTitle).trim()),
      points:
        Boolean((article.canonicalUrl || '').trim()) &&
        Boolean((article.ogTitle || seoTitle).trim())
          ? 10
          : 5,
      maxPoints: 10,
      tip: 'Specify a canonical URL and Open Graph title/image for social previews.',
    },
    {
      id: 'cover-alt',
      label: 'Accessible cover image alt text',
      passed: hasCoverAlt,
      points: hasCoverAlt ? 10 : 0,
      maxPoints: 10,
      tip: 'Describe your cover image in the Alt Text field for accessibility and image SEO.',
    },
  ];

  const score = Math.min(
    100,
    checks.reduce((sum, item) => sum + item.points, 0)
  );
  const grade: SeoAuditResult['grade'] =
    score >= 85
      ? 'Excellent'
      : score >= 65
        ? 'Good'
        : score >= 40
          ? 'Needs Work'
          : 'Poor';

  return { score, grade, checks };
}

export function buildArticleJsonLd(
  article: BlogArticleDto,
  origin = 'https://gptx.vip'
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const articleUrl = article.canonicalUrl || `${cleanOrigin}/blog/${article.slug}`;
  const rawImg =
    article.ogImageUrl || article.coverImageUrl || '/images/og-preview.png';
  const image = /^https?:\/\//i.test(rawImg)
    ? rawImg
    : `${cleanOrigin}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`;

  return {
    '@context': 'https://schema.org',
    '@type': (article.schemaType as BlogArticleSchemaType) || 'TechArticle',
    headline: article.seoTitle || article.title,
    description:
      article.seoDescription || article.excerpt || article.subtitle || article.title,
    image,
    author: {
      '@type': 'Person',
      name: article.authorName || 'GPTX.VIP Editorial',
    },
    publisher: {
      '@type': 'Organization',
      name: 'GPTX.VIP',
      url: cleanOrigin,
      logo: {
        '@type': 'ImageObject',
        url: `${cleanOrigin}/images/logo-192.png`,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': articleUrl,
    },
    keywords: Array.from(
      new Set([...(article.seoTags ?? []), ...(article.tags ?? [])])
    ).join(', '),
    wordCount: article.wordCount,
    datePublished:
      article.publishedAt || article.scheduledAt || article.createdAt,
    dateModified: article.updatedAt,
  };
}

/**
 * Strips potentially dangerous elements & attributes from SVG templates so
 * admin- and agent-authored interactive SVG components cannot execute scripts.
 */
export function sanitizeSvgMarkup(rawSvg: string): string {
  return String(rawSvg || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(
      /(href|xlink:href)\s*=\s*(["'])\s*(?:javascript:|data:text\/html)[^"']*\2/gi,
      ''
    )
    .trim();
}

/**
 * Safe recursive-descent arithmetic expression evaluator for interactive SVG
 * template expressions `{{expr:...}}` — ZERO `eval` or `new Function`.
 */
export function evaluateSafeSvgExpression(
  expression: string,
  variables: Readonly<Record<string, number>>
): number {
  const src = String(expression || '').trim();
  if (!src) return 0;

  let pos = 0;

  const skipSpaces = () => {
    while (pos < src.length && /\s/.test(src[pos])) pos += 1;
  };

  const parseExpression = (): number => {
    let left = parseTerm();
    for (;;) {
      skipSpaces();
      const ch = src[pos];
      if (ch === '+') {
        pos += 1;
        left += parseTerm();
      } else if (ch === '-') {
        pos += 1;
        left -= parseTerm();
      } else {
        break;
      }
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseFactor();
    for (;;) {
      skipSpaces();
      const ch = src[pos];
      if (ch === '*') {
        pos += 1;
        left *= parseFactor();
      } else if (ch === '/') {
        pos += 1;
        const denom = parseFactor();
        left = denom === 0 ? 0 : left / denom;
      } else if (ch === '%') {
        pos += 1;
        const denom = parseFactor();
        left = denom === 0 ? 0 : left % denom;
      } else {
        break;
      }
    }
    return left;
  };

  const parseFactor = (): number => {
    skipSpaces();
    if (src[pos] === '+') {
      pos += 1;
      return parseFactor();
    }
    if (src[pos] === '-') {
      pos += 1;
      return -parseFactor();
    }
    if (src[pos] === '(') {
      pos += 1;
      const val = parseExpression();
      skipSpaces();
      if (src[pos] === ')') pos += 1;
      return val;
    }

    const numMatch = src.slice(pos).match(/^(?:\d+\.?\d*|\.\d+)/);
    if (numMatch) {
      pos += numMatch[0].length;
      return Number(numMatch[0]);
    }

    const idMatch = src.slice(pos).match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (idMatch) {
      const ident = idMatch[0];
      pos += ident.length;
      skipSpaces();
      if (src[pos] === '(') {
        pos += 1;
        const args: number[] = [];
        skipSpaces();
        if (src[pos] !== ')') {
          for (;;) {
            args.push(parseExpression());
            skipSpaces();
            if (src[pos] === ',') {
              pos += 1;
            } else {
              break;
            }
          }
        }
        if (src[pos] === ')') pos += 1;
        const a0 = args[0] ?? 0;
        const a1 = args[1] ?? 0;
        switch (ident) {
          case 'sin':
            return Math.sin(a0);
          case 'cos':
            return Math.cos(a0);
          case 'tan':
            return Math.tan(a0);
          case 'abs':
            return Math.abs(a0);
          case 'round':
            return Math.round(a0);
          case 'floor':
            return Math.floor(a0);
          case 'ceil':
            return Math.ceil(a0);
          case 'sqrt':
            return Math.sqrt(Math.max(0, a0));
          case 'min':
            return Math.min(...args);
          case 'max':
            return Math.max(...args);
          case 'pow':
            return Math.pow(a0, a1);
          default:
            return 0;
        }
      }

      if (ident === 'PI') return Math.PI;
      if (Object.prototype.hasOwnProperty.call(variables, ident)) {
        const v = variables[ident];
        return Number.isFinite(v) ? v : 0;
      }
      return 0;
    }

    return 0;
  };

  try {
    const result = parseExpression();
    return Number.isFinite(result) ? result : 0;
  } catch {
    return 0;
  }
}

export function renderInterpolatedSvgTemplate(
  svgTemplate: string,
  values: Readonly<Record<string, number>>
): string {
  const safeTemplate = sanitizeSvgMarkup(svgTemplate);
  const interpolated = safeTemplate.replace(
    /\{\{\s*([^}]+?)\s*\}\}/g,
    (_match, token: string) => {
      const trimmed = token.trim();
      if (trimmed.startsWith('expr:')) {
        const val = evaluateSafeSvgExpression(trimmed.slice(5), values);
        return Number.isInteger(val) ? String(val) : val.toFixed(1);
      }
      if (Object.prototype.hasOwnProperty.call(values, trimmed)) {
        const v = values[trimmed];
        return Number.isInteger(v) ? String(v) : v.toFixed(1);
      }
      return '0';
    }
  );
  return sanitizeSvgMarkup(interpolated);
}

export function insertSvgComponentIntoHtml(
  contentHtml: string,
  componentId: string,
  options: {
    position?: 'append' | 'prepend' | 'after_first_paragraph' | 'after_heading' | 'before_heading';
    headingMatch?: string;
    afterHeadingText?: string;
  } = {}
): string {
  const base = sanitizeCmsHtml(contentHtml || '');
  const id = normalizeSvgComponentId(componentId);
  if (!isValidSvgComponentId(id)) throw new Error('Invalid SVG component ID.');
  const block = `<div data-svg-component="${id}">{{svg:${id}}}</div>`;

  if (options.position === 'prepend') return `${block}\n${base}`;
  if (options.position === 'after_first_paragraph') {
    const pIdx = base.search(/<\/p>/i);
    if (pIdx >= 0) {
      const insertAt = pIdx + 4;
      return `${base.slice(0, insertAt)}\n${block}\n${base.slice(insertAt)}`;
    }
  }
  const headingNeedle = (options.afterHeadingText || options.headingMatch || '')
    .trim()
    .toLowerCase();
  if (
    (options.position === 'after_heading' || options.position === 'before_heading') &&
    headingNeedle
  ) {
    const headingRegex = /<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let match: RegExpExecArray | null;
    while ((match = headingRegex.exec(base)) !== null) {
      if (stripHtmlToText(match[2]).toLowerCase().includes(headingNeedle)) {
        const at =
          options.position === 'before_heading'
            ? match.index
            : match.index + match[0].length;
        return `${base.slice(0, at)}\n${block}\n${base.slice(at)}`;
      }
    }
  }
  return `${base}\n${block}`;
}

// ============================================================================
// Hybrid Widget Warehouse (inline SVG + editorial text + safe interactions)
// ============================================================================

export type HybridWidgetCategory =
  | 'panel'
  | 'banner'
  | 'checklist'
  | 'callout'
  | 'stat'
  | 'ornament'
  | 'equation'
  | 'experiment'
  | 'quiz-svg';

export interface HybridWidget {
  id: string;
  widgetId: string;
  name: string;
  description: string;
  category: HybridWidgetCategory;
  htmlMarkup: string;
  defaultValues: Record<string, string>;
  usageContext: string;
  tags: string[];
  sourceType: 'app_builtin' | 'admin_ui' | 'mcp_agent';
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export function normalizeHybridWidgetId(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function isValidHybridWidgetId(raw: string): boolean {
  return /^[a-z0-9][a-z0-9_-]{1,63}$/.test(String(raw || ''));
}

const HYBRID_ALLOWED_TAGS = new Set([
  'div', 'span', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'em', 'b', 'i',
  'small', 'br', 'hr', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'aside', 'section',
  'figure', 'figcaption', 'blockquote', 'button', 'a', 'code', 'pre', 'sup', 'sub',
  'header', 'article', 'img', 'details', 'summary', 'table', 'thead', 'tbody', 'tr',
  'th', 'td', 'svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline',
  'polygon', 'text', 'tspan', 'defs', 'clipPath', 'clippath', 'mask', 'use', 'symbol',
  'linearGradient', 'lineargradient', 'radialGradient', 'radialgradient', 'stop',
  'marker', 'title', 'desc',
]);

const HYBRID_ALLOWED_ATTRS = new Set([
  'class', 'id', 'role', 'title', 'open', 'aria-label', 'aria-labelledby', 'aria-hidden',
  'aria-pressed', 'aria-expanded', 'tabindex', 'type', 'data-hybrid-toggle',
  'data-hybrid-count', 'data-hybrid-copy', 'data-hybrid-copy-source',
  'data-hybrid-copy-label', 'data-hybrid-widget', 'data-token', 'data-latex',
  'data-display-mode', 'data-quiz-widget', 'data-quiz-option', 'data-quiz-correct',
  'data-quiz-explanation', 'data-quiz-feedback', 'data-quiz-reset', 'data-exp-group',
  'data-exp-tab', 'data-exp-panel', 'style', 'src', 'alt', 'loading', 'decoding',
  'xmlns', 'viewbox', 'preserveaspectratio', 'fill', 'fill-opacity', 'stroke',
  'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin',
  'stroke-dasharray', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2',
  'y2', 'dx', 'dy', 'width', 'height', 'points', 'transform', 'opacity', 'href',
  'target', 'rel', 'text-anchor', 'dominant-baseline', 'font-size', 'font-family',
  'font-weight', 'letter-spacing', 'offset', 'stop-color', 'stop-opacity',
  'marker-end', 'marker-start', 'markerwidth', 'markerheight', 'refx', 'refy', 'orient',
]);

function sanitizeHybridInlineStyle(style: string): string {
  return String(style || '')
    .split(';')
    .map((decl) => decl.trim())
    .filter((decl) => {
      if (!decl || !/^[a-z-]+\s*:/i.test(decl)) return false;
      if (/url\s*\(|expression\s*\(|javascript:|@import|behavior\s*:/i.test(decl)) {
        return false;
      }
      return /^(width|height|max-width|min-height|color|background|background-color|opacity|text-align|font-size|font-family|padding|margin|gap|display|flex|align-items|justify-content|border|border-top|border-color|border-radius|aspect-ratio|object-position|transform|transform-origin)\s*:/i.test(
        decl
      );
    })
    .join('; ');
}

export function sanitizeHybridWidgetHtml(rawHtml: string): string {
  let html = String(rawHtml || '');
  html = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[^>]*>/gi, '')
    .replace(/<(form|input|textarea|select|link|meta|style)\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');

  html = html.replace(
    /<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g,
    (whole, tagRaw: string, attrs: string) => {
      const tag = tagRaw.toLowerCase();
      if (!HYBRID_ALLOWED_TAGS.has(tag)) {
        return '';
      }
      const isClosing = whole.startsWith('</');
      if (isClosing) return `</${tag}>`;
      const kept: string[] = [];
      const attrRegex =
        /([a-zA-Z_:][a-zA-Z0-9_:.-]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g;
      let m: RegExpExecArray | null;
      while ((m = attrRegex.exec(attrs)) !== null) {
        const name = m[1].toLowerCase();
        const value = m[3] ?? m[4] ?? m[5] ?? '';
        if (!HYBRID_ALLOWED_ATTRS.has(name)) continue;
        if (/^(href|src)$/.test(name) && !/^(https?:|\/|#|data:image\/)/i.test(value)) {
          continue;
        }
        const safeValue = name === 'style' ? sanitizeHybridInlineStyle(value) : value;
        if (!safeValue && name === 'style') continue;
        kept.push(
          `${name}="${safeValue.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`
        );
      }
      return `<${tag}${kept.length ? ` ${kept.join(' ')}` : ''}>`;
    }
  );

  return html.trim();
}

export function interpolateHybridWidgetTokens(
  markup: string,
  values: Record<string, string> = {}
): string {
  return String(markup || '').replace(
    /\{\{\s*([a-zA-Z][a-zA-Z0-9_-]{0,48})\s*\}\}/g,
    (_m, key: string) => String(values[key] ?? '')
  );
}

export function renderHybridWidgetHtml(
  widget: Pick<HybridWidget, 'htmlMarkup' | 'defaultValues'>,
  overrides: Record<string, string> = {}
): string {
  const merged = { ...(widget.defaultValues || {}), ...overrides };
  return sanitizeHybridWidgetHtml(
    interpolateHybridWidgetTokens(widget.htmlMarkup, merged)
  );
}

export function hybridWidgetShortcode(widgetId: string): string {
  return `{{widget:${normalizeHybridWidgetId(widgetId)}}}`;
}

export function listHybridWidgetShortcodes(html: string): string[] {
  const found = new Set<string>();
  const text = String(html || '');
  for (const m of text.matchAll(/\{\{\s*widget\s*:\s*([a-z0-9_-]{2,64})\s*\}\}/gi)) {
    const id = normalizeHybridWidgetId(m[1]);
    if (isValidHybridWidgetId(id)) found.add(id);
  }
  for (const m of text.matchAll(/\[\s*widget\s*:\s*([a-z0-9_-]{2,64})\s*\]/gi)) {
    const id = normalizeHybridWidgetId(m[1]);
    if (isValidHybridWidgetId(id)) found.add(id);
  }
  for (const m of text.matchAll(/data-hybrid-widget=["']([a-z0-9_-]{2,64})["']/gi)) {
    const id = normalizeHybridWidgetId(m[1]);
    if (isValidHybridWidgetId(id)) found.add(id);
  }
  return Array.from(found);
}

function escapeHtmlAttrValue(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function encodeWidgetParamsAttr(
  params: Record<string, string> = {}
): string {
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    const safeKey = String(k || '').trim();
    if (!safeKey) continue;
    clean[safeKey] = String(v ?? '');
  }
  return escapeHtmlAttrValue(JSON.stringify(clean));
}

export function decodeWidgetParamsAttr(
  rawAttr: string | null | undefined
): Record<string, string> {
  if (!rawAttr) return {};
  try {
    const unescaped = String(rawAttr)
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
    const parsed = JSON.parse(unescaped);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      out[k] = String(v ?? '');
    }
    return out;
  } catch {
    return {};
  }
}

export function insertHybridWidgetIntoHtml(
  contentHtml: string,
  widgetId: string,
  options: {
    position?: 'append' | 'prepend' | 'after_first_paragraph' | 'after_heading' | 'before_heading';
    headingMatch?: string;
    afterHeadingText?: string;
    params?: Record<string, string>;
  } = {}
): string {
  const base = sanitizeCmsHtml(contentHtml || '');
  const id = normalizeHybridWidgetId(widgetId);
  if (!isValidHybridWidgetId(id)) throw new Error('Invalid hybrid widget ID.');
  const paramsAttr =
    options.params && Object.keys(options.params).length > 0
      ? ` data-widget-params="${encodeWidgetParamsAttr(options.params)}"`
      : '';
  const block = `<div data-hybrid-widget="${id}"${paramsAttr}>${hybridWidgetShortcode(id)}</div>`;

  if (options.position === 'prepend') return `${block}\n${base}`;
  if (options.position === 'after_first_paragraph') {
    const pIdx = base.search(/<\/p>/i);
    if (pIdx >= 0) {
      const insertAt = pIdx + 4;
      return `${base.slice(0, insertAt)}\n${block}\n${base.slice(insertAt)}`;
    }
  }
  const headingNeedle = (options.afterHeadingText || options.headingMatch || '')
    .trim()
    .toLowerCase();
  if (
    (options.position === 'after_heading' || options.position === 'before_heading') &&
    headingNeedle
  ) {
    const headingRegex = /<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let match: RegExpExecArray | null;
    while ((match = headingRegex.exec(base)) !== null) {
      if (stripHtmlToText(match[2]).toLowerCase().includes(headingNeedle)) {
        const at =
          options.position === 'before_heading'
            ? match.index
            : match.index + match[0].length;
        return `${base.slice(0, at)}\n${block}\n${base.slice(at)}`;
      }
    }
  }
  return `${base}\n${block}`;
}

export { slugifyTitle, stripHtmlToText };
export type { BlogArticleDto, BlogArticleSchemaType, BlogArticleTwitterCard };
