import { renderWithStore } from '@tests/support/render';
import { describe, expect, it } from 'vitest';
import FilterChips from '@/components/home/FilterChips.vue';
import { EMPTY_HOME_QUERY } from '@/domain/search/home-query';
import type { HomeQuery } from '@/domain/search/home-query.types';

async function render(query: HomeQuery) {
  const { wrapper } = await renderWithStore(FilterChips, { props: { query } });
  return wrapper;
}

describe('FilterChips', () => {
  it('renders four buttons in a group named Filtros', async () => {
    const wrapper = await render(EMPTY_HOME_QUERY);
    const group = wrapper.get('[role="group"]');
    expect(group.attributes('aria-label')).toBe('Filtros');
    expect(group.findAll('button').map((button) => button.text())).toEqual([
      'Todas',
      'Disponibles',
      'Últimas copias',
      'Hasta $70.000',
    ]);
  });

  it('marks the active chips as pressed', async () => {
    const wrapper = await render({ ...EMPTY_HOME_QUERY, availability: 'low' });
    const pressed = wrapper.findAll('button').map((button) => button.attributes('aria-pressed'));
    expect(pressed).toEqual(['false', 'false', 'true', 'false']);
    expect(wrapper.findAll('button')[2]?.classes()).toContain('bg-butter');
    expect(wrapper.findAll('button')[0]?.classes()).toContain('bg-paper');
  });

  it('emits the toggled query when a chip is clicked', async () => {
    const wrapper = await render({ ...EMPTY_HOME_QUERY, q: 'gato' });
    await wrapper.findAll('button')[3]?.trigger('click');
    expect(wrapper.emitted('change')).toEqual([
      [{ q: 'gato', availability: null, maxPriceInCents: 7000000 }],
    ]);
  });
});
