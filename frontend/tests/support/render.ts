import { aStore } from '@tests/support/factories/store.factory';
import { flushPromises, mount } from '@vue/test-utils';
import type { Component } from 'vue';
import { createMemoryHistory } from 'vue-router';
import type { Store } from 'vuex';
import { createAppRouter } from '@/router';
import { type RootState, storeKey } from '@/store';

interface RenderOptions {
  store?: Store<RootState>;
  route?: string;
  props?: Record<string, unknown>;
}

export async function renderWithStore(component: Component, options: RenderOptions = {}) {
  const store = options.store ?? aStore().store;
  const router = createAppRouter(createMemoryHistory());
  await router.push(options.route ?? '/');
  await router.isReady();
  const wrapper = mount(component, {
    props: options.props,
    global: { plugins: [router, [store, storeKey]] },
  });
  await flushPromises();
  return { wrapper, store, router };
}
