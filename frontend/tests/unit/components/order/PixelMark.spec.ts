import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PixelMark from '@/components/order/PixelMark.vue';

describe('PixelMark', () => {
  it('draws the check pixel by pixel and then hops', () => {
    const wrapper = mount(PixelMark, { props: { kind: 'check' } });
    const svg = wrapper.get('[data-testid="pixel-check"]');
    expect(svg.classes()).toContain('text-primary');
    expect(svg.classes()).toContain('motion-safe:animate-mark-hop');
    expect(svg.attributes('style')).toContain('animation-delay: 490ms');
    const pixels = svg.findAll('rect');
    expect(pixels).toHaveLength(7);
    expect(pixels[2].classes()).toContain('motion-safe:animate-pixel-in');
    expect(pixels[2].attributes('style')).toContain('animation-delay: 140ms');
  });

  it('draws the cross in the destructive colour and then shakes', () => {
    const wrapper = mount(PixelMark, { props: { kind: 'cross' } });
    const svg = wrapper.get('[data-testid="pixel-cross"]');
    expect(svg.classes()).toContain('text-destructive');
    expect(svg.classes()).toContain('motion-safe:animate-mark-shake');
    expect(svg.attributes('style')).toContain('animation-delay: 840ms');
    expect(svg.findAll('rect')).toHaveLength(12);
    expect(svg.attributes('aria-hidden')).toBe('true');
  });
});
