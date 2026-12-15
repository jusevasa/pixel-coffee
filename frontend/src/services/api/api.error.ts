import type { StockShortage } from '@/services/types/stock-shortage';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string>;
  readonly shortages: StockShortage[];

  constructor(
    status: number,
    code: string,
    message: string,
    fields: Record<string, string> = {},
    shortages: StockShortage[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.shortages = shortages;
  }
}
