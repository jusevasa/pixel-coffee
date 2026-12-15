import { aProduct } from '@tests/support/factories/product.factory';
import { renderWithStore } from '@tests/support/render';
import { describe, expect, it } from 'vitest';
import HomeHero from '@/components/home/HomeHero.vue';

const WORKS = ['aurora', 'luna', 'sol', 'mar', 'monte'].map((slug) =>
  aProduct({ id: slug, slug, name: slug.toUpperCase() }),
);

async function render(countLine: string | null = 'Cinco obras, cada copia con su número.') {
  const { wrapper } = await renderWithStore(HomeHero, { props: { works: WORKS, countLine } });
  return wrapper;
}

describe('HomeHero', () => {
  it('shows the title and the count line', async () => {
    const wrapper = await render();
    expect(wrapper.get('h1').text()).toBe('Café en píxeles, para tu pared');
    expect(wrapper.text()).toContain('Cinco obras, cada copia con su número.');
  });

  it('links every work to its page, named after the work', async () => {
    const wrapper = await render();
    const links = wrapper.findAll('a[href^="/obras/"]');
    expect(links.map((link) => link.attributes('href'))).toEqual(
      WORKS.map((work) => `/obras/${work.slug}`),
    );
    expect(links[0]?.get('img').attributes('alt')).toBe('AURORA');
  });

  it('hides the fourth and fifth work on the phone', async () => {
    const wrapper = await render();
    const links = wrapper.findAll('a[href^="/obras/"]');
    for (const link of links.slice(0, 3)) expect(link.classes()).not.toContain('hidden');
    for (const link of links.slice(3)) {
      expect(link.classes()).toContain('hidden');
      expect(link.classes()).toContain('md:block');
    }
  });

  it('stops floating under reduced motion', async () => {
    const wrapper = await render();
    for (const link of wrapper.findAll('a[href^="/obras/"]')) {
      expect(link.classes()).toContain('animate-bob');
      expect(link.classes()).toContain('motion-reduce:animate-none');
    }
  });

  it('emits browse from the collection button', async () => {
    const wrapper = await render();
    await wrapper.get('button').trigger('click');
    expect(wrapper.emitted('browse')).toHaveLength(1);
    expect(wrapper.get('button').text()).toBe('Ver colección');
  });

  it('leaves out the count line when there is none', async () => {
    const wrapper = await render(null);
    expect(wrapper.find('p').exists()).toBe(false);
  });
});
