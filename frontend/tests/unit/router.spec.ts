import { describe, expect, it } from 'vitest';
import { createMemoryHistory } from 'vue-router';
import { createAppRouter } from '@/router';

describe('router', () => {
  it('resolves the five named routes', () => {
    const router = createAppRouter(createMemoryHistory());
    expect(router.resolve('/').name).toBe('collection');
    expect(router.resolve('/obras/tinto-espacial').name).toBe('product');
    expect(router.resolve('/pedidos/123').name).toBe('order');
    expect(router.resolve('/pago').name).toBe('pay');
    expect(router.resolve('/pago').meta.header).toBe('pay');
    expect(router.resolve('/cualquier/cosa').name).toBe('not-found');
  });
});
