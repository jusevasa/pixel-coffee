import { memoryStorage, throwingStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import { atReview } from '@tests/support/pay-flow.fixtures';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentLocale } from '@/i18n';
import { LOCALE_STORAGE_KEY } from '@/i18n/locale.constants';
import { STORAGE_KEY } from '@/store/persistence/persistence.constants';

function otherTabWrites(events: EventTarget, key: string, newValue: string | null) {
  events.dispatchEvent(new StorageEvent('storage', { key, newValue }));
}

describe('locale in the ui store', () => {
  afterEach(() => {
    document.documentElement.lang = 'es';
  });

  describe('at start', () => {
    it('uses the stored locale', () => {
      const { store } = aStore({ storage: memoryStorage({ [LOCALE_STORAGE_KEY]: 'en' }) });
      expect(store.state.ui.locale).toBe('en');
      expect(currentLocale()).toBe('en');
      expect(document.documentElement.lang).toBe('en');
    });

    it('detects English from the browser when nothing is stored', () => {
      const { store } = aStore({ storage: memoryStorage(), languages: ['en-GB'] });
      expect(store.state.ui.locale).toBe('en');
    });

    it('defaults to Spanish with nothing stored and no languages', () => {
      const { store } = aStore({ storage: memoryStorage() });
      expect(store.state.ui.locale).toBe('es');
      expect(currentLocale()).toBe('es');
      expect(document.documentElement.lang).toBe('es');
    });

    it('does not write the detected locale to storage', () => {
      const storage = memoryStorage();
      const setItem = vi.spyOn(storage, 'setItem');
      aStore({ storage, languages: ['en-US'] });
      expect(setItem).not.toHaveBeenCalledWith(LOCALE_STORAGE_KEY, expect.anything());
    });

    it('starts in Spanish when storage throws', () => {
      const { store } = aStore({ storage: throwingStorage() });
      expect(store.state.ui.locale).toBe('es');
    });
  });

  describe('changeLocale', () => {
    it('switches i18n, the html lang and stores the choice under its own key', async () => {
      const storage = memoryStorage();
      const { store } = aStore({ storage });
      const flowBefore = storage.getItem(STORAGE_KEY);
      await store.dispatch('ui/changeLocale', 'en');
      expect(store.state.ui.locale).toBe('en');
      expect(currentLocale()).toBe('en');
      expect(document.documentElement.lang).toBe('en');
      expect(storage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
      expect(storage.getItem(STORAGE_KEY)).toBe(flowBefore);
    });

    it('switches in memory when storage throws', async () => {
      const { store } = aStore({ storage: throwingStorage() });
      await store.dispatch('ui/changeLocale', 'en');
      expect(store.state.ui.locale).toBe('en');
      expect(currentLocale()).toBe('en');
    });

    it('leaves the cart, the checkout and the payment untouched mid-checkout', async () => {
      const { store } = await atReview({ deps: { storage: memoryStorage() } });
      const before = JSON.parse(
        JSON.stringify({
          cart: store.state.cart,
          checkout: store.state.checkout,
          payment: store.state.payment,
        }),
      );
      await store.dispatch('ui/changeLocale', 'en');
      const after = JSON.parse(
        JSON.stringify({
          cart: store.state.cart,
          checkout: store.state.checkout,
          payment: store.state.payment,
        }),
      );
      expect(after).toEqual(before);
    });
  });

  describe('across tabs', () => {
    it('takes the locale another tab chose without writing it back', () => {
      const storage = memoryStorage();
      const storageEvents = new EventTarget();
      const { store } = aStore({ storage, storageEvents });
      const setItem = vi.spyOn(storage, 'setItem');
      otherTabWrites(storageEvents, LOCALE_STORAGE_KEY, 'en');
      expect(store.state.ui.locale).toBe('en');
      expect(currentLocale()).toBe('en');
      expect(setItem).not.toHaveBeenCalledWith(LOCALE_STORAGE_KEY, expect.anything());
    });

    it('ignores an invalid locale from another tab', () => {
      const storageEvents = new EventTarget();
      const { store } = aStore({ storage: memoryStorage(), storageEvents });
      otherTabWrites(storageEvents, LOCALE_STORAGE_KEY, 'xx');
      expect(store.state.ui.locale).toBe('es');
    });
  });
});
