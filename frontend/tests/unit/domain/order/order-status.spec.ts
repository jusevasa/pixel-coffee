import { expect, it } from 'vitest';
import { isFinalStatus, keepsOrderSummary } from '@/domain/order/order-status';
import { FINAL_STATUSES } from '@/domain/order/order-status.constants';

it('isFinalStatus is true only for the final statuses', () => {
  expect(FINAL_STATUSES).toEqual(['APPROVED', 'DECLINED', 'VOIDED', 'ERROR', 'EXPIRED']);
  for (const status of FINAL_STATUSES) expect(isFinalStatus(status)).toBe(true);
  expect(isFinalStatus('PENDING')).toBe(false);
  expect(isFinalStatus(null)).toBe(false);
});

it('keepsOrderSummary is true only while the purchase stands', () => {
  expect(keepsOrderSummary('APPROVED')).toBe(true);
  expect(keepsOrderSummary('PENDING')).toBe(true);
  for (const status of ['DECLINED', 'VOIDED', 'ERROR', 'EXPIRED'] as const) {
    expect(keepsOrderSummary(status), status).toBe(false);
  }
});
