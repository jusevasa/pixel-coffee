import { afterEach, describe, expect, it, vi } from 'vitest';
import { withTimeout } from '@/services/api/with-timeout';

describe('withTimeout', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('combines an existing signal with the timeout', async () => {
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

  describe('without AbortSignal.any', () => {
    function withoutAny() {
      const original = AbortSignal.any;
      Object.defineProperty(AbortSignal, 'any', { value: undefined, configurable: true });
      const timeout = new AbortController();
      vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
      return {
        timeout,
        restore: () =>
          Object.defineProperty(AbortSignal, 'any', { value: original, configurable: true }),
      };
    }

    it('aborts when the caller aborts', () => {
      const { restore } = withoutAny();
      try {
        const caller = new AbortController();
        const combined = withTimeout(caller.signal, 15_000);
        expect(combined.aborted).toBe(false);
        caller.abort();
        expect(combined.aborted).toBe(true);
      } finally {
        restore();
      }
    });

    it('aborts when the timeout fires', () => {
      const { timeout, restore } = withoutAny();
      try {
        const caller = new AbortController();
        const combined = withTimeout(caller.signal, 15_000);
        timeout.abort(new DOMException('The operation timed out.', 'TimeoutError'));
        expect(combined.aborted).toBe(true);
        expect(caller.signal.aborted).toBe(false);
      } finally {
        restore();
      }
    });

    it('is already aborted when the caller was already aborted', () => {
      const { restore } = withoutAny();
      try {
        const caller = new AbortController();
        caller.abort();
        expect(withTimeout(caller.signal, 15_000).aborted).toBe(true);
      } finally {
        restore();
      }
    });

    it('forwards the reason of the source that fired', () => {
      const { timeout, restore } = withoutAny();
      try {
        const reason = new Error('caller reason');
        const caller = new AbortController();
        const fromCaller = withTimeout(caller.signal, 15_000);
        caller.abort(reason);
        expect(fromCaller.reason).toBe(reason);
        const other = new AbortController();
        const fromTimeout = withTimeout(other.signal, 15_000);
        const timedOut = new DOMException('The operation timed out.', 'TimeoutError');
        timeout.abort(timedOut);
        expect(fromTimeout.reason).toBe(timedOut);
      } finally {
        restore();
      }
    });

    it('leaves no listener on the other source after one fires', () => {
      const { timeout, restore } = withoutAny();
      try {
        const caller = new AbortController();
        const removed = vi.spyOn(timeout.signal, 'removeEventListener');
        withTimeout(caller.signal, 15_000);
        caller.abort();
        expect(removed).toHaveBeenCalledWith('abort', expect.any(Function));
      } finally {
        restore();
      }
    });
  });
});
