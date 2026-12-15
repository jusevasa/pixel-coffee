import { ApiError } from '@/services/api/api.error';
import type { StockShortage } from '@/services/types/stock-shortage';

export function anApiError(
  status: number,
  code: string,
  fields: Record<string, string> = {},
  message = 'Mensaje del servidor',
  shortages: StockShortage[] = [],
): ApiError {
  return new ApiError(status, code, message, fields, shortages);
}

export function anOutOfStockError(shortages: StockShortage[]): ApiError {
  return anApiError(409, 'OUT_OF_STOCK', {}, 'Sin stock', shortages);
}
