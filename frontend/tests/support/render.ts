import { aStore } from '@tests/support/factories/store.factory';
import { flushPromises, mount } from '@vue/test-utils';
import type { Component } from 'vue';
import { createMemoryHistory, type RouterHistory } from 'vue-router';
import { createAppRouter } from '@/router';
import { type AppStore, storeKey } from '@/store';

interface RenderOptions {
  store?: AppStore;
  route?: string;
  props?: Record<string, unknown>;
  attach?: boolean;
  history?: RouterHistory;
}

export async function renderWithStore(component: Component, options: RenderOptions = {}) {
  const store = options.store ?? aStore().store;
  const router = createAppRouter(options.history ?? createMemoryHistory());
  await router.push(options.route ?? '/');
  await router.isReady();
  const wrapper = mount(component, {
    props: options.props,
    attachTo: options.attach ? document.body : undefined,
    global: { plugins: [router, [store, storeKey]] },
  });
  await flushPromises();
  return { wrapper, store, router };
}
