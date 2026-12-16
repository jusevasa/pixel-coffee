import { describe, expect, it, vi } from 'vitest';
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
      { path: '/pedidos/:id', name: 'order', component: stub },
    ],
  });
}

function recordingEnv(router: Router, overrides: Partial<ViewTransitionEnv> = {}) {
  const seen: unknown[] = [];
  const startViewTransition = vi.fn(
    (update: () => Promise<void>, _kind?: string): ViewTransitionHandle => {
      seen.push(router.currentRoute.value.name);
      const finished = update().then(() => {
        seen.push(router.currentRoute.value.name);
      });
      return { ready: Promise.resolve(), finished };
    },
  );
  const env: ViewTransitionEnv = {
    startViewTransition,
    prefersReducedMotion: () => false,
    animatedByBrowser: () => false,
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
    expect(startViewTransition.mock.calls[0]?.[1]).toBe('obra');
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

  it('fades from the payment into its order, and only that way', async () => {
    const router = makeRouter();
    await router.push('/pago');
    const { env, seen, startViewTransition } = recordingEnv(router);
    installObraTransitions(router, env);
    await router.push('/pedidos/t1');
    await Promise.resolve();
    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(['pay', 'order']);
    expect(startViewTransition.mock.calls[0]?.[1]).toBe('result');
    await router.push('/');
    await router.push('/pago');
    expect(startViewTransition).toHaveBeenCalledTimes(1);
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
      animatedByBrowser: () => false,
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
      animatedByBrowser: () => false,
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

describe('browser-animated navigations', () => {
  it('skips the transition when the browser already animated the navigation', async () => {
    const router = makeRouter();
    const { env, startViewTransition } = recordingEnv(router, { animatedByBrowser: () => true });
    installObraTransitions(router, env);
    await router.push('/');
    await router.push('/obras/tinto-espacial');
    expect(startViewTransition).not.toHaveBeenCalled();
    expect(router.currentRoute.value.name).toBe('product');
  });

  it('still transitions when the browser did not animate it', async () => {
    const router = makeRouter();
    const { env, startViewTransition } = recordingEnv(router, { animatedByBrowser: () => false });
    installObraTransitions(router, env);
    await router.push('/');
    await router.push('/obras/tinto-espacial');
    expect(startViewTransition).toHaveBeenCalledTimes(1);
  });

  it('consumes the flag so a following navigation transitions', async () => {
    const router = makeRouter();
    let animated = false;
    const { env, startViewTransition } = recordingEnv(router, {
      animatedByBrowser: () => {
        const current = animated;
        animated = false;
        return current;
      },
    });
    installObraTransitions(router, env);
    await router.push('/');
    animated = true;
    await router.push('/obras/tinto-espacial');
    expect(startViewTransition).not.toHaveBeenCalled();
    await router.push('/');
    await Promise.resolve();
    expect(startViewTransition).toHaveBeenCalledTimes(1);
  });

  it('resets the flag after a navigation cancelled before the transition', async () => {
    const router = makeRouter();
    await router.push('/');
    let animated = false;
    const animatedByBrowser = vi.fn(() => {
      const current = animated;
      animated = false;
      return current;
    });
    const { env, startViewTransition } = recordingEnv(router, { animatedByBrowser });
    installObraTransitions(router, env);
    const cancel = router.beforeEach((to) => to.name !== 'pay');
    animated = true;
    await router.push('/pago');
    cancel();
    await router.push('/obras/tinto-espacial');
    await Promise.resolve();
    expect(startViewTransition).toHaveBeenCalledTimes(1);
  });
});

describe('browserViewTransitionEnv', () => {
  function popstate(init: object = {}) {
    const event = new PopStateEvent('popstate');
    Object.defineProperty(event, 'hasUAVisualTransition', { value: true, ...init });
    return event;
  }

  it('reports the popstate animated by the browser once, then false', () => {
    const env = browserViewTransitionEnv();
    window.dispatchEvent(popstate());
    expect(env.animatedByBrowser()).toBe(true);
    expect(env.animatedByBrowser()).toBe(false);
  });

  it('reports false when the browser did not animate or lacks the property', () => {
    const env = browserViewTransitionEnv();
    window.dispatchEvent(popstate({ value: false }));
    expect(env.animatedByBrowser()).toBe(false);
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(env.animatedByBrowser()).toBe(false);
  });

  it('marks the page with the kind of transition while it runs', async () => {
    const root = document.createElement('html');
    let release: () => void = () => {};
    const finished = new Promise<void>((done) => {
      release = done;
    });
    const startViewTransition = vi.fn(() => {
      expect(root.dataset.viewTransition).toBe('result');
      return { ready: Promise.resolve(), finished };
    });
    vi.stubGlobal('document', { startViewTransition, documentElement: root });
    try {
      const env = browserViewTransitionEnv();
      const update = async () => {};
      env.startViewTransition?.(update, 'result');
      expect(startViewTransition).toHaveBeenCalledWith(update);
      expect(root.dataset.viewTransition).toBe('result');
      release();
      await finished;
      await Promise.resolve();
      expect(root.dataset.viewTransition).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('reads the reduced motion preference from matchMedia', () => {
    const matchMedia = vi.fn().mockReturnValue({ matches: true });
    vi.stubGlobal('matchMedia', matchMedia);
    try {
      expect(browserViewTransitionEnv().prefersReducedMotion()).toBe(true);
      expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('has no startViewTransition in jsdom and reports reduced motion as false', () => {
    const env = browserViewTransitionEnv();
    expect(env.startViewTransition).toBeNull();
    expect(env.prefersReducedMotion()).toBe(false);
  });
});
