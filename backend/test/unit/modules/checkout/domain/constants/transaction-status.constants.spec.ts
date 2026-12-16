import { FINAL_GATEWAY_STATUSES } from '@/modules/checkout/domain/constants/transaction-status.constants';

describe('transaction status constants', () => {
  it('final gateway statuses exclude pending and expired', () => {
    expect(FINAL_GATEWAY_STATUSES).toEqual(['APPROVED', 'DECLINED', 'VOIDED', 'ERROR']);
  });
});
