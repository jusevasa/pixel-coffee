import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import SearchField from '@/components/layout/SearchField.vue';

describe('SearchField', () => {
  it('renders an accessible search input inside a search landmark', () => {
    const wrapper = mount(SearchField, { props: { modelValue: '' } });
    const input = wrapper.get('input');
    expect(wrapper.get('form').attributes('role')).toBe('search');
    expect(input.attributes('type')).toBe('search');
    expect(input.attributes('placeholder')).toBe('Buscar obra…');
    expect(input.attributes('maxlength')).toBe('60');
    const label = wrapper.get(`label[for="${input.attributes('id')}"]`);
    expect(label.text()).toBe('Buscar obra');
  });

  it('hides the browser clear button so the bar keeps a single close', () => {
    const wrapper = mount(SearchField, { props: { modelValue: 'tur' } });
    expect(wrapper.get('input').classes()).toContain(
      '[&::-webkit-search-cancel-button]:appearance-none',
    );
  });

  it('emits update:modelValue when typing', async () => {
    const wrapper = mount(SearchField, { props: { modelValue: '' } });
    await wrapper.get('input').setValue('gato');
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['gato']);
  });

  it('emits submit on Enter', async () => {
    const wrapper = mount(SearchField, { props: { modelValue: 'gato' } });
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('submit')).toHaveLength(1);
  });
});
