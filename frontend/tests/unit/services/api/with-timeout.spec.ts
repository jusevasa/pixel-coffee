import { expect, it, vi } from 'vitest';
import { withTimeout } from '@/services/api/with-timeout';

it('withTimeout combines an existing signal with the timeout', async () => {
  const controller = new AbortController();
  const combined = withTimeout(controller.signal, 60_000);
  expect(combined.aborted).toBe(false);
  controller.abort();
  expect(combined.aborted).toBe(true);
  const timed = withTimeout(undefined, 1);
  await vi.waitFor(() => expect(timed.aborted).toBe(true));
  const both = withTimeout(new AbortController().signal, 1);
  await vi.waitFor(() => expect(both.aborted).toBe(true));
});
