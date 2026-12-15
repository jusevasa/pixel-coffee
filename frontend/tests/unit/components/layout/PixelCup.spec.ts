import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PixelCup from '@/components/layout/PixelCup.vue';

describe('PixelCup', () => {
  it('renders a hidden crisp 12x12 cup of the given size', () => {
    const wrapper = mount(PixelCup, { props: { size: 64 } });
    const svg = wrapper.get('svg');
    expect(svg.attributes('aria-hidden')).toBe('true');
    expect(svg.attributes('shape-rendering')).toBe('crispEdges');
    expect(svg.attributes('viewBox')).toBe('0 0 12 12');
    expect(svg.attributes('width')).toBe('64');
    expect(svg.attributes('height')).toBe('64');
    expect(svg.findAll('rect').length).toBeGreaterThan(0);
  });
});
