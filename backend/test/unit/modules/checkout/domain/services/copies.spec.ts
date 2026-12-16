import { assignCopies } from '@/modules/checkout/domain/services/copies';

describe('assignCopies', () => {
  it('returns consecutive numbers', () => {
    expect(assignCopies({ nextCopyNumber: 4, quantity: 2, editionSize: 10 })).toEqual({
      ok: true,
      value: [4, 5],
    });
  });

  it('accepts the last copy of the edition', () => {
    expect(assignCopies({ nextCopyNumber: 9, quantity: 2, editionSize: 10 }).ok).toBe(true);
  });

  it('rejects going past the edition', () => {
    const result = assignCopies({ nextCopyNumber: 10, quantity: 2, editionSize: 10 });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatchObject({ kind: 'Conflict', reason: 'EDITION_EXHAUSTED' });
    }
  });
});
