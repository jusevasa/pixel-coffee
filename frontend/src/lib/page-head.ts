import { watchEffect } from 'vue';
import type { PageHead } from '@/domain/seo/page-head.types';
import { currentLocale } from '@/i18n';
import { OG_LOCALE } from '@/i18n/locale.constants';

type MetaKey = 'name' | 'property';

const JSON_LD_TYPE = 'application/ld+json';

function setMeta(doc: Document, key: MetaKey, id: string, content: string | null) {
  const selector = `meta[${key}="${id}"]`;
  const existing = doc.head.querySelector<HTMLMetaElement>(selector);
  if (content === null) {
    existing?.remove();
    return;
  }
  const element = existing ?? doc.createElement('meta');
  if (!existing) {
    element.setAttribute(key, id);
    doc.head.append(element);
  }
  element.setAttribute('content', content);
}

function setCanonical(doc: Document, href: string | null) {
  const existing = doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (href === null) {
    existing?.remove();
    return;
  }
  const element = existing ?? doc.createElement('link');
  if (!existing) {
    element.rel = 'canonical';
    doc.head.append(element);
  }
  element.href = href;
}

function setJsonLd(doc: Document, data: Record<string, unknown> | null) {
  const existing = doc.head.querySelector<HTMLScriptElement>(`script[type="${JSON_LD_TYPE}"]`);
  if (data === null) {
    existing?.remove();
    return;
  }
  const element = existing ?? doc.createElement('script');
  if (!existing) {
    element.type = JSON_LD_TYPE;
    doc.head.append(element);
  }
  element.textContent = JSON.stringify(data).replaceAll('<', '\\u003c');
}

export function applyPageHead(doc: Document, head: PageHead, origin: string): void {
  const url = head.path === null ? null : new URL(head.path, origin).href;
  doc.title = head.title;
  setMeta(doc, 'name', 'description', head.description);
  setMeta(doc, 'name', 'robots', head.indexable ? null : 'noindex');
  setMeta(doc, 'property', 'og:title', head.title);
  setMeta(doc, 'property', 'og:description', head.description);
  setMeta(doc, 'property', 'og:locale', OG_LOCALE[currentLocale()]);
  setMeta(doc, 'property', 'og:type', head.type);
  setMeta(doc, 'property', 'og:url', url);
  setMeta(doc, 'property', 'og:image', head.image);
  setMeta(doc, 'name', 'twitter:card', head.image ? 'summary_large_image' : 'summary');
  setCanonical(doc, url);
  setJsonLd(doc, head.jsonLd);
}

export function usePageHead(source: (origin: string) => PageHead): void {
  watchEffect(() => {
    const origin = window.location.origin;
    applyPageHead(document, source(origin), origin);
  });
}
