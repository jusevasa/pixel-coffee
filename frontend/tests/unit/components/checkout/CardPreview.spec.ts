import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CardPreview from '@/components/checkout/CardPreview.vue';
import type { CardBrand } from '@/domain/card/card.types';

function render(brand: CardBrand | null) {
  return mount(CardPreview, { props: { number: '', holder: '', expiry: '', brand } });
}

describe('CardPreview', () => {
  it('dims the Mastercard logo when the brand is VISA', () => {
    const wrapper = render('VISA');
    expect(wrapper.get('[data-testid="badge-mastercard"]').classes()).toContain('opacity-30');
    expect(wrapper.get('[data-testid="badge-visa"]').classes()).not.toContain('opacity-30');
  });

  it('dims the VISA logo when the brand is MASTERCARD', () => {
    const wrapper = render('MASTERCARD');
    expect(wrapper.get('[data-testid="badge-visa"]').classes()).toContain('opacity-30');
    expect(wrapper.get('[data-testid="badge-mastercard"]').classes()).not.toContain('opacity-30');
  });

  it('shows the AMEX badge and dims the others for American Express', () => {
    const wrapper = render('AMEX');
    expect(wrapper.get('[data-testid="badge-amex"]').attributes('data-dimmed')).toBe('false');
    expect(wrapper.get('[data-testid="badge-visa"]').classes()).toContain('opacity-30');
    expect(wrapper.get('[data-testid="badge-mastercard"]').classes()).toContain('opacity-30');
    expect(render('VISA').get('[data-testid="badge-amex"]').attributes('data-dimmed')).toBe('true');
  });

  it('dims neither logo when the brand is unknown', () => {
    const wrapper = render(null);
    expect(wrapper.get('[data-testid="badge-visa"]').classes()).not.toContain('opacity-30');
    expect(wrapper.get('[data-testid="badge-mastercard"]').classes()).not.toContain('opacity-30');
  });
});
