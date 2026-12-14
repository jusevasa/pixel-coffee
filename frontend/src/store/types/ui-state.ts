export type DetailsTab = 'card' | 'delivery';

export interface UiState {
  detailsOpen: boolean;
  detailsTab: DetailsTab;
  shippingOpen: boolean;
  pendingNotice: string | null;
}
