import { nextTick } from 'vue';
import type { RouteLocationNormalized, Router } from 'vue-router';
import { isObraNavigation, isResultNavigation } from '@/lib/obra-transition';

export interface ViewTransitionHandle {
  ready: Promise<void>;
  finished: Promise<void>;
}

export type ViewTransitionKind = 'obra' | 'result';

export interface ViewTransitionEnv {
  startViewTransition:
    | ((update: () => Promise<void>, kind: ViewTransitionKind) => ViewTransitionHandle)
    | null;
  prefersReducedMotion: () => boolean;
  animatedByBrowser: () => boolean;
}

const noop = (): void => {};

function startMarked(update: () => Promise<void>, kind: ViewTransitionKind): ViewTransitionHandle {
  const root = document.documentElement;
  root.dataset.viewTransition = kind;
  const transition = document.startViewTransition(update);
  transition.finished.catch(noop).finally(() => {
    if (root.dataset.viewTransition === kind) delete root.dataset.viewTransition;
  });
  return transition;
}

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
    startViewTransition: hasApi ? (update, kind) => startMarked(update, kind) : null,
    prefersReducedMotion: () =>
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
    animatedByBrowser: () => {
      const was = animated;
      animated = false;
      return was;
    },
  };
}

function transitionKind(
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
): ViewTransitionKind | null {
  if (isResultNavigation(to, from)) return 'result';
  return isObraNavigation(to, from) ? 'obra' : null;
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
    const kind = transitionKind(to, from);
    if (byBrowser || !env.startViewTransition || env.prefersReducedMotion() || kind === null)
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
      }, kind);
      transition.ready.catch(noop);
      transition.finished.catch(noop);
    });
  });
}
