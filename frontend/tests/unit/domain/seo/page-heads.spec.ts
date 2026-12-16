import { aProduct } from '@tests/support/factories/product.factory';
import { afterEach, describe, expect, it } from 'vitest';
import { EMPTY_HOME_QUERY } from '@/domain/search/home-query';
import {
  collectionHead,
  loadingHead,
  notFoundHead,
  privateHead,
  productHead,
} from '@/domain/seo/page-heads';
import { setI18nLocale } from '@/i18n';

const ORIGIN = 'https://pixel.example';
const HOME_TITLE = 'Pixel Coffee — Láminas de café en pixel art';
const DEFAULT_DESCRIPTION =
  'Láminas de café en pixel art, impresas en 30×30 cm y en ediciones numeradas. Envío a toda Colombia y pago seguro con tarjeta.';

afterEach(() => {
  setI18nLocale('es');
});

describe('collectionHead', () => {
  it('indexes the plain collection with its canonical root', () => {
    expect(collectionHead(EMPTY_HOME_QUERY)).toEqual({
      title: HOME_TITLE,
      description: DEFAULT_DESCRIPTION,
      path: '/',
      image: null,
      type: 'website',
      indexable: true,
      jsonLd: null,
    });
  });

  it('names the search and keeps it out of the index', () => {
    const head = collectionHead({ ...EMPTY_HOME_QUERY, q: 'gato' });
    expect(head.title).toBe('Resultados para «gato» | Pixel Coffee');
    expect(head.indexable).toBe(false);
    expect(head.path).toBeNull();
  });

  it('keeps filtered views without text out of the index', () => {
    const head = collectionHead({ ...EMPTY_HOME_QUERY, availability: 'available' });
    expect(head.title).toBe('Colección filtrada | Pixel Coffee');
    expect(head.indexable).toBe(false);
  });
});

describe('productHead', () => {
  it('describes the work and offers it in COP', () => {
    const product = aProduct({ id: 'p9', slug: 'tinto', name: 'Tinto', stock: 3 });
    const head = productHead(product, ORIGIN);
    expect(head.title).toBe('Tinto — Lámina en pixel art | Pixel Coffee');
    expect(head.description).toBe('Una obra');
    expect(head.path).toBe('/obras/tinto');
    expect(head.image).toBe('https://pixel.example/media/products/aurora.v1.webp');
    expect(head.type).toBe('product');
    expect(head.indexable).toBe(true);
    expect(head.jsonLd).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Product',
      sku: 'p9',
      name: 'Tinto',
      description: 'Una obra',
      image: ['https://pixel.example/media/products/aurora.v1.webp'],
      url: 'https://pixel.example/obras/tinto',
      brand: { '@type': 'Brand', name: 'Pixel Coffee' },
      offers: {
        '@type': 'Offer',
        price: '90000',
        priceCurrency: 'COP',
        availability: 'https://schema.org/InStock',
        url: 'https://pixel.example/obras/tinto',
      },
    });
  });

  it('marks a sold out work as sold out', () => {
    const head = productHead(aProduct({ stock: 0 }), ORIGIN);
    expect(head.jsonLd?.offers).toMatchObject({ availability: 'https://schema.org/SoldOut' });
  });

  it('keeps an absolute image as it is', () => {
    const head = productHead(aProduct({ imageUrl: 'https://cdn.example/a.webp' }), ORIGIN);
    expect(head.image).toBe('https://cdn.example/a.webp');
  });

  it('shortens a long description to fit a search snippet', () => {
    const head = productHead(aProduct({ description: 'a'.repeat(300) }), ORIGIN);
    expect(head.description).toHaveLength(160);
    expect(head.description.endsWith('…')).toBe(true);
  });

  it('falls back to the site description when the work has none', () => {
    expect(productHead(aProduct({ description: '  ' }), ORIGIN).description).toBe(
      DEFAULT_DESCRIPTION,
    );
  });
});

describe('private and fallback heads', () => {
  it('keeps private pages out of the index', () => {
    expect(privateHead('Pago')).toMatchObject({
      title: 'Pago | Pixel Coffee',
      indexable: false,
      path: null,
      jsonLd: null,
    });
  });

  it('names the missing page and keeps it out of the index', () => {
    expect(notFoundHead()).toMatchObject({
      title: 'Página no encontrada | Pixel Coffee',
      indexable: false,
    });
  });

  it('shows a neutral title while a work loads', () => {
    expect(loadingHead()).toMatchObject({
      title: 'Cargando obra… | Pixel Coffee',
      indexable: false,
    });
  });
});

describe('page heads in English', () => {
  it('titles and describes the collection in English', () => {
    setI18nLocale('en');
    const head = collectionHead(EMPTY_HOME_QUERY);
    expect(head.title).toBe('Pixel Coffee — Coffee prints in pixel art');
    expect(head.description).toBe(
      'Coffee prints in pixel art, printed at 30×30 cm in numbered editions. Shipping across Colombia and secure card payment.',
    );
  });

  it('keeps the backend description and the work name, with an English title suffix', () => {
    setI18nLocale('en');
    const head = productHead(
      aProduct({ name: 'Aurora', description: 'Texto del backend' }),
      ORIGIN,
    );
    expect(head.title).toBe('Aurora — Pixel art print | Pixel Coffee');
    expect(head.description).toBe('Texto del backend');
    expect(head.jsonLd?.description).toBe('Texto del backend');
    expect(head.jsonLd?.name).toBe('Aurora');
  });

  it('falls back to the English default description when the backend sends none', () => {
    setI18nLocale('en');
    expect(productHead(aProduct({ description: '' }), ORIGIN).description).toBe(
      'Coffee prints in pixel art, printed at 30×30 cm in numbered editions. Shipping across Colombia and secure card payment.',
    );
  });

  it('titles the hidden pages in English', () => {
    setI18nLocale('en');
    expect(notFoundHead().title).toBe('Page not found | Pixel Coffee');
    expect(loadingHead().title).toBe('Loading work… | Pixel Coffee');
    expect(collectionHead({ ...EMPTY_HOME_QUERY, q: 'tinto' }).title).toBe(
      'Results for “tinto” | Pixel Coffee',
    );
  });
});
