import { describe, expect, it } from 'vitest';
import { COLLECTION_GRID_CLASS } from '@/components/catalog/collection-grid.constants';

describe('COLLECTION_GRID_CLASS', () => {
  it('goes from 2 to 3, 4 and 5 columns as the screen grows', () => {
    expect(COLLECTION_GRID_CLASS.split(' ')).toEqual(
      expect.arrayContaining([
        'grid-cols-2',
        'sm:grid-cols-3',
        'lg:grid-cols-4',
        '2xl:grid-cols-5',
      ]),
    );
  });
});
