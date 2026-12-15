import { isFinalStatus } from '@/domain/order/order-status';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import type { TransactionView } from '@/services/types/transaction-view';
import { isNotFound } from '@/store/modules/payment/is-not-found';
import {
  MAX_POLLS,
  POLL_INTERVAL_MS,
  POLL_WINDOW_MS,
} from '@/store/modules/payment/payment.constants';
import type { PaymentCtx } from '@/store/modules/payment/payment.types';
import { applyView, markMissing } from '@/store/modules/payment/transaction-view';
import type { StoreDeps } from '@/store/types/store-deps';

export interface Poller {
  run(ctx: PaymentCtx, id: string): Promise<void>;
  stop(): void;
  current(): number;
}

export function createPoller(deps: StoreDeps): Poller {
  let generation = 0;
  let pollController: AbortController | null = null;

  function sleep(signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      if (signal.aborted) {
        resolve();
        return;
      }
      const onAbort = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', onAbort);
        resolve();
      }, POLL_INTERVAL_MS);
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  async function fetchOnce(
    ctx: PaymentCtx,
    id: string,
    mine: number,
    signal: AbortSignal,
  ): Promise<TransactionView | null> {
    try {
      const view = await deps.api.getTransaction(id, { signal });
      return mine === generation ? view : null;
    } catch (error) {
      if (error instanceof RequestAbortedError || mine !== generation) return null;
      if (isNotFound(error)) markMissing(ctx, id);
      else ctx.commit('SET_POLLING', 'error');
      return null;
    }
  }

  async function pollLoop(
    ctx: PaymentCtx,
    id: string,
    mine: number,
    signal: AbortSignal,
  ): Promise<void> {
    const deadline = deps.now().getTime() + POLL_WINDOW_MS;
    ctx.commit('SET_POLLING', 'polling');
    for (let attempt = 0; attempt < MAX_POLLS; attempt += 1) {
      if (attempt > 0) await sleep(signal);
      if (mine !== generation) return;
      if (deps.now().getTime() >= deadline) break;
      const view = await fetchOnce(ctx, id, mine, signal);
      if (!view) return;
      await applyView(ctx, view);
      if (isFinalStatus(view.status)) {
        ctx.commit('SET_POLLING', 'idle');
        return;
      }
    }
    ctx.commit('SET_POLLING', 'timeout');
  }

  async function run(ctx: PaymentCtx, id: string): Promise<void> {
    generation += 1;
    const mine = generation;
    pollController?.abort();
    const controller = new AbortController();
    pollController = controller;
    try {
      await pollLoop(ctx, id, mine, controller.signal);
    } finally {
      if (pollController === controller) pollController = null;
    }
  }

  function stop(): void {
    generation += 1;
    pollController?.abort();
    pollController = null;
  }

  function current(): number {
    return generation;
  }

  return { run, stop, current };
}
