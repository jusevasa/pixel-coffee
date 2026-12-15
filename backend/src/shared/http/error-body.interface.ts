import type { StockShortage } from '@/shared/stock-shortage.types';

export interface ErrorBody {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
    shortages?: StockShortage[];
  };
}
