import { expect, it } from 'vitest';
import { orderView } from '@/domain/order/order-view';
import { ORDER_VIEW_COPY, STATUS_LABEL } from '@/domain/order/order-view.map';

it.each([
  ['APPROVED', 'approved'],
  ['DECLINED', 'declined'],
  ['VOIDED', 'declined'],
  ['ERROR', 'error'],
  ['EXPIRED', 'expired'],
  ['PENDING', 'pending'],
] as const)('%s shows the %s view', (status, view) => {
  expect(orderView({ polling: 'polling', status })).toBe(view);
});
it('a pending transaction after the poll deadline shows the timeout view', () => {
  expect(orderView({ polling: 'timeout', status: 'PENDING' })).toBe('timeout');
});
it('notFound and network errors win over any status', () => {
  expect(orderView({ polling: 'notFound', status: 'APPROVED' })).toBe('notFound');
  expect(orderView({ polling: 'error', status: 'APPROVED' })).toBe('network');
});
it('without a status it is loading', () => {
  expect(orderView({ polling: 'idle', status: null })).toBe('loading');
});
it('has copy for every view', () => {
  expect(Object.keys(ORDER_VIEW_COPY).sort()).toEqual([
    'approved',
    'declined',
    'error',
    'expired',
    'loading',
    'network',
    'notFound',
    'pending',
    'timeout',
  ]);
});

it('names the declined and voided statuses', () => {
  expect(STATUS_LABEL).toEqual({ DECLINED: 'Declinada', VOIDED: 'Anulada' });
});
it('carries the button labels in the copy', () => {
  expect(ORDER_VIEW_COPY.notFound.buttons).toEqual({ back: 'Volver a la tienda' });
  expect(ORDER_VIEW_COPY.network.buttons).toEqual({ recheck: 'Volver a consultar' });
  expect(ORDER_VIEW_COPY.timeout.buttons).toEqual({ recheck: 'Volver a consultar' });
  expect(ORDER_VIEW_COPY.approved.buttons).toEqual({ back: 'Volver a la tienda' });
  expect(ORDER_VIEW_COPY.declined.buttons).toEqual({
    retry: 'Intentar con otra tarjeta',
    back: 'Volver a la tienda',
  });
  expect(ORDER_VIEW_COPY.error.buttons).toEqual({
    retry: 'Intentar con otra tarjeta',
    back: 'Volver a la tienda',
  });
  expect(ORDER_VIEW_COPY.expired.buttons).toEqual({ back: 'Volver a la tienda' });
});
