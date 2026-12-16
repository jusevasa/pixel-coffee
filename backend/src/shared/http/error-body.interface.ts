import type { StockShortage } from '@/shared/interfaces/stock-shortage.interface';

export interface ErrorBody {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
    shortages?: StockShortage[];
  };
}
