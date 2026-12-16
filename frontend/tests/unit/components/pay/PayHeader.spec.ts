import { renderWithStore } from '@tests/support/render';
import { describe, expect, it } from 'vitest';
import PayHeader from '@/components/pay/PayHeader.vue';

describe('PayHeader', () => {
  it('shows the logo and the secure payment label', async () => {
    const { wrapper } = await renderWithStore(PayHeader);
    expect(wrapper.text()).toContain('Pixel Coffee');
    expect(wrapper.text()).toContain('Pago seguro');
    expect(wrapper.text()).not.toContain('Colección');
  });

  it('holds the language switch', async () => {
    const { wrapper } = await renderWithStore(PayHeader);
    expect(wrapper.find('[data-testid="locale-switch"]').exists()).toBe(true);
  });
});
