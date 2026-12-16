import { aProduct } from '@tests/support/factories/product.factory';
import { memoryStorage } from '@tests/support/factories/storage.fakes';
import { filledStore, NOW } from '@tests/support/persistence.fixtures';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory } from 'vue-router';
import { boot } from '@/boot';
import { CART_STORAGE_KEY } from '@/store/persistence/cart-persistence';

const PAYMENT_CONFIG_PATH = '/payments/config';

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function fetchWith(paymentConfig: () => Promise<Response>) {
  return vi.fn((url: string) => {
    if (url.endsWith(PAYMENT_CONFIG_PATH)) return paymentConfig();
    if (url.endsWith('/payments/acceptance-tokens')) return Promise.reject(new Error('down'));
    return Promise.resolve(jsonResponse([aProduct()]));
  });
}

async function bootInto(
  target: Element,
  fetchFn: ReturnType<typeof fetchWith>,
  path = '/',
  storage: Storage | null = null,
  storageEvents: EventTarget | null = null,
) {
  const history = createMemoryHistory();
  history.replace(path);
  return boot({
    env: { VITE_API_BASE_URL: 'http://api.test/v1/' },
    storage,
    storageEvents,
    fetchFn: fetchFn as unknown as typeof fetch,
    target,
    history,
  });
}

describe('boot', () => {
  let target: HTMLElement;

  beforeEach(() => {
    target = document.createElement('div');
    document.body.append(target);
  });

  afterEach(() => {
    vi.useRealTimers();
    target.remove();
  });

  it('mounts the catalog while the payment config has not settled', async () => {
    const fetchFn = fetchWith(() => new Promise<Response>(() => undefined));
    const { store } = await bootInto(target, fetchFn);
    void store.dispatch('payment/loadAcceptanceLinks');
    await flushPromises();
    expect(fetchFn.mock.calls.some(([url]) => url.endsWith(PAYMENT_CONFIG_PATH))).toBe(true);
    expect(target.querySelector('h1')?.textContent).toBe('Café en píxeles, para tu pared');
    expect(target.textContent).toContain('Aurora');
  });

  it('mounts the catalog when the payment config rejects', async () => {
    const fetchFn = fetchWith(() => Promise.reject(new Error('down')));
    const { store } = await bootInto(target, fetchFn);
    await store.dispatch('payment/loadAcceptanceLinks');
    await flushPromises();
    expect(fetchFn.mock.calls.some(([url]) => url.endsWith(PAYMENT_CONFIG_PATH))).toBe(true);
    expect(target.querySelector('h1')?.textContent).toBe('Café en píxeles, para tu pared');
    expect(target.textContent).toContain('Aurora');
  });

  it('talks to the configured API base without a trailing slash', async () => {
    const fetchFn = fetchWith(() => new Promise<Response>(() => undefined));
    await bootInto(target, fetchFn);
    await flushPromises();
    expect(fetchFn.mock.calls[0][0]).toBe('http://api.test/v1/products');
  });

  it('waits for the router before mounting', async () => {
    const fetchFn = fetchWith(() => new Promise<Response>(() => undefined));
    const { router } = await bootInto(target, fetchFn, '/obras/aurora');
    expect(router.currentRoute.value.name).toBe('product');
    expect(target.innerHTML).not.toBe('');
  });

  it('resumes an order in progress from the saved storage', async () => {
    const storage = memoryStorage();
    const { store } = await filledStore(storage);
    store.commit('payment/ADOPT_TRANSACTION', 't1');
    store.commit('payment/SET_STATUS', 'PENDING');
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    const fetchFn = fetchWith(() => new Promise<Response>(() => undefined));
    const { router } = await bootInto(target, fetchFn, '/', storage);
    expect(router.currentRoute.value.name).toBe('order');
    expect(router.currentRoute.value.params.id).toBe('t1');
  });

  it('removes the legacy v1 key with its old personal data, token and key', async () => {
    const storage = memoryStorage({
      'pixel-coffee:v1': JSON.stringify({ payment: { cardToken: 'tok_viejo' } }),
      [CART_STORAGE_KEY]: 'carrito',
    });
    const fetchFn = fetchWith(() => new Promise<Response>(() => undefined));
    await bootInto(target, fetchFn, '/', storage);
    expect(storage.getItem('pixel-coffee:v1')).toBeNull();
    expect(storage.getItem(CART_STORAGE_KEY)).toBe('carrito');
  });

  it('follows the cart of another tab through the storage events it is given', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    const storageEvents = new EventTarget();
    const fetchFn = fetchWith(() => new Promise<Response>(() => undefined));
    const { store } = await bootInto(target, fetchFn, '/', memoryStorage(), storageEvents);
    storageEvents.dispatchEvent(
      new StorageEvent('storage', {
        key: CART_STORAGE_KEY,
        newValue: JSON.stringify({
          version: 1,
          changedAt: NOW.toISOString(),
          items: [{ productId: 'p1', quantity: 1 }],
        }),
      }),
    );
    expect(store.state.cart.items).toEqual([{ productId: 'p1', quantity: 1 }]);
  });

  it('stays on the collection when the stored payment page is only half done', async () => {
    const storage = memoryStorage();
    await filledStore(storage);
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    const fetchFn = fetchWith(() => new Promise<Response>(() => undefined));
    const { router } = await bootInto(target, fetchFn, '/', storage);
    expect(router.currentRoute.value.name).toBe('collection');
  });

  it('opens in English when the browser prefers it and nothing is stored', async () => {
    const fetchFn = fetchWith(() => new Promise<Response>(() => undefined));
    const { store } = await boot({
      env: { VITE_API_BASE_URL: 'http://api.test/v1/' },
      storage: memoryStorage(),
      languages: ['en-US'],
      fetchFn: fetchFn as unknown as typeof fetch,
      target,
      history: createMemoryHistory(),
    });
    expect(store.state.ui.locale).toBe('en');
    expect(target.textContent).toContain('Skip to content');
  });
});
