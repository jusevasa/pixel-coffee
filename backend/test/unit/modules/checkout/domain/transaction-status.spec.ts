import { FINAL_GATEWAY_STATUSES, sourcesFor } from '@/modules/checkout/domain/transaction-status';

describe('transaction status', () => {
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

  it('final gateway statuses exclude pending and expired', () => {
    expect(FINAL_GATEWAY_STATUSES).toEqual(['APPROVED', 'DECLINED', 'VOIDED', 'ERROR']);
  });
});
