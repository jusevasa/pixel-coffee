import { aProduct } from '@tests/support/factories/product.factory';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { EMPTY_HOME_QUERY } from '@/domain/search/home-query';
import { collectionHead, privateHead, productHead } from '@/domain/seo/page-heads';
import { setI18nLocale } from '@/i18n';
import { applyPageHead, usePageHead } from '@/lib/page-head';

const ORIGIN = 'https://pixel.example';

function meta(selector: string): string | null {
  return document.head.querySelector(`meta[${selector}]`)?.getAttribute('content') ?? null;
}

function canonical(): string | null {
  return document.head.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null;
}

function jsonLd(): string | null {
  return document.head.querySelector('script[type="application/ld+json"]')?.textContent ?? null;
}

afterEach(() => {
  document.head.innerHTML = '';
  document.title = '';
});

describe('applyPageHead', () => {
  it('sets og:locale from the current language', () => {
    applyPageHead(document, privateHead('Pago'), ORIGIN);
    expect(meta('property="og:locale"')).toBe('es_CO');
    setI18nLocale('en');
    applyPageHead(document, privateHead('Pay'), ORIGIN);
    expect(meta('property="og:locale"')).toBe('en_US');
  });

  it('writes title, description, social tags, canonical and structured data', () => {
    applyPageHead(document, productHead(aProduct({ slug: 'tinto' }), ORIGIN), ORIGIN);
    expect(document.title).toBe('Aurora — Lámina en pixel art | Pixel Coffee');
    expect(meta('name="description"')).toBe('Una obra');
    expect(meta('property="og:title"')).toBe(document.title);
    expect(meta('property="og:description"')).toBe('Una obra');
    expect(meta('property="og:type"')).toBe('product');
    expect(meta('property="og:url"')).toBe('https://pixel.example/obras/tinto');
    expect(meta('property="og:image"')).toBe('https://pixel.example/media/products/aurora.v1.webp');
    expect(meta('name="twitter:card"')).toBe('summary_large_image');
    expect(meta('name="robots"')).toBeNull();
    expect(canonical()).toBe('https://pixel.example/obras/tinto');
    expect(JSON.parse(jsonLd() ?? '{}')).toMatchObject({ '@type': 'Product', name: 'Aurora' });
  });

  it('updates the same tags instead of adding new ones', () => {
    applyPageHead(document, productHead(aProduct(), ORIGIN), ORIGIN);
    applyPageHead(document, collectionHead(EMPTY_HOME_QUERY), ORIGIN);
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(canonical()).toBe('https://pixel.example/');
    expect(meta('property="og:image"')).toBeNull();
    expect(meta('name="twitter:card"')).toBe('summary');
    expect(jsonLd()).toBeNull();
  });

  it('keeps private pages out of the index and drops the canonical', () => {
    applyPageHead(document, collectionHead(EMPTY_HOME_QUERY), ORIGIN);
    applyPageHead(document, privateHead('Pago'), ORIGIN);
    expect(meta('name="robots"')).toBe('noindex');
    expect(canonical()).toBeNull();
    expect(meta('property="og:url"')).toBeNull();
  });

  it('escapes markup inside the structured data', () => {
    const product = aProduct({ name: '</script><b>x' });
    applyPageHead(document, productHead(product, ORIGIN), ORIGIN);
    const script = document.head.querySelector('script[type="application/ld+json"]');
    expect(script?.innerHTML).not.toContain('</script>');
    expect(JSON.parse(jsonLd() ?? '{}').name).toBe('</script><b>x');
  });
});

describe('usePageHead', () => {
  it('follows the head while the component lives', async () => {
    const title = ref('Pago');
    const Probe = defineComponent({
      setup() {
        usePageHead(() => privateHead(title.value));
        return () => h('div');
      },
    });
    mount(Probe);
    expect(document.title).toBe('Pago | Pixel Coffee');
    title.value = 'Tu pedido';
    await nextTick();
    expect(document.title).toBe('Tu pedido | Pixel Coffee');
  });
});
