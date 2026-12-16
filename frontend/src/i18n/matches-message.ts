import { en } from '@/i18n/locales/en';
import { es } from '@/i18n/locales/es';

type Tree = { readonly [key: string]: string | Tree };

const CATALOGS: readonly Tree[] = [es, en];

function lookup(tree: Tree, key: string): string | undefined {
  let node: string | Tree | undefined = tree;
  for (const part of key.split('.')) {
    if (typeof node !== 'object') return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}

export function matchesMessage(text: string | null, key: string): boolean {
  return text !== null && CATALOGS.some((catalog) => lookup(catalog, key) === text);
}
