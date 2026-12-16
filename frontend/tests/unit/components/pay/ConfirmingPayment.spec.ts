import { inCart } from '@tests/support/pay-flow.fixtures';
import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ConfirmingPayment from '@/components/pay/ConfirmingPayment.vue';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import type { AppActions } from '@/store/types/app-store';

function replaying(results: (string | null)[]) {
  return async () => {
    const { store } = await inCart();
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    const real = store.dispatch.bind(store);
    const queue = [...results];
    vi.spyOn(store, 'dispatch').mockImplementation((<K extends keyof AppActions>(
      type: K,
      ...args: Parameters<AppActions[K]>
    ) =>
      type === 'payment/replayUntilSettled'
        ? Promise.resolve(queue.shift() ?? null)
        : real(type, ...args)) as typeof store.dispatch);
    return store;
  };
}

describe('ConfirmingPayment', () => {
  it('says it is confirming and emits the order id once settled', async () => {
    const store = await replaying(['t9'])();
    const { wrapper } = await renderWithStore(ConfirmingPayment, { store });
    expect(wrapper.text()).toContain('Estamos confirmando tu pago anterior');
    expect(wrapper.emitted('settled')).toEqual([['t9']]);
  });

  it('hides the error while it replays', async () => {
    const store = await replaying([])();
    store.commit('payment/SET_ERROR', 'Texto del error');
    let release: (value: string | null) => void = () => undefined;
    const real = store.dispatch;
    vi.spyOn(store, 'dispatch').mockImplementation((<K extends keyof AppActions>(
      type: K,
      ...args: Parameters<AppActions[K]>
    ) =>
      type === 'payment/replayUntilSettled'
        ? new Promise<string | null>((resolve) => {
            release = resolve;
          })
        : real(type, ...args)) as typeof store.dispatch);
    const { wrapper } = await renderWithStore(ConfirmingPayment, { store });
    expect(wrapper.text()).toContain('Si cierras o recargas, retomamos donde ibas.');
    expect(wrapper.text()).not.toContain('No cierres esta página');
    expect(wrapper.text()).not.toContain('Texto del error');
    expect(wrapper.find('[data-testid="replay-retry"]').exists()).toBe(false);
    release(null);
    await flushPromises();
    expect(wrapper.find('[data-testid="replay-retry"]').exists()).toBe(true);
  });

  it('offers to try again when it could not settle and runs the replay again', async () => {
    const store = await replaying([null, 't5'])();
    const { wrapper } = await renderWithStore(ConfirmingPayment, { store });
    const retry = wrapper.get('[data-testid="replay-retry"]');
    expect(retry.text()).toBe('Volver a intentar');
    expect(wrapper.text()).not.toContain(FAILURE_COPY.pay.byCode.IDEMPOTENCY_CONFLICT);
    await retry.trigger('click');
    await flushPromises();
    expect(wrapper.emitted('settled')).toEqual([['t5']]);
  });

  it('tells the view it can leave when the attempt was cleared without an order', async () => {
    const { store } = await inCart();
    const real = store.dispatch.bind(store);
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    vi.spyOn(store, 'dispatch').mockImplementation((<K extends keyof AppActions>(
      type: K,
      ...args: Parameters<AppActions[K]>
    ) => {
      if (type !== 'payment/replayUntilSettled') return real(type, ...args);
      store.commit('payment/SET_PAY_ATTEMPTED', false);
      return Promise.resolve(null);
    }) as typeof store.dispatch);
    const { wrapper } = await renderWithStore(ConfirmingPayment, { store });
    expect(wrapper.emitted('released')).toHaveLength(1);
    expect(wrapper.emitted('settled')).toBeUndefined();
  });

  it('shows the idempotency conflict copy above the retry button', async () => {
    const store = await replaying([null])();
    store.commit('payment/SET_ERROR', FAILURE_COPY.pay.byCode.IDEMPOTENCY_CONFLICT);
    const { wrapper } = await renderWithStore(ConfirmingPayment, { store });
    expect(wrapper.get('[role="alert"]').text()).toBe(FAILURE_COPY.pay.byCode.IDEMPOTENCY_CONFLICT);
  });

  it('keeps the idempotency conflict copy after switching language', async () => {
    const store = await replaying([null])();
    const spanish = FAILURE_COPY.pay.byCode.IDEMPOTENCY_CONFLICT;
    store.commit('payment/SET_ERROR', spanish);
    const { wrapper } = await renderWithStore(ConfirmingPayment, { store });
    await store.dispatch('ui/changeLocale', 'en');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe(spanish);
  });

  it('takes the focus to its heading when it replaces the pay button', async () => {
    const store = await replaying([null])();
    const { wrapper } = await renderWithStore(ConfirmingPayment, { store, attach: true });
    const heading = wrapper.get('h1');
    expect(heading.attributes('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(heading.element);
    wrapper.unmount();
  });
});
