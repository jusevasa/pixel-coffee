import type { ActionContext } from 'vuex';
import type { AppActions, AppGetters, AppMutations } from '@/store/types/app-store';
import type { RootState } from '@/store/types/root-state';

export type StoreFn = (...args: never[]) => unknown;

export type Namespaced<P extends string, T> = { [K in keyof T & string as `${P}/${K}`]: T[K] };

export type DispatchResult<F extends StoreFn> = Promise<Awaited<ReturnType<F>>>;

export type MutationHandlers<S, M extends Record<keyof M, StoreFn>> = {
  [K in keyof M]: (state: S, ...args: Parameters<M[K]>) => void;
};

export type GetterHandlers<S, G> = {
  [K in keyof G]: (state: S, getters: G, rootState: RootState, rootGetters: AppGetters) => G[K];
};

export type ActionHandlers<C, A extends Record<keyof A, StoreFn>> = {
  [K in keyof A]: (ctx: C, ...args: Parameters<A[K]>) => ReturnType<A[K]> | DispatchResult<A[K]>;
};

export interface ModuleContext<
  S,
  M extends Record<keyof M, StoreFn>,
  A extends Record<keyof A, StoreFn>,
  G,
> extends Omit<ActionContext<S, RootState>, 'commit' | 'dispatch' | 'getters' | 'rootGetters'> {
  commit<K extends keyof M>(type: K, ...args: Parameters<M[K]>): void;
  commit<K extends keyof AppMutations>(
    type: K,
    payload: Parameters<AppMutations[K]>[0],
    options: { root: true },
  ): void;
  dispatch<K extends keyof A>(type: K, ...args: Parameters<A[K]>): DispatchResult<A[K]>;
  dispatch<K extends keyof AppActions>(
    type: K,
    payload: Parameters<AppActions[K]>[0],
    options: { root: true },
  ): DispatchResult<AppActions[K]>;
  getters: G;
  rootGetters: AppGetters;
}
