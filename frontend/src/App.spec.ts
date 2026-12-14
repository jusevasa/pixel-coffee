import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory } from 'vue-router';
import App from './App.vue';
import { createAppRouter } from './router';

async function renderAt(path: string) {
  const router = createAppRouter(createMemoryHistory());
  await router.push(path);
  await router.isReady();
  const wrapper = mount(App, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

describe('App', () => {
  it('renders the collection view', async () => {
    const wrapper = await renderAt('/');
    expect(wrapper.find('h1').text()).toBe('Ilustraciones curiosas de café');
  });

  it('renders the product view', async () => {
    const wrapper = await renderAt('/obras/tinto-espacial');
    expect(wrapper.find('h1').text()).toBe('Obra');
  });

  it('renders the order view', async () => {
    const wrapper = await renderAt('/pedidos/123');
    expect(wrapper.find('h1').text()).toBe('Pedido');
  });

  it('renders the not found view with a link home', async () => {
    const wrapper = await renderAt('/cualquier/cosa');
    expect(wrapper.find('h1').text()).toBe('Esta página no existe');
    expect(wrapper.find('a').attributes('href')).toBe('/');
  });
});
