import { fakeApi } from '@tests/support/factories/api.fake';
import { aStore } from '@tests/support/factories/store.factory';
import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import TermsField from '@/components/checkout/TermsField.vue';

describe('TermsField', () => {
  it('shows the provider links and writes the acceptance', async () => {
    const { store } = aStore();
    await store.dispatch('payment/loadAcceptanceLinks');
    const { wrapper } = await renderWithStore(TermsField, { store });
    const label = wrapper.get('[data-testid="terms-label"]');
    const links = label.findAll('a');
    expect(links.map((link) => link.attributes('href'))).toEqual([
      'https://example.com/acc',
      'https://example.com/per',
    ]);
    expect(links.every((link) => link.attributes('rel') === 'noopener noreferrer')).toBe(true);
    await wrapper.get('[data-testid="terms-checkbox"]').trigger('click');
    expect(store.state.checkout.acceptedTerms).toBe(true);
    expect(store.state.checkout.termsTouched).toBe(true);
  });

  it('shows the terms error once touched and unchecked', async () => {
    const { store } = aStore();
    await store.dispatch('payment/loadAcceptanceLinks');
    const { wrapper } = await renderWithStore(TermsField, { store });
    expect(wrapper.text()).not.toContain('Debes aceptar');
    await store.dispatch('checkout/touchTerms');
    await flushPromises();
    expect(wrapper.text()).toContain('Debes aceptar los términos para continuar');
    expect(wrapper.get('[data-testid="terms-checkbox"]').attributes('aria-invalid')).toBe('true');
  });

  it('offers a retry when the links fail to load', async () => {
    const getAcceptanceTokens = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue({
      acceptanceToken: 'a',
      acceptancePermalink: 'https://example.com/acc',
      personalAuthToken: 'p',
      personalAuthPermalink: 'https://example.com/per',
    });
    const { store } = aStore({ api: fakeApi({ getAcceptanceTokens }) });
    await store.dispatch('payment/loadAcceptanceLinks');
    const { wrapper } = await renderWithStore(TermsField, { store });
    expect(wrapper.text()).toContain('No pudimos cargar los términos');
    await wrapper.get('[data-testid="terms-retry"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-testid="terms-retry"]').exists()).toBe(false);
    expect(wrapper.findAll('a')).toHaveLength(2);
  });
});
