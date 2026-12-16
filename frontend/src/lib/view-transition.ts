import { nextTick } from 'vue';
import type { Router } from 'vue-router';
import { isObraNavigation, isResultNavigation } from '@/lib/obra-transition';

export interface ViewTransitionHandle {
  ready: Promise<void>;
  finished: Promise<void>;
}

export interface ViewTransitionEnv {
  startViewTransition: ((update: () => Promise<void>) => ViewTransitionHandle) | null;
  prefersReducedMotion: () => boolean;
  animatedByBrowser: () => boolean;
}

const noop = (): void => {};

export function browserViewTransitionEnv(): ViewTransitionEnv {
  let animated = false;
  if (typeof window !== 'undefined') {
    window.addEventListener(
      'popstate',
      (event) => {
        animated = event.hasUAVisualTransition === true;
      },
      { capture: true },
    );
  }
  const hasApi =
    typeof document !== 'undefined' && typeof document.startViewTransition === 'function';
  return {
    startViewTransition: hasApi ? (update) => document.startViewTransition(update) : null,
    prefersReducedMotion: () =>
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
    animatedByBrowser: () => {
      const was = animated;
      animated = false;
      return was;
    },
  };
}

export function installObraTransitions(
  router: Router,
  env: ViewTransitionEnv = browserViewTransitionEnv(),
): void {
  router.afterEach(() => {
    env.animatedByBrowser();
  });
  router.beforeResolve((to, from) => {
    const byBrowser = env.animatedByBrowser();
    if (
      byBrowser ||
      !env.startViewTransition ||
      env.prefersReducedMotion() ||
      !(isObraNavigation(to, from) || isResultNavigation(to, from))
    )
      return;
    const start = env.startViewTransition;
    return new Promise<void>((proceed) => {
      const settled = new Promise<void>((done) => {
        const stop = router.afterEach(() => {
          stop();
          void nextTick().then(done);
        });
      });
      const transition = start(() => {
        proceed();
        return settled;
      });
      transition.ready.catch(noop);
      transition.finished.catch(noop);
    });
  });
}
