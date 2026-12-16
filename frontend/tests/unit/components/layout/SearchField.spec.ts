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

  it('swaps the browser clear button for its own, shown only with text', () => {
    const empty = mount(SearchField, { props: { modelValue: '' } });
    expect(empty.get('input').classes()).toContain(
      '[&::-webkit-search-cancel-button]:appearance-none',
    );
    expect(empty.find('button[aria-label="Borrar búsqueda"]').exists()).toBe(false);
    const typed = mount(SearchField, { props: { modelValue: 'tur' } });
    expect(typed.get('button[aria-label="Borrar búsqueda"]').attributes('type')).toBe('button');
  });

  it('clears the text and keeps the cursor in the field', async () => {
    const wrapper = mount(SearchField, {
      props: { modelValue: 'tur' },
      attachTo: document.body,
    });
    await wrapper.get('button[aria-label="Borrar búsqueda"]').trigger('click');
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['']);
    expect(wrapper.emitted('submit')).toBeUndefined();
    expect(document.activeElement).toBe(wrapper.get('input').element);
    wrapper.unmount();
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
