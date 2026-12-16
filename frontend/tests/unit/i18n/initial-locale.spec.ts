import { describe, expect, it } from 'vitest';
import { initialLocale, isLocale } from '@/i18n/initial-locale';

describe('initialLocale', () => {
  it('uses a valid stored locale over the browser languages', () => {
    expect(initialLocale('en', ['es-CO'])).toBe('en');
    expect(initialLocale('es', ['en-US'])).toBe('es');
  });

  it('ignores an unknown stored value', () => {
    expect(initialLocale('fr', ['es-CO'])).toBe('es');
  });

  it('is case-sensitive about stored values', () => {
    expect(initialLocale('EN', [])).toBe('es');
  });

  it('detects English from the first matching browser language', () => {
    expect(initialLocale(null, ['en-US', 'es'])).toBe('en');
    expect(initialLocale(null, ['pt-BR', 'en'])).toBe('en');
  });

  it('lets a Spanish language listed before English win', () => {
    expect(initialLocale(null, ['es-CO', 'es', 'en-US', 'en'])).toBe('es');
    expect(initialLocale(null, ['ES', 'en'])).toBe('es');
  });

  it('defaults to Spanish otherwise', () => {
    expect(initialLocale(null, ['pt-BR'])).toBe('es');
    expect(initialLocale(null, [])).toBe('es');
  });
});

describe('isLocale', () => {
  it('accepts only es and en', () => {
    expect(isLocale('es')).toBe(true);
    expect(isLocale('en')).toBe(true);
    expect(isLocale('es-CO')).toBe(false);
    expect(isLocale(null)).toBe(false);
  });
});
