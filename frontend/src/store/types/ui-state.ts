export type DetailsTab = 'card' | 'delivery';

export interface UiState {
  detailsOpen: boolean;
  detailsTab: DetailsTab;
  pendingNotice: string | null;
}
