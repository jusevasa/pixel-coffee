import type { Module } from 'vuex';
import { createUiActions } from '@/store/modules/ui/actions';
import { uiMutations } from '@/store/modules/ui/mutations';
import { initialUiState, type UiState } from '@/store/modules/ui/state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

export function createUiModule(deps: StoreDeps): Module<UiState, RootState> {
  return {
    namespaced: true,
    state: initialUiState,
    mutations: uiMutations,
    actions: createUiActions(deps),
  };
}
