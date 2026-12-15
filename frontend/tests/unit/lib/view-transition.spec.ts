import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import {
  browserViewTransitionEnv,
  installObraTransitions,
  type ViewTransitionEnv,
  type ViewTransitionHandle,
} from '@/lib/view-transition';

const stub = { render: () => null };

function makeRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'collection', component: stub },
      { path: '/obras/:slug', name: 'product', component: stub },
      { path: '/pago', name: 'pay', component: stub },
    ],
  });
}

function recordingEnv(router: Router, overrides: Partial<ViewTransitionEnv> = {}) {
  const seen: unknown[] = [];
  const startViewTransition = vi.fn((update: () => Promise<void>): ViewTransitionHandle => {
    seen.push(router.currentRoute.value.name);
    const finished = update().then(() => {
      seen.push(router.currentRoute.value.name);
    });
    return { ready: Promise.resolve(), finished };
  });
  const env: ViewTransitionEnv = {
    startViewTransition,
    prefersReducedMotion: () => false,
    ...overrides,
  };
  return { env, seen, startViewTransition };
}

describe('installObraTransitions', () => {
  it('wraps a navigation from the collection to a work', async () => {
    const router = makeRouter();
    const { env, seen, startViewTransition } = recordingEnv(router);
    installObraTransitions(router, env);
    await router.push('/');
    await router.push('/obras/tinto-espacial');
    await Promise.resolve();
    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(['collection', 'product']);
  });

  it('wraps the way back from a work to the collection', async () => {
    const router = makeRouter();
    await router.push('/obras/tinto-espacial');
    const { env, seen, startViewTransition } = recordingEnv(router);
    installObraTransitions(router, env);
    await router.push('/');
    await Promise.resolve();
    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(['product', 'collection']);
  });

  it('leaves the initial navigation, filter changes and other routes alone', async () => {
    const router = makeRouter();
    const { env, startViewTransition } = recordingEnv(router);
    installObraTransitions(router, env);
    await router.push('/');
    await router.push('/?q=gato');
    await router.push('/pago');
    expect(startViewTransition).not.toHaveBeenCalled();
  });

  it('navigates normally without the API or with reduced motion', async () => {
    for (const overrides of [
      { startViewTransition: null },
      { prefersReducedMotion: () => true },
    ] satisfies Partial<ViewTransitionEnv>[]) {
      const router = makeRouter();
      const { env, startViewTransition } = recordingEnv(router, overrides);
      installObraTransitions(router, env);
      await router.push('/');
      await router.push('/obras/tinto-espacial');
      expect(startViewTransition).not.toHaveBeenCalled();
      expect(router.currentRoute.value.name).toBe('product');
    }
  });

  it('finishes the navigation when the browser skips the transition', async () => {
    const router = makeRouter();
    const skipped = new Error('skipped');
    const env: ViewTransitionEnv = {
      prefersReducedMotion: () => false,
      startViewTransition: (update) => {
        void update();
        return { ready: Promise.reject(skipped), finished: Promise.reject(skipped) };
      },
    };
    installObraTransitions(router, env);
    await router.push('/');
    await router.push('/obras/tinto-espacial');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.currentRoute.value.name).toBe('product');
  });

  it('releases the transition when a later guard cancels the navigation', async () => {
    const router = makeRouter();
    await router.push('/');
    const { env, seen } = recordingEnv(router);
    installObraTransitions(router, env);
    router.beforeResolve(() => false);
    const failure = await router.push('/obras/tinto-espacial');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(failure).toBeTruthy();
    expect(seen).toEqual(['collection', 'collection']);
    expect(router.currentRoute.value.name).toBe('collection');
  });

  it('lands on the second route when a navigation starts during a transition', async () => {
    const router = makeRouter();
    const releases: Array<() => void> = [];
    const env: ViewTransitionEnv = {
      prefersReducedMotion: () => false,
      startViewTransition: (update) => {
        const held = update().then(() => new Promise<void>((resolve) => releases.push(resolve)));
        return { ready: Promise.resolve(), finished: held };
      },
    };
    installObraTransitions(router, env);
    await router.push('/');
    const first = router.push('/obras/tinto-espacial');
    const second = router.push('/obras/gato-barista');
    await new Promise((resolve) => setTimeout(resolve, 0));
    while (releases.length > 0) {
      releases.shift()?.();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await Promise.all([first, second]);
    expect(router.currentRoute.value.params.slug).toBe('gato-barista');
  });
});

describe('browserViewTransitionEnv', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('has no startViewTransition in jsdom and reports reduced motion as false', () => {
    const env = browserViewTransitionEnv();
    expect(env.startViewTransition).toBeNull();
    expect(env.prefersReducedMotion()).toBe(false);
  });
});
