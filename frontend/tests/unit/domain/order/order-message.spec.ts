import { describe, expect, it } from 'vitest';
import {
  copiesInOrder,
  orderMessage,
  reviewMessage,
  worksLabel,
} from '@/domain/order/order-message';

describe('copiesInOrder', () => {
  it('adds the quantity of every item', () => {
    expect(copiesInOrder([{ quantity: 2 }, { quantity: 1 }])).toBe(3);
  });

  it('is zero for an order without items', () => {
    expect(copiesInOrder([])).toBe(0);
  });
});

describe('orderMessage', () => {
  it('keeps the singular copy for a single copy', () => {
    expect(orderMessage('approved', 1)).toBe(
      'Tu lámina ya tiene dueño. Guarda tu número de pedido.',
    );
    expect(orderMessage('declined', 1)).toBe(
      'No se hizo ningún cobro y la obra sigue disponible para ti.',
    );
    expect(orderMessage('expired', 1)).toBe(
      'Pasaron 15 minutos sin confirmar el pago y la copia volvió a la tienda.',
    );
  });

  it('speaks in plural when the order has several copies', () => {
    expect(orderMessage('approved', 3)).toBe(
      'Tus láminas ya tienen dueño. Guarda tu número de pedido.',
    );
    expect(orderMessage('declined', 2)).toBe(
      'No se hizo ningún cobro y las copias siguen disponibles para ti.',
    );
    expect(orderMessage('expired', 2)).toBe(
      'Pasaron 15 minutos sin confirmar el pago y las copias volvieron a la tienda.',
    );
  });

  it('keeps messages that do not mention the copies', () => {
    expect(orderMessage('error', 4)).toBe('No se hizo ningún cobro.');
    expect(orderMessage('loading', 2)).toBeNull();
  });

  it('uses the singular copy while the order has no items yet', () => {
    expect(orderMessage('approved', 0)).toBe(
      'Tu lámina ya tiene dueño. Guarda tu número de pedido.',
    );
  });
});

describe('reviewMessage', () => {
  it('names the last copy when there is one', () => {
    expect(reviewMessage(1)).toBe(
      'Tu pago se aprobó, pero la última copia se vendió mientras pagabas. Tu pedido quedó en revisión.',
    );
  });

  it('names the last copies when there are several', () => {
    expect(reviewMessage(2)).toBe(
      'Tu pago se aprobó, pero las últimas copias se vendieron mientras pagabas. Tu pedido quedó en revisión.',
    );
  });
});

describe('worksLabel', () => {
  it('is Obra for one work and Obras for several', () => {
    expect(worksLabel(1)).toBe('Obra');
    expect(worksLabel(2)).toBe('Obras');
  });
});
