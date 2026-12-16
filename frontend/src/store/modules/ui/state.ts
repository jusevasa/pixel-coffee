import { DEFAULT_LOCALE, type Locale } from '@/i18n/locale.constants';

export interface UiState {
  pendingNotice: string | null;
  cartOpen: boolean;
  locale: Locale;
}

export function initialUiState(): UiState {
  return {
    pendingNotice: null,
    cartOpen: false,
    locale: DEFAULT_LOCALE,
  };
}
