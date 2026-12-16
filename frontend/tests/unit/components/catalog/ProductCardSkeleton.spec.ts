import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ProductCardSkeleton from '@/components/catalog/ProductCardSkeleton.vue';

describe('ProductCardSkeleton', () => {
  it('copies the frame of the real card', () => {
    const wrapper = mount(ProductCardSkeleton);
    const classes = wrapper.classes();
    expect(classes).toContain('border-2');
    expect(classes).toContain('shadow-hard');
    expect(classes).toContain('bg-paper');
  });

  it('wraps the image block in the same border as the real card', () => {
    const wrapper = mount(ProductCardSkeleton);
    const frame = wrapper.get('.aspect-square').element.parentElement;
    expect(frame?.classList.contains('border-b-2')).toBe(true);
    expect(frame?.classList.contains('border-border')).toBe(true);
  });

  it('keeps a square image block', () => {
    const wrapper = mount(ProductCardSkeleton);
    expect(wrapper.find('.aspect-square').exists()).toBe(true);
  });

  it('hides every block from assistive tech and sweeps only without reduced motion', () => {
    const wrapper = mount(ProductCardSkeleton);
    const blocks = wrapper.findAll('[data-slot="skeleton"]');
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) {
      expect(block.attributes('aria-hidden')).toBe('true');
      expect(block.classes()).toContain('motion-safe:animate-shimmer');
      expect(block.classes()).not.toContain('animate-shimmer');
    }
  });
});
