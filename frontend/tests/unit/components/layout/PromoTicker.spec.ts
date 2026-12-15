import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PromoTicker from '@/components/layout/PromoTicker.vue';

const MESSAGE =
  'Copias numeradas ✦ Envío a toda Colombia ✦ Pago seguro con tarjeta ✦ Ediciones limitadas';

describe('PromoTicker', () => {
  it('shows the message once visible and once in an aria-hidden copy', () => {
    const wrapper = mount(PromoTicker);
    const copies = wrapper.findAll('span').filter((span) => span.text() === MESSAGE);
    expect(copies).toHaveLength(2);
    expect(copies.filter((copy) => copy.attributes('aria-hidden') === 'true')).toHaveLength(1);
  });

  it('moves with the marquee and stops under reduced motion', () => {
    const wrapper = mount(PromoTicker);
    const moving = wrapper.get('[data-testid="ticker-track"]');
    expect(moving.classes()).toContain('animate-marquee');
    expect(moving.classes()).toContain('motion-reduce:animate-none');
  });
});
