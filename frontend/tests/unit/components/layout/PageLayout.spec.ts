import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PageLayout from '@/components/layout/PageLayout.vue';

describe('PageLayout', () => {
  it('centres its content at the page width and keeps the classes it is given', () => {
    const wrapper = mount(PageLayout, {
      props: { tag: 'main' },
      attrs: { class: 'flex gap-4' },
      slots: { default: '<p>obra</p>' },
    });
    expect(wrapper.element.tagName).toBe('MAIN');
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['mx-auto', 'w-full', 'max-w-384', 'px-4', 'flex', 'gap-4']),
    );
    expect(wrapper.text()).toBe('obra');
  });

  it('is a div unless told otherwise and exposes its element', () => {
    const wrapper = mount(PageLayout);
    expect(wrapper.element.tagName).toBe('DIV');
    expect(wrapper.vm.element).toBe(wrapper.element);
  });
});
