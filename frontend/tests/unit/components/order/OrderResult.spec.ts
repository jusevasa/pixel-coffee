import { fakeApi } from '@tests/support/factories/api.fake';
import { aStore } from '@tests/support/factories/store.factory';
import {
  aTransactionItemView,
  aTransactionView,
} from '@tests/support/factories/transaction-view.factory';
import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import OrderResult from '@/components/order/OrderResult.vue';
import type { TransactionView } from '@/services/types/transaction-view';

async function render(
  overrides: Partial<TransactionView> = {},
  polling: 'idle' | 'polling' | 'timeout' | 'error' | 'notFound' = 'idle',
  api = fakeApi(),
  current = true,
) {
  const { store, deps } = aStore({ api });
  const transaction = aTransactionView(overrides);
  if (current) {
    store.commit('payment/ADOPT_TRANSACTION', transaction.id);
    store.commit('payment/SET_STATUS', transaction.status);
  }
  store.commit('payment/SET_TRANSACTION', transaction);
  store.commit('payment/SET_POLLING', polling);
  const result = await renderWithStore(OrderResult, {
    store,
    route: '/pedidos/t1',
    props: { orderId: 't1' },
  });
  const wrapper = result.wrapper;
  return { wrapper, store, deps, router: result.router };
}

describe('OrderResult renders each status', () => {
  it('loading shows the order skeleton as a busy status and no heading', async () => {
    const { store } = aStore({ api: fakeApi() });
    const { wrapper } = await renderWithStore(OrderResult, { store, props: { orderId: 't1' } });
    const status = wrapper.get('[role="status"][aria-busy="true"]');
    expect(status.text()).toContain('Cargando pedido…');
    expect(status.get('.sr-only').text()).toBe('Cargando pedido…');
    expect(status.findAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
    expect(wrapper.find('h1').exists()).toBe(false);
  });

  it('PENDING shows the loader, the waiting copy and the pending reference', async () => {
    const { wrapper } = await render({ status: 'PENDING' }, 'polling');
    const text = wrapper.text();
    expect(text).toContain('Procesando tu pago');
    expect(text).toContain(
      'Estamos confirmando con tu banco. Puede tardar unos segundos. Si cierras o recargas, retomamos donde ibas.',
    );
    expect(text).toContain('Pedido PC-0001 · Pendiente');
    const squares = wrapper.get('[data-testid="loader"]').findAll('i');
    expect(squares).toHaveLength(8);
    expect(squares[0]?.classes()).toContain('motion-safe:animate-pulse');
    expect(squares[0]?.classes()).toContain('motion-reduce:animate-none');
  });

  it('PENDING dims the second half of the loader squares', async () => {
    const { wrapper } = await render({ status: 'PENDING' }, 'polling');
    const squares = wrapper.get('[data-testid="loader"]').findAll('i');
    for (const square of squares.slice(0, 4)) expect(square.classes()).not.toContain('opacity-30');
    for (const square of squares.slice(4, 8)) expect(square.classes()).toContain('opacity-30');
  });

  it('PENDING staggers the loader animation delay by square', async () => {
    const { wrapper } = await render({ status: 'PENDING' }, 'polling');
    const squares = wrapper.get('[data-testid="loader"]').findAll('i');
    expect(squares[0]?.attributes('style')).toContain('animation-delay: 120ms');
    expect(squares[7]?.attributes('style')).toContain('animation-delay: 960ms');
  });

  it('timeout shows Seguimos confirmando and a recheck button that polls again', async () => {
    const getTransaction = vi.fn().mockResolvedValue(aTransactionView({ status: 'APPROVED' }));
    const { wrapper, store } = await render(
      { status: 'PENDING' },
      'timeout',
      fakeApi({ getTransaction }),
    );
    expect(wrapper.text()).toContain('Seguimos confirmando');
    await wrapper.get('[data-testid="recheck"]').trigger('click');
    await flushPromises();
    expect(getTransaction).toHaveBeenCalledWith('t1', { signal: expect.any(AbortSignal) });
    expect(store.state.payment.transaction?.status).toBe('APPROVED');
    expect(wrapper.text()).toContain('¡Pago aprobado!');
  });

  it('APPROVED shows the receipt without promising emails', async () => {
    const { wrapper } = await render({
      status: 'APPROVED',
      items: [aTransactionItemView({ assignedCopies: [4] })],
      gatewayTransactionId: '15113-1702-89',
    });
    const text = wrapper.text();
    expect(text).toContain('¡Pago aprobado!');
    expect(text).toContain('Tu lámina ya tiene dueño. Guarda tu número de pedido.');
    expect(text).not.toContain('correo');
    expect(text).toContain('Aurora · copia #4');
    expect(text).not.toContain(' de 10');
    expect(text).not.toContain('Total pagado');
    expect(wrapper.find('[data-testid="pixel-check"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="pixel-cross"]').exists()).toBe(false);
    expect(text).toContain('Entrega estimada');
    expect(text).toContain('De 2 a 3 días hábiles');
    expect(text).toContain('PC-0001');
    expect(text).toContain('Ref. de pago');
    expect(text).not.toContain('Acquirer');
    expect(text).toContain('15113-1702-89');
    expect(text).toContain('Calle 1 # 2-3, Bogotá');
    expect(text).toContain('Volver a la tienda');
    expect(wrapper.get('dl dt').text()).toBe('Obra');
  });

  it('APPROVED with several works speaks in plural and labels them Obras', async () => {
    const { wrapper } = await render({
      status: 'APPROVED',
      items: [
        aTransactionItemView({ assignedCopies: [4] }),
        aTransactionItemView({
          product: { ...aTransactionItemView().product, id: 'p2', name: 'Moka' },
          assignedCopies: [7],
        }),
      ],
    });
    expect(wrapper.text()).toContain('Tus láminas ya tienen dueño. Guarda tu número de pedido.');
    expect(wrapper.text()).not.toContain('Tu lámina ya tiene dueño');
    expect(wrapper.get('dl dt').text()).toBe('Obras');
  });

  it('APPROVED with several copies of one work speaks in plural and keeps Obra', async () => {
    const { wrapper } = await render({
      status: 'APPROVED',
      items: [aTransactionItemView({ quantity: 2, assignedCopies: [4, 5] })],
    });
    expect(wrapper.text()).toContain('Tus láminas ya tienen dueño. Guarda tu número de pedido.');
    expect(wrapper.get('dl dt').text()).toBe('Obra');
  });

  it('APPROVED with needsReview and several copies names the last copies', async () => {
    const { wrapper } = await render({
      status: 'APPROVED',
      needsReview: true,
      items: [aTransactionItemView({ quantity: 2 })],
    });
    expect(wrapper.text()).toContain(
      'Tu pago se aprobó, pero las últimas copias se vendieron mientras pagabas. Tu pedido quedó en revisión.',
    );
  });

  it('DECLINED with several copies says the copies are still available', async () => {
    const { wrapper } = await render({
      status: 'DECLINED',
      items: [aTransactionItemView({ quantity: 3 })],
    });
    expect(wrapper.text()).toContain(
      'No se hizo ningún cobro y las copias siguen disponibles para ti.',
    );
  });

  it('EXPIRED with several copies says the copies went back to the store', async () => {
    const { wrapper } = await render({
      status: 'EXPIRED',
      items: [aTransactionItemView({ quantity: 2 })],
    });
    expect(wrapper.text()).toContain(
      'Pasaron 15 minutos sin confirmar el pago y las copias volvieron a la tienda.',
    );
  });

  it('APPROVED with needsReview and no copies shows the review notice', async () => {
    const { wrapper } = await render({ status: 'APPROVED', needsReview: true });
    expect(wrapper.text()).toContain(
      'Tu pago se aprobó, pero la última copia se vendió mientras pagabas. Tu pedido quedó en revisión.',
    );
    expect(wrapper.text()).not.toContain('Tu lámina ya tiene dueño');
    expect(wrapper.text()).toContain('Volver a la tienda');
  });

  it('DECLINED names the card brand the way people read it', async () => {
    const { wrapper } = await render({
      status: 'DECLINED',
      card: { brand: 'AMEX', last4: '0005', installments: 1 },
    });
    expect(wrapper.text()).toContain('American Express •••• 0005');
    expect(wrapper.text()).not.toContain('AMEX');
  });

  it('DECLINED shows the bank message, the receipt and both buttons', async () => {
    const { wrapper } = await render({
      status: 'DECLINED',
      card: { brand: 'VISA', last4: '1111', installments: 1 },
    });
    const text = wrapper.text();
    expect(text).toContain('Pago rechazado');
    expect(text).toContain('Tu banco no aprobó la transacción');
    expect(text).toContain('No se hizo ningún cobro y la obra sigue disponible para ti.');
    expect(text).toContain('PC-0001');
    expect(text).toContain('Declinada');
    expect(text).toContain('VISA •••• 1111');
    expect(text).toContain('Intentar con otra tarjeta');
    expect(text).toContain('Volver a la tienda');
  });

  it('VOIDED shows its own reason', async () => {
    const { wrapper } = await render({ status: 'VOIDED' });
    expect(wrapper.text()).toContain('Pago rechazado');
    expect(wrapper.text()).toContain('La transacción fue anulada');
    expect(wrapper.text()).toContain('Anulada');
  });

  it('ERROR shows the failure copy and both buttons', async () => {
    const { wrapper } = await render({ status: 'ERROR' });
    expect(wrapper.text()).toContain('No pudimos completar el pago');
    expect(wrapper.text()).toContain('No se hizo ningún cobro.');
    expect(wrapper.text()).toContain('Intentar con otra tarjeta');
    expect(wrapper.text()).toContain('Volver a la tienda');
  });

  it.each(['DECLINED', 'VOIDED', 'ERROR'] as const)(
    '%s marks the failure with the pixel cross',
    async (status) => {
      const { wrapper } = await render({ status });
      expect(wrapper.find('[data-testid="pixel-cross"]').exists()).toBe(true);
      expect(wrapper.find('[data-testid="pixel-check"]').exists()).toBe(false);
    },
  );

  it.each(['APPROVED', 'DECLINED'] as const)(
    '%s keeps its receipt flat inside the panel, with no second shadow',
    async (status) => {
      const { wrapper } = await render({ status });
      const receipt = wrapper.get('dl');
      expect(receipt.classes()).not.toContain('shadow-hard');
      expect(receipt.classes()).toContain('border-y-2');
    },
  );

  it('EXPIRED shows no mark', async () => {
    const { wrapper } = await render({ status: 'EXPIRED' });
    expect(wrapper.find('[data-testid="pixel-cross"]').exists()).toBe(false);
  });

  it('EXPIRED shows the expired copy and only the store button', async () => {
    const { wrapper } = await render({ status: 'EXPIRED' });
    expect(wrapper.text()).toContain('La reserva venció');
    expect(wrapper.text()).toContain(
      'Pasaron 15 minutos sin confirmar el pago y la copia volvió a la tienda.',
    );
    expect(wrapper.text()).toContain('Volver a la tienda');
    expect(wrapper.text()).not.toContain('Intentar con otra tarjeta');
  });

  it('an unknown order shows its own state with a single button back to the collection', async () => {
    const { store } = aStore();
    store.commit('payment/SET_POLLING', 'notFound');
    const { wrapper, router } = await renderWithStore(OrderResult, {
      store,
      route: '/pedidos/t1',
      props: { orderId: 't1' },
    });
    expect(wrapper.get('h1').text()).toBe('No encontramos ese pedido');
    expect(wrapper.text()).toContain('Revisa el enlace o vuelve a la tienda.');
    expect(wrapper.text()).not.toContain('No pudimos consultar tu pedido');
    const buttons = wrapper.findAll('button');
    expect(buttons.map((item) => item.text())).toEqual(['Volver a la tienda']);
    await buttons[0].trigger('click');
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/'));
  });

  it('network error shows the message and a recheck button', async () => {
    const { store } = aStore();
    store.commit('payment/SET_POLLING', 'error');
    const { wrapper } = await renderWithStore(OrderResult, { store, props: { orderId: 't1' } });
    expect(wrapper.text()).toContain('No pudimos consultar tu pedido');
    expect(wrapper.text()).toContain('Volver a consultar');
  });
});

describe('OrderResult', () => {
  it('approved shows every assigned copy', async () => {
    const { wrapper } = await render({
      status: 'APPROVED',
      items: [aTransactionItemView({ quantity: 2, assignedCopies: [4, 5] })],
    });
    expect(wrapper.text()).toContain('Aurora · copias #4 y #5');
  });

  it('approved renders one line per item with its own copies', async () => {
    const { wrapper } = await render({
      status: 'APPROVED',
      items: [
        aTransactionItemView({ quantity: 2, assignedCopies: [4, 5] }),
        aTransactionItemView({
          product: {
            id: 'p2',
            slug: 'bruma',
            name: 'Bruma',
            imageUrl: '/media/products/bruma.v1.webp',
            stock: 3,
            editionSize: 12,
          },
          assignedCopies: [9],
        }),
      ],
    });
    const lines = wrapper.findAll('[data-testid="order-item"]');
    expect(lines).toHaveLength(2);
    expect(lines[0]?.text()).toBe('Aurora · copias #4 y #5');
    expect(lines[1]?.text()).toBe('Bruma · copia #9');
  });

  it('lists the quantity while a work has no copies yet', async () => {
    const { wrapper } = await render({
      status: 'APPROVED',
      needsReview: true,
      items: [
        aTransactionItemView({ quantity: 1, assignedCopies: [] }),
        aTransactionItemView({
          product: { ...aTransactionItemView().product, id: 'p2', name: 'Bruma' },
          quantity: 2,
          assignedCopies: [],
        }),
      ],
    });
    const lines = wrapper.findAll('[data-testid="order-item"]');
    expect(lines.map((line) => line.text())).toEqual(['Aurora · 1 copia', 'Bruma · 2 copias']);
  });
});

describe('OrderResult back to the store', () => {
  const twoWorks = [
    aTransactionItemView({ quantity: 2, assignedCopies: [4, 5] }),
    aTransactionItemView({
      product: { ...aTransactionItemView().product, id: 'p2', slug: 'bruma', name: 'Bruma' },
      assignedCopies: [9],
    }),
  ];

  function back(wrapper: Awaited<ReturnType<typeof render>>['wrapper']) {
    return wrapper.findAll('button').find((item) => item.text() === 'Volver a la tienda');
  }

  it('for the current order queues the notice, resets the flow and goes to the collection', async () => {
    const { wrapper, store, router } = await render({ status: 'APPROVED', items: twoWorks });
    store.commit('payment/SET_IDEMPOTENCY_KEY', 'key-1');
    await back(wrapper)?.trigger('click');
    await flushPromises();
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('collection'));
    expect(store.state.ui.pendingNotice).toBe(
      'Aurora: las copias #4 y #5 son tuyas. Bruma: la copia #9 es tuya.',
    );
    expect(store.state.payment.transactionId).toBeNull();
    expect(store.state.payment.idempotencyKey).toBeNull();
  });

  it('for an old order queues the notice and leaves an unrelated purchase untouched', async () => {
    const { wrapper, store, router } = await render(
      { status: 'APPROVED', items: twoWorks },
      'idle',
      fakeApi(),
      false,
    );
    store.commit('payment/ADOPT_TRANSACTION', 'other');
    store.commit('payment/SET_IDEMPOTENCY_KEY', 'key-other');
    store.commit('payment/SET_CARD_TOKEN', 'tok-other');
    const dispatch = vi.spyOn(store, 'dispatch');
    await back(wrapper)?.trigger('click');
    await flushPromises();
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('collection'));
    expect(store.state.ui.pendingNotice).toBe(
      'Aurora: las copias #4 y #5 son tuyas. Bruma: la copia #9 es tuya.',
    );
    expect(dispatch).not.toHaveBeenCalledWith('checkout/resetFlow');
    expect(store.state.payment.transactionId).toBe('other');
    expect(store.state.payment.idempotencyKey).toBe('key-other');
    expect(store.state.payment.cardToken).toBe('tok-other');
  });

  it('queues no notice when no work has copies', async () => {
    const { wrapper, store, router } = await render({ status: 'APPROVED', needsReview: true });
    await back(wrapper)?.trigger('click');
    await flushPromises();
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('collection'));
    expect(store.state.ui.pendingNotice).toBeNull();
  });

  it('queues no notice on a rejected order', async () => {
    const { wrapper, store } = await render({ status: 'EXPIRED', items: twoWorks });
    await back(wrapper)?.trigger('click');
    await flushPromises();
    expect(store.state.ui.pendingNotice).toBeNull();
  });

  it('the not-found view goes home without touching the flow', async () => {
    const { store } = aStore();
    store.commit('payment/ADOPT_TRANSACTION', 't1');
    store.commit('payment/SET_POLLING', 'notFound');
    const dispatch = vi.spyOn(store, 'dispatch');
    const { wrapper, router } = await renderWithStore(OrderResult, {
      store,
      route: '/pedidos/x',
      props: { orderId: 'x' },
    });
    await wrapper.get('button').trigger('click');
    await flushPromises();
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('collection'));
    expect(dispatch).not.toHaveBeenCalledWith('checkout/resetFlow');
    expect(store.state.ui.pendingNotice).toBeNull();
  });
});

describe('OrderResult retry with another card', () => {
  function retry(wrapper: Awaited<ReturnType<typeof render>>['wrapper']) {
    return wrapper.findAll('button').find((item) => item.text() === 'Intentar con otra tarjeta');
  }

  it.each(['DECLINED', 'ERROR'] as const)(
    'on the current %s order reopens the card step and goes to pay',
    async (status) => {
      const { wrapper, store, router } = await render({ status });
      const dispatch = vi.spyOn(store, 'dispatch');
      await retry(wrapper)?.trigger('click');
      await flushPromises();
      expect(dispatch).toHaveBeenCalledWith('payment/retryWithNewCard');
      await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('pay'));
    },
  );

  it.each(['DECLINED', 'ERROR'] as const)(
    'on an old %s order offers only the way back and keeps an unrelated purchase',
    async (status) => {
      const { wrapper, store, router } = await render({ status }, 'idle', fakeApi(), false);
      store.commit('payment/ADOPT_TRANSACTION', 'other');
      store.commit('payment/SET_IDEMPOTENCY_KEY', 'key-other');
      store.commit('payment/SET_CARD_TOKEN', 'tok-other');
      await wrapper.vm.$nextTick();
      const dispatch = vi.spyOn(store, 'dispatch');
      expect(retry(wrapper)).toBeUndefined();
      const buttons = wrapper.findAll('button');
      expect(buttons.map((item) => item.text())).toEqual(['Volver a la tienda']);
      await buttons[0]?.trigger('click');
      await flushPromises();
      await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('collection'));
      expect(dispatch).not.toHaveBeenCalledWith('payment/retryWithNewCard');
      expect(dispatch).not.toHaveBeenCalledWith('checkout/resetFlow');
      expect(store.state.payment.idempotencyKey).toBe('key-other');
      expect(store.state.payment.cardToken).toBe('tok-other');
      expect(store.state.payment.transactionId).toBe('other');
    },
  );
});

describe('OrderResult polling', () => {
  it('retry on network error only reads', async () => {
    const getTransaction = vi.fn().mockResolvedValue(
      aTransactionView({
        status: 'APPROVED',
        items: [aTransactionItemView({ assignedCopies: [4] })],
      }),
    );
    const api = fakeApi({ getTransaction });
    const { wrapper, store } = await render({ status: 'PENDING' }, 'error', api);
    expect(wrapper.text()).toContain('No pudimos consultar tu pedido');
    await wrapper.get('[data-testid="recheck"]').trigger('click');
    await flushPromises();
    expect(getTransaction).toHaveBeenCalledWith('t1', { signal: expect.any(AbortSignal) });
    expect(api.createTransaction).not.toHaveBeenCalled();
    expect(store.state.payment.polling).toBe('idle');
    expect(wrapper.text()).toContain('¡Pago aprobado!');
  });
});
