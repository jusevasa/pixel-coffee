import { expect, it } from 'vitest';
import { isFinalStatus } from '@/domain/order/order-status';
import { FINAL_STATUSES } from '@/domain/order/order-status.constants';

it('isFinalStatus is true only for the final statuses', () => {
  expect(FINAL_STATUSES).toEqual(['APPROVED', 'DECLINED', 'VOIDED', 'ERROR', 'EXPIRED']);
  for (const status of FINAL_STATUSES) expect(isFinalStatus(status)).toBe(true);
  expect(isFinalStatus('PENDING')).toBe(false);
  expect(isFinalStatus(null)).toBe(false);
});
