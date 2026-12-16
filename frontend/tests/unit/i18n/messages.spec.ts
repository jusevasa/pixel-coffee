import { describe, expect, it } from 'vitest';
import { createI18n } from 'vue-i18n';
import { en } from '@/i18n/locales/en';
import { es } from '@/i18n/locales/es';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const entries: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix === '' ? key : `${prefix}.${key}`;
    if (typeof value === 'string') entries[path] = value;
    else Object.assign(entries, flatten(value, path));
  }
  return entries;
}

function flatKeys(tree: Tree): string[] {
  return Object.keys(flatten(tree)).sort();
}

describe('messages', () => {
  it('en has exactly the keys of es', () => {
    expect(flatKeys(en)).toEqual(flatKeys(es));
  });

  it('no message is empty', () => {
    const all = [...Object.values(flatten(es)), ...Object.values(flatten(en))];
    expect(all.every((value) => value.trim() !== '')).toBe(true);
  });

  it('falls back to es for a key missing in en', () => {
    const i18n = createI18n({
      legacy: false,
      locale: 'en',
      fallbackLocale: 'es',
      missingWarn: false,
      fallbackWarn: false,
      messages: { es: { only: { here: 'Solo aquí' } }, en: {} },
    });
    expect(i18n.global.t('only.here')).toBe('Solo aquí');
  });
});
