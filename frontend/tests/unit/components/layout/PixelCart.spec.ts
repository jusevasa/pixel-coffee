import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PixelCart from '@/components/layout/PixelCart.vue';

describe('PixelCart', () => {
  it('renders a hidden crisp pixel cart', () => {
    const svg = mount(PixelCart).get('svg');
    expect(svg.attributes('aria-hidden')).toBe('true');
    expect(svg.attributes('shape-rendering')).toBe('crispEdges');
    expect(svg.findAll('rect').length).toBeGreaterThan(0);
  });
});
