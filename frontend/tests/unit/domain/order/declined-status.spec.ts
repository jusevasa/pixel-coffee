import { expect, it } from 'vitest';
import { declinedStatusOf } from '@/domain/order/declined-status';
import { DECLINED_REASON, STATUS_LABEL } from '@/domain/order/order-view.map';

it.each(['DECLINED', 'VOIDED'] as const)('%s keys its own reason and label', (status) => {
  const declined = declinedStatusOf(status);
  expect(declined).toBe(status);
  expect(declined && DECLINED_REASON[declined]).toBe(DECLINED_REASON[status]);
  expect(declined && STATUS_LABEL[declined]).toBe(STATUS_LABEL[status]);
});

it.each(['APPROVED', 'PENDING', 'ERROR', 'EXPIRED', null] as const)(
  '%s is not a declined status, so it never borrows the DECLINED copy',
  (status) => {
    expect(declinedStatusOf(status)).toBeNull();
  },
);
