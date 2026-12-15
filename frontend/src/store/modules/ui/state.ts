export interface UiState {
  pendingNotice: string | null;
  cartOpen: boolean;
}

export function initialUiState(): UiState {
  return {
    pendingNotice: null,
    cartOpen: false,
  };
}
