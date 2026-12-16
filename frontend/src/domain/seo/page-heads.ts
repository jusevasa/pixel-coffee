import { isFiltered } from '@/domain/search/home-query';
import type { HomeQuery } from '@/domain/search/home-query.types';
import type { PageHead } from '@/domain/seo/page-head.types';
import { DESCRIPTION_MAX_LENGTH, SCHEMA_CONTEXT, SITE_NAME } from '@/domain/seo/seo.constants';
import { t } from '@/i18n';
import type { Product } from '@/services/types/product';

const ELLIPSIS = '…';

function defaultDescription(): string {
  return t('seo.defaultDescription');
}

function pageTitle(name: string): string {
  return `${name} | ${SITE_NAME}`;
}

function hiddenHead(title: string): PageHead {
  return {
    title: pageTitle(title),
    description: defaultDescription(),
    path: null,
    image: null,
    type: 'website',
    indexable: false,
    jsonLd: null,
  };
}

function shorten(text: string): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean === '') return defaultDescription();
  if (clean.length <= DESCRIPTION_MAX_LENGTH) return clean;
  return `${clean.slice(0, DESCRIPTION_MAX_LENGTH - ELLIPSIS.length).trimEnd()}${ELLIPSIS}`;
}

function absolute(url: string, origin: string): string {
  return new URL(url, origin).href;
}

function pesos(cents: number): string {
  return String(Math.round(cents / 100));
}

export function collectionHead(query: HomeQuery): PageHead {
  if (query.q !== '') return hiddenHead(t('seo.results', { query: query.q }));
  if (isFiltered(query)) return hiddenHead(t('seo.filtered'));
  return {
    title: t('seo.homeTitle'),
    description: defaultDescription(),
    path: '/',
    image: null,
    type: 'website',
    indexable: true,
    jsonLd: null,
  };
}

export function productHead(product: Product, origin: string): PageHead {
  const path = `/obras/${product.slug}`;
  const url = absolute(path, origin);
  const image = absolute(product.imageUrl, origin);
  const description = shorten(product.description);
  const availability = product.stock > 0 ? 'InStock' : 'SoldOut';
  return {
    title: pageTitle(t('seo.productTitle', { name: product.name })),
    description,
    path,
    image,
    type: 'product',
    indexable: true,
    jsonLd: {
      '@context': SCHEMA_CONTEXT,
      '@type': 'Product',
      sku: product.id,
      name: product.name,
      description,
      image: [image],
      url,
      brand: { '@type': 'Brand', name: SITE_NAME },
      offers: {
        '@type': 'Offer',
        price: pesos(product.priceInCents),
        priceCurrency: 'COP',
        availability: `${SCHEMA_CONTEXT}/${availability}`,
        url,
      },
    },
  };
}

export function privateHead(title: string): PageHead {
  return hiddenHead(title);
}

export function notFoundHead(): PageHead {
  return hiddenHead(t('seo.notFound'));
}

export function loadingHead(): PageHead {
  return hiddenHead(t('seo.loading'));
}
