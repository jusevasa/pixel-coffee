import {
  sourcesFor,
  TRANSITION_SOURCES,
} from '@/modules/checkout/domain/transaction-transitions.map';

describe('transaction transitions', () => {
  it('sourcesFor approved includes expired', () => {
    expect(sourcesFor('APPROVED')).toEqual(['PENDING', 'EXPIRED']);
  });

  it.each(['DECLINED', 'VOIDED', 'ERROR', 'EXPIRED'] as const)(
    'sourcesFor %s only comes from pending',
    (target) => {
      expect(sourcesFor(target)).toEqual(['PENDING']);
    },
  );

  it('sourcesFor pending is empty', () => {
    expect(sourcesFor('PENDING')).toEqual([]);
  });

  it.each([
    ['APPROVED', ['PENDING', 'EXPIRED']],
    ['DECLINED', ['PENDING']],
    ['VOIDED', ['PENDING']],
    ['ERROR', ['PENDING']],
    ['EXPIRED', ['PENDING']],
    ['PENDING', []],
  ] as const)('%s can be reached from %j', (target, sources) => {
    expect(sourcesFor(target)).toEqual(sources);
  });

  it('sourcesFor reads from the transition map', () => {
    expect(sourcesFor('APPROVED')).toBe(TRANSITION_SOURCES.APPROVED);
  });
});
