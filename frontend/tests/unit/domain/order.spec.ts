import { expect, it } from 'vitest';
import { approvalNotice, copiesLabel, FINAL_STATUSES, isFinalStatus } from '@/domain/order';

it.each([
  [[4], 10, 'copia #4 de 10'],
  [[4, 5], 10, 'copias #4 y #5 de 10'],
  [[3, 4, 5], 12, 'copias #3, #4 y #5 de 12'],
])('copiesLabel(%j, %i)', (copies, edition, text) =>
  expect(copiesLabel(copies, edition)).toBe(text),
);

it.each([
  [[4], 6, 'La copia #4 es tuya. Ahora quedan 6'],
  [[4, 5], 5, 'Las copias #4 y #5 son tuyas. Ahora quedan 5'],
  [[9], 1, 'La copia #9 es tuya. Ahora queda 1'],
  [[10], 0, 'La copia #10 es tuya. Era la última'],
])('approvalNotice(%j, %i)', (copies, stock, text) =>
  expect(approvalNotice(copies, stock)).toBe(text),
);

it('isFinalStatus is true only for the final statuses', () => {
  expect(FINAL_STATUSES).toEqual(['APPROVED', 'DECLINED', 'VOIDED', 'ERROR', 'EXPIRED']);
  for (const status of FINAL_STATUSES) expect(isFinalStatus(status)).toBe(true);
  expect(isFinalStatus('PENDING')).toBe(false);
  expect(isFinalStatus(null)).toBe(false);
});
