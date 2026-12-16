import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PixelSkeleton from '@/components/feedback/PixelSkeleton.vue';

describe('PixelSkeleton', () => {
  it('sweeps a pixel band across the block only without reduced motion', () => {
    const block = mount(PixelSkeleton, { props: { class: 'h-4 w-1/2' } });
    const classes = block.classes();
    expect(classes).toContain('motion-safe:animate-shimmer');
    expect(classes).toContain('motion-safe:skeleton-band');
    expect(classes).not.toContain('motion-safe:animate-pulse');
    expect(classes).toContain('h-4');
    expect(classes).toContain('w-1/2');
    expect(block.attributes('aria-hidden')).toBe('true');
  });
});
