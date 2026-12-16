import { describe, expect, it } from 'vitest';
import { createMemoryHistory, type RouteLocationNormalized } from 'vue-router';
import { createAppRouter } from '@/router';

describe('router', () => {
  it('resolves the five named routes', () => {
    const router = createAppRouter(createMemoryHistory());
    expect(router.resolve('/').name).toBe('collection');
    expect(router.resolve('/obras/tinto-espacial').name).toBe('product');
    expect(router.resolve('/pedidos/123').name).toBe('order');
    expect(router.resolve('/pago').name).toBe('pay');
    expect(router.resolve('/pago').meta.header).toBe('pay');
    expect(router.resolve('/pedidos/123').meta.header).toBe('pay');
    expect(router.resolve('/cualquier/cosa').name).toBe('not-found');
  });

  describe('scrollBehavior', () => {
    const router = createAppRouter(createMemoryHistory());
    const scrollBehavior = router.options.scrollBehavior;
    if (!scrollBehavior) throw new Error('scrollBehavior is not configured');
    const scroll = scrollBehavior;
    const at = (path: string) => router.resolve(path) as RouteLocationNormalized;

    it('returns the saved position when going back', () => {
      const saved = { left: 0, top: 640 };
      expect(scroll(at('/'), at('/obras/x'), saved)).toBe(saved);
    });

    it('starts a work at the top', () => {
      expect(scroll(at('/obras/x'), at('/'), null)).toEqual({ top: 0 });
    });

    it('keeps the scroll for other navigations', () => {
      expect(scroll(at('/?q=gato'), at('/'), null)).toBe(false);
    });
  });
});
