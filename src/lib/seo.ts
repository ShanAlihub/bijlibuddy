import type { SeoConfig } from './store';

/**
 * Applies the admin SEO config to the live document: search-console / Bing
 * verification meta tags, and Google Analytics / Tag Manager scripts — only
 * when the owner has actually filled in an ID. Empty config = nothing injected.
 * Safe to call in a non-browser (test) environment: it no-ops.
 */

function upsertMeta(name: string, content: string): void {
  const doc = (globalThis as unknown as { document?: Document }).document;
  if (!doc) return;
  let el = doc.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = doc.createElement('meta');
    el.setAttribute('name', name);
    doc.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function injectScriptOnce(id: string, src: string): void {
  const doc = (globalThis as unknown as { document?: Document }).document;
  if (!doc) return;
  if (doc.getElementById(id)) return;
  const s = doc.createElement('script');
  s.id = id;
  s.async = true;
  s.src = src;
  doc.head.appendChild(s);
}

export function applySeoConfig(seo: SeoConfig): void {
  try {
    const doc = (globalThis as unknown as { document?: Document }).document;
    if (!doc) return;
    if (seo.googleSearchConsole.trim()) {
      upsertMeta('google-site-verification', seo.googleSearchConsole.trim());
    }
    if (seo.bingVerification.trim()) {
      upsertMeta('msvalidate.01', seo.bingVerification.trim());
    }
    if (seo.googleAnalyticsId.trim()) {
      const gaId = seo.googleAnalyticsId.trim();
      injectScriptOnce(
        'bb-ga-script',
        `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`
      );
      if (!doc.getElementById('bb-ga-inline')) {
        const inline = doc.createElement('script');
        inline.id = 'bb-ga-inline';
        inline.text = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');`;
        doc.head.appendChild(inline);
      }
    }
    if (seo.googleTagManagerId.trim()) {
      const gtmId = seo.googleTagManagerId.trim();
      injectScriptOnce(
        'bb-gtm-script',
        `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`
      );
    }
  } catch {
    // SEO is progressive enhancement — never break the app
  }
}
