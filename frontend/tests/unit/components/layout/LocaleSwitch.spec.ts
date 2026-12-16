import { renderWithStore } from '@tests/support/render';
import { describe, expect, it, vi } from 'vitest';
import LocaleSwitch from '@/components/layout/LocaleSwitch.vue';
import PayHeader from '@/components/pay/PayHeader.vue';

function buttons(wrapper: Awaited<ReturnType<typeof renderWithStore>>['wrapper']) {
  const [es, en] = wrapper.findAll('button');
  return { es, en };
}

describe('LocaleSwitch', () => {
  it('is a group named Idioma with ES pressed and EN not pressed', async () => {
    const { wrapper } = await renderWithStore(LocaleSwitch);
    const group = wrapper.get('[role="group"]');
    expect(group.attributes('aria-label')).toBe('Idioma');
    const { es, en } = buttons(wrapper);
    expect(es.text()).toBe('ES');
    expect(en.text()).toBe('EN');
    expect(es.attributes('aria-label')).toBe('Español');
    expect(en.attributes('aria-label')).toBe('English');
    expect(es.attributes('aria-pressed')).toBe('true');
    expect(en.attributes('aria-pressed')).toBe('false');
  });

  it('marks each button with the language of its own name', async () => {
    const { wrapper } = await renderWithStore(LocaleSwitch);
    const { es, en } = buttons(wrapper);
    expect(es.attributes('lang')).toBe('es');
    expect(en.attributes('lang')).toBe('en');
  });

  it('switches to English when EN is clicked', async () => {
    const { wrapper, store } = await renderWithStore(LocaleSwitch);
    const dispatch = vi.spyOn(store, 'dispatch');
    await buttons(wrapper).en.trigger('click');
    expect(dispatch).toHaveBeenCalledWith('ui/changeLocale', 'en');
    expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe('Language');
    expect(buttons(wrapper).en.attributes('aria-pressed')).toBe('true');
    expect(buttons(wrapper).es.attributes('aria-pressed')).toBe('false');
  });

  it('does nothing when the active language is clicked', async () => {
    const { wrapper, store } = await renderWithStore(LocaleSwitch);
    const dispatch = vi.spyOn(store, 'dispatch');
    await buttons(wrapper).es.trigger('click');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('translates the pay header after switching', async () => {
    const { wrapper } = await renderWithStore(PayHeader);
    expect(wrapper.text()).toContain('Pago seguro');
    await buttons(wrapper).en.trigger('click');
    expect(wrapper.text()).toContain('Secure checkout');
    expect(wrapper.get('a[href="/"]').attributes('aria-label')).toBe(
      'Pixel Coffee, go to the collection',
    );
  });
});
