import type { CatalogRouteSeoMeta } from '../shared/catalogRouting';

function upsertMeta(
  attr: 'name' | 'property',
  key: string,
  content: string | null
) {
  if (typeof document === 'undefined') return;
  const selector = `meta[${attr}="${key}"]`;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (content === null || content === '') {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/**
 * Mirrors the edge-rendered route metadata (title, description, canonical,
 * robots, Open Graph, Twitter, JSON-LD) during client-side SPA navigation.
 */
export function applyCatalogDocumentSeo(
  seo: CatalogRouteSeoMeta,
  jsonLd: unknown | null
): void {
  if (typeof document === 'undefined') return;

  document.title = seo.title;
  upsertMeta('name', 'description', seo.description || '');
  upsertMeta('name', 'robots', seo.robots || 'index, follow');
  upsertMeta(
    'name',
    'keywords',
    seo.keywords && seo.keywords.length > 0 ? seo.keywords.join(', ') : null
  );

  let canonical = document.head.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]'
  );
  if (seo.canonicalUrl) {
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', seo.canonicalUrl);
  } else {
    canonical?.remove();
  }

  const imageAlt = seo.imageAlt || seo.title;
  upsertMeta('property', 'og:title', seo.title);
  upsertMeta('property', 'og:description', seo.description || '');
  upsertMeta('property', 'og:url', seo.canonicalUrl || null);
  upsertMeta('property', 'og:type', seo.ogType || 'website');
  upsertMeta('property', 'og:image', seo.imageUrl || null);
  upsertMeta('property', 'og:image:alt', seo.imageUrl ? imageAlt : null);
  upsertMeta('property', 'og:site_name', 'GPTX.VIP');
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', seo.title);
  upsertMeta('name', 'twitter:description', seo.description || '');
  upsertMeta('name', 'twitter:image', seo.imageUrl || null);
  upsertMeta('name', 'twitter:image:alt', seo.imageUrl ? imageAlt : null);

  const existing = document.getElementById('gptx-route-jsonld');
  // Remove any legacy client-side JSON-LD nodes.
  document.getElementById('gptx-catalog-jsonld')?.remove();
  document.getElementById('gptx-article-jsonld')?.remove();

  if (!jsonLd) {
    existing?.remove();
    return;
  }
  const script =
    existing instanceof HTMLScriptElement
      ? existing
      : document.createElement('script');
  script.type = 'application/ld+json';
  script.id = 'gptx-route-jsonld';
  script.textContent = JSON.stringify(jsonLd);
  if (!existing) document.head.appendChild(script);
}

/** Generic alias used by non-catalog surfaces (e.g. the Blog app). */
export const applyDocumentSeo = applyCatalogDocumentSeo;
