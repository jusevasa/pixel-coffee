import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import HeaderSearch from '@/components/layout/HeaderSearch.vue';

async function render(route = '/') {
  const result = await renderWithStore(HeaderSearch, { route, attach: true });
  return result;
}

function desktopInput(wrapper: Awaited<ReturnType<typeof render>>['wrapper']) {
  return wrapper.get('[data-testid="header-search"] input');
}

describe('HeaderSearch', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('waits 300 ms after typing before updating the URL', async () => {
    const { wrapper, router } = await render();
    const replace = vi.spyOn(router, 'replace');
    await desktopInput(wrapper).setValue('tinto');
    await vi.advanceTimersByTimeAsync(299);
    expect(router.currentRoute.value.fullPath).toBe('/');
    await vi.advanceTimersByTimeAsync(1);
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ q: 'tinto' });
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it('keeps the filters already in the URL', async () => {
    const { wrapper, router } = await render('/?availability=low');
    await desktopInput(wrapper).setValue('gato');
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ q: 'gato', availability: 'low' });
  });

  it('goes to the home from another page', async () => {
    const { wrapper, router } = await render('/obras/tinto-espacial');
    const push = vi.spyOn(router, 'push');
    await desktopInput(wrapper).setValue('gato');
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(push).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.fullPath).toBe('/?q=gato');
  });

  it('searches at once on Enter', async () => {
    const { wrapper, router } = await render();
    await desktopInput(wrapper).setValue('gato');
    await wrapper.get('[data-testid="header-search"] form').trigger('submit');
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ q: 'gato' });
  });

  it('cancels a pending search when the route changes', async () => {
    const { wrapper, router } = await render();
    await desktopInput(wrapper).setValue('gato');
    await router.push('/obras/tinto-espacial');
    await flushPromises();
    await vi.runAllTimersAsync();
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe('/obras/tinto-espacial');
  });

  it('keeps a trailing space in the input after the URL updates', async () => {
    const { wrapper, router } = await render();
    await desktopInput(wrapper).setValue('gato ');
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ q: 'gato' });
    expect((desktopInput(wrapper).element as HTMLInputElement).value).toBe('gato ');
  });

  it('keeps typing while the URL update is in flight', async () => {
    const { wrapper, router } = await render();
    await desktopInput(wrapper).setValue('gato');
    vi.advanceTimersByTime(300);
    expect(router.currentRoute.value.query).toEqual({});
    await desktopInput(wrapper).setValue('gato negro');
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ q: 'gato' });
    expect((desktopInput(wrapper).element as HTMLInputElement).value).toBe('gato negro');
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ q: 'gato negro' });
  });

  it('keeps the typed text when a filter changes the URL while typing', async () => {
    const { wrapper, router } = await render();
    await desktopInput(wrapper).setValue('gato');
    await router.replace({ query: { availability: 'low' } });
    await flushPromises();
    expect((desktopInput(wrapper).element as HTMLInputElement).value).toBe('gato');
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ q: 'gato', availability: 'low' });
  });

  it('searches the text typed while going to the home', async () => {
    const { wrapper, router } = await render('/obras/tinto-espacial');
    await desktopInput(wrapper).setValue('gato');
    vi.advanceTimersByTime(300);
    await desktopInput(wrapper).setValue('gato negro');
    await flushPromises();
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ q: 'gato negro' });
  });

  it('follows the URL when it changes', async () => {
    const { wrapper, router } = await render();
    await router.push('/?q=moka');
    await flushPromises();
    expect((desktopInput(wrapper).element as HTMLInputElement).value).toBe('moka');
  });

  it('does not navigate when the route clears the text', async () => {
    const { wrapper, router } = await render('/?q=moka');
    await router.push('/obras/tinto-espacial');
    await flushPromises();
    expect((desktopInput(wrapper).element as HTMLInputElement).value).toBe('');
    await vi.runAllTimersAsync();
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe('/obras/tinto-espacial');
  });

  it('drops q when the text is cleared', async () => {
    const { wrapper, router } = await render('/?q=gato');
    await desktopInput(wrapper).setValue('');
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe('/');
  });

  describe('phone bar', () => {
    it('opens from the toggle, focuses the input and reports it expanded', async () => {
      const { wrapper } = await render();
      const toggle = wrapper.get('[data-testid="mobile-search-toggle"]');
      expect(toggle.attributes('aria-label')).toBe('Buscar obra');
      expect(toggle.attributes('aria-expanded')).toBe('false');
      expect(wrapper.find('[data-testid="mobile-search"]').exists()).toBe(false);
      await toggle.trigger('click');
      await flushPromises();
      expect(toggle.attributes('aria-expanded')).toBe('true');
      const input = wrapper.get('[data-testid="mobile-search"] input');
      expect(document.activeElement).toBe(input.element);
    });

    it('closes with the close button, clears q and returns focus to the toggle', async () => {
      const { wrapper, router } = await render('/?q=gato');
      const close = wrapper.get(
        '[data-testid="mobile-search"] button[aria-label="Cerrar búsqueda"]',
      );
      await close.trigger('click');
      await flushPromises();
      expect(wrapper.find('[data-testid="mobile-search"]').exists()).toBe(false);
      expect(router.currentRoute.value.query).toEqual({});
      expect(document.activeElement).toBe(
        wrapper.get('[data-testid="mobile-search-toggle"]').element,
      );
    });

    it('closes with Escape, clears q and returns focus to the toggle', async () => {
      const { wrapper, router } = await render('/?q=gato');
      await wrapper
        .get('[data-testid="mobile-search"] input')
        .trigger('keydown', { key: 'Escape' });
      await flushPromises();
      expect(wrapper.find('[data-testid="mobile-search"]').exists()).toBe(false);
      expect(router.currentRoute.value.query).toEqual({});
      expect(document.activeElement).toBe(
        wrapper.get('[data-testid="mobile-search-toggle"]').element,
      );
    });

    it('starts open with the text when the URL has q', async () => {
      const { wrapper } = await render('/?q=gato');
      const input = wrapper.get('[data-testid="mobile-search"] input');
      expect((input.element as HTMLInputElement).value).toBe('gato');
    });

    it('closes when navigating to a product page', async () => {
      const { wrapper, router } = await render('/?q=gato');
      await router.push('/obras/tinto-espacial');
      await flushPromises();
      expect(wrapper.find('[data-testid="mobile-search"]').exists()).toBe(false);
    });
  });
});
