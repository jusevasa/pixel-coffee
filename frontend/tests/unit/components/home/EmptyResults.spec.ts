import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import EmptyResults from '@/components/home/EmptyResults.vue';

describe('EmptyResults', () => {
  it('shows the message', () => {
    const wrapper = mount(EmptyResults, { props: { message: 'No hay obras con estos filtros' } });
    expect(wrapper.text()).toContain('No hay obras con estos filtros');
  });

  it('lets a long unbroken search wrap inside the column', () => {
    const message = `No encontramos obras con «${'a'.repeat(60)}»`;
    const wrapper = mount(EmptyResults, { props: { message } });
    const paragraph = wrapper.get('[data-testid="empty-results"] p');
    expect(paragraph.text()).toBe(message);
    expect(paragraph.classes()).toContain('wrap-anywhere');
  });

  it('emits clear from the button', async () => {
    const wrapper = mount(EmptyResults, { props: { message: 'x' } });
    const button = wrapper.get('button');
    expect(button.text()).toBe('Limpiar búsqueda');
    await button.trigger('click');
    expect(wrapper.emitted('clear')).toHaveLength(1);
  });
});
