import { nextTick } from 'vue';
import { type Router, START_LOCATION } from 'vue-router';
import { CONTENT_ID } from '@/lib/route-focus.constants';

const KEEP_FOCUS_WITHIN = 'form[role="search"]';

export function focusContent(doc: Document): void {
  const content = doc.getElementById(CONTENT_ID);
  const target = content?.querySelector<HTMLElement>('h1') ?? content;
  if (!target) return;
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
}

function focusStayed(doc: Document, previous: Element | null): boolean {
  const active = doc.activeElement;
  return active === null || active === doc.body || active === previous;
}

export function installRouteFocus(router: Router, doc: Document = document): void {
  let previous: Element | null = null;
  router.beforeEach(() => {
    previous = doc.activeElement;
  });
  router.afterEach((to, from, failure) => {
    if (failure || from === START_LOCATION || to.path === from.path) return;
    if (previous?.closest(KEEP_FOCUS_WITHIN)) return;
    const before = previous;
    return nextTick().then(() => {
      if (focusStayed(doc, before)) focusContent(doc);
    });
  });
}
