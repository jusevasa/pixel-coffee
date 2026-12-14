import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it } from 'vitest';

describe('checkout/card module', () => {
  it('visibleErrors is empty until a field is touched or submitted', async () => {
    const { store } = aStore();
    expect(store.getters['checkout/card/visibleErrors']).toEqual({});
    await store.dispatch('checkout/card/touch', 'number');
    expect(Object.keys(store.getters['checkout/card/visibleErrors'])).toEqual(['number']);
    await store.dispatch('checkout/card/submit');
    expect(Object.keys(store.getters['checkout/card/visibleErrors']).length).toBeGreaterThan(1);
  });

  it('submit marks everything and returns validity', async () => {
    const { store } = aStore();
    expect(await store.dispatch('checkout/card/submit')).toBe(false);
    expect(store.state.checkout.card.submitted).toBe(true);
    await store.dispatch('checkout/card/update', {
      number: '4242 4242 4242 4242',
      holder: 'Ana Pérez',
      expiry: '12/30',
      cvc: '123',
    });
    expect(store.getters['checkout/card/valid']).toBe(true);
    expect(await store.dispatch('checkout/card/submit')).toBe(true);
  });

  it('brand follows the typed number', async () => {
    const { store } = aStore();
    expect(store.getters['checkout/card/brand']).toBeNull();
    await store.dispatch('checkout/card/update', { number: '4242 4242' });
    expect(store.getters['checkout/card/brand']).toBe('VISA');
    await store.dispatch('checkout/card/update', { number: '5555 5555' });
    expect(store.getters['checkout/card/brand']).toBe('MASTERCARD');
  });

  it('clear wipes number, expiry and cvc', async () => {
    const { store } = aStore();
    expect(store.getters['checkout/card/isEmpty']).toBe(true);
    await store.dispatch('checkout/card/update', {
      number: '4242424242424242',
      expiry: '12/30',
      cvc: '123',
    });
    expect(store.getters['checkout/card/isEmpty']).toBe(false);
    await store.dispatch('checkout/card/clear');
    const card = store.state.checkout.card;
    expect([card.number, card.expiry, card.cvc]).toEqual(['', '', '']);
    expect(card.touched).toEqual({});
  });
});
