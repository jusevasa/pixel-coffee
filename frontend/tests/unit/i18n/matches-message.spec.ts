import { describe, expect, it } from 'vitest';
import { en } from '@/i18n/locales/en';
import { es } from '@/i18n/locales/es';
import { matchesMessage } from '@/i18n/matches-message';

describe('matchesMessage', () => {
  it('recognises the text of a key in any language', () => {
    expect(matchesMessage(es.errors.loadTerms, 'errors.loadTerms')).toBe(true);
    expect(matchesMessage(en.errors.loadTerms, 'errors.loadTerms')).toBe(true);
  });

  it('rejects other texts, null and unknown keys', () => {
    expect(matchesMessage('otro', 'errors.loadTerms')).toBe(false);
    expect(matchesMessage(null, 'errors.loadTerms')).toBe(false);
    expect(matchesMessage(es.errors.loadTerms, 'errors.nope')).toBe(false);
    expect(matchesMessage(es.errors.loadTerms, 'errors.loadTerms.deeper')).toBe(false);
  });
});
