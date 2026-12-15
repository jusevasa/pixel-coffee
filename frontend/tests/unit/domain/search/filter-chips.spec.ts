import { describe, expect, it } from 'vitest';
import { FILTER_CHIPS, isChipActive, toggleChip } from '@/domain/search/filter-chips';
import { EMPTY_HOME_QUERY } from '@/domain/search/home-query';

const LOW = { ...EMPTY_HOME_QUERY, availability: 'low' as const };

describe('filter chips', () => {
  it('lists the chips in order', () => {
    expect(FILTER_CHIPS.map((chip) => chip.label)).toEqual([
      'Todas',
      'Disponibles',
      'Últimas copias',
      'Hasta $70.000',
    ]);
  });

  it('activates only «all» on the empty query', () => {
    const active = FILTER_CHIPS.filter((chip) => isChipActive(chip.id, EMPTY_HOME_QUERY));
    expect(active.map((chip) => chip.id)).toEqual(['all']);
  });

  it('switches availability exclusively and toggles it off', () => {
    expect(toggleChip('low', EMPTY_HOME_QUERY).availability).toBe('low');
    expect(toggleChip('available', LOW).availability).toBe('available');
    expect(toggleChip('low', LOW).availability).toBeNull();
  });

  it('combines the price cap with availability and toggles it off', () => {
    const capped = toggleChip('priceCap', LOW);
    expect(capped).toEqual({ q: '', availability: 'low', maxPriceInCents: 7000000 });
    expect(toggleChip('priceCap', capped).maxPriceInCents).toBeNull();
  });

  it('clears both filters with «all» and keeps the text', () => {
    expect(toggleChip('all', { q: 'gato', availability: 'low', maxPriceInCents: 7000000 })).toEqual(
      { q: 'gato', availability: null, maxPriceInCents: null },
    );
  });

  it('does not mark the cap or «all» for another price', () => {
    const query = { ...EMPTY_HOME_QUERY, maxPriceInCents: 5000000 };
    expect(isChipActive('priceCap', query)).toBe(false);
    expect(isChipActive('all', query)).toBe(false);
  });
});
