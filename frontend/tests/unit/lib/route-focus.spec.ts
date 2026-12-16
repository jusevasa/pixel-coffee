import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { focusContent, installRouteFocus } from '@/lib/route-focus';

const stub = { render: () => null };

function makeRouter(): Router {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'collection', component: stub },
      { path: '/obras/:slug', name: 'product', component: stub },
    ],
  });
  installRouteFocus(router);
  return router;
}

function page(inner: string) {
  document.body.innerHTML = `<button id="trigger">ir</button><div id="contenido">${inner}</div>`;
}

async function settle() {
  await nextTick();
  await nextTick();
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('focusContent', () => {
  it('focuses the page heading', () => {
    page('<main><h1>Aurora</h1></main>');
    focusContent(document);
    const heading = document.querySelector('h1');
    expect(document.activeElement).toBe(heading);
    expect(heading?.getAttribute('tabindex')).toBe('-1');
  });

  it('focuses the content while there is no heading yet', () => {
    page('<main></main>');
    document.getElementById('contenido')?.setAttribute('tabindex', '-1');
    focusContent(document);
    expect(document.activeElement?.id).toBe('contenido');
  });

  it('does nothing when there is no content area', () => {
    focusContent(document);
    expect(document.activeElement).toBe(document.body);
  });
});

describe('installRouteFocus', () => {
  it('moves focus to the new page heading after a navigation', async () => {
    const router = makeRouter();
    await router.push('/');
    page('<h1>Aurora</h1>');
    document.getElementById('trigger')?.focus();
    await router.push('/obras/aurora');
    await settle();
    expect(document.activeElement?.tagName).toBe('H1');
  });

  it('leaves the initial load alone', async () => {
    page('<h1>Aurora</h1>');
    const router = makeRouter();
    await router.push('/');
    await settle();
    expect(document.activeElement).toBe(document.body);
  });

  it('leaves query changes on the same page alone', async () => {
    const router = makeRouter();
    await router.push('/');
    page('<h1>Colección</h1>');
    document.getElementById('trigger')?.focus();
    await router.push('/?q=gato');
    await settle();
    expect(document.activeElement?.id).toBe('trigger');
  });

  it('keeps focus in the search field while the user types', async () => {
    const router = makeRouter();
    await router.push('/obras/aurora');
    document.body.innerHTML =
      '<form role="search"><input id="q"></form><div id="contenido"><h1>Colección</h1></div>';
    document.getElementById('q')?.focus();
    await router.push('/?q=gato');
    await settle();
    expect(document.activeElement?.id).toBe('q');
  });

  it('respects a page that already moved the focus', async () => {
    const router = makeRouter();
    await router.push('/');
    page('<h1>Aurora</h1><button id="own">propio</button>');
    document.getElementById('trigger')?.focus();
    const pushed = router.push('/obras/aurora');
    router.afterEach(() => {
      document.getElementById('own')?.focus();
    });
    await pushed;
    await settle();
    expect(document.activeElement?.id).toBe('own');
  });
});
