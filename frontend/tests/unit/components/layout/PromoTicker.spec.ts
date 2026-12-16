import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PromoTicker from '@/components/layout/PromoTicker.vue';

const MESSAGE =
  'Copias numeradas ✦ Envío a toda Colombia ✦ Pago seguro con tarjeta ✦ Ediciones limitadas';

describe('PromoTicker', () => {
  it('shows the message once visible and five times in aria-hidden copies', () => {
    const wrapper = mount(PromoTicker);
    const copies = wrapper.findAll('span').filter((span) => span.text() === MESSAGE);
    expect(copies).toHaveLength(6);
    expect(copies[0]?.attributes('aria-hidden')).toBeUndefined();
    expect(copies.filter((copy) => copy.attributes('aria-hidden') === undefined)).toHaveLength(1);
    expect(copies.filter((copy) => copy.attributes('aria-hidden') === 'true')).toHaveLength(5);
  });

  it('moves with the marquee and stops under reduced motion', () => {
    const wrapper = mount(PromoTicker);
    const moving = wrapper.get('[data-testid="ticker-track"]');
    expect(moving.classes()).toContain('animate-marquee');
    expect(moving.classes()).toContain('motion-reduce:animate-none');
  });
});

describe('PromoTicker pause', () => {
  it('pauses and resumes the marquee from its button', async () => {
    const wrapper = mount(PromoTicker);
    const toggle = wrapper.get('[data-testid="ticker-toggle"]');
    const track = () => wrapper.get('[data-testid="ticker-track"]');
    expect(toggle.attributes('aria-label')).toBe('Pausar anuncio');
    expect(track().classes()).not.toContain('[animation-play-state:paused]');
    await toggle.trigger('click');
    expect(toggle.attributes('aria-label')).toBe('Reanudar anuncio');
    expect(track().classes()).toContain('[animation-play-state:paused]');
    await toggle.trigger('click');
    expect(toggle.attributes('aria-label')).toBe('Pausar anuncio');
  });
});
