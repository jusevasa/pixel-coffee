import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PixelLogo from '@/components/layout/PixelLogo.vue';

describe('PixelLogo', () => {
  it('renders a hidden 12x12 cup and the brand name', () => {
    const wrapper = mount(PixelLogo);
    const svg = wrapper.find('svg');
    expect(svg.attributes('aria-hidden')).toBe('true');
    expect(svg.attributes('shape-rendering')).toBe('crispEdges');
    expect(svg.attributes('viewBox')).toBe('0 0 12 12');
    expect(svg.findAll('rect').length).toBeGreaterThan(0);
    expect(wrapper.text()).toBe('Pixel Coffee');
    expect(wrapper.find('.font-pixel').exists()).toBe(true);
  });
});
