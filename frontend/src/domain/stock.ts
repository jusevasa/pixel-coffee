export type StockTone = 'normal' | 'low' | 'soldOut';

export type StockIndicator = {
  filled: number;
  total: number;
  tone: StockTone;
  label: string;
};

const MAX_DOTS = 10;
const LOW_STOCK = 3;

function dotsFor(stock: number, editionSize: number): { filled: number; total: number } {
  if (editionSize <= MAX_DOTS) return { filled: stock, total: editionSize };
  const filled = Math.max(1, Math.round((stock / editionSize) * MAX_DOTS));
  return { filled, total: MAX_DOTS };
}

export function stockIndicator(stock: number, editionSize: number): StockIndicator {
  if (stock <= 0) {
    return { filled: 0, total: Math.min(editionSize, MAX_DOTS), tone: 'soldOut', label: 'Agotada' };
  }
  const dots = dotsFor(stock, editionSize);
  if (stock <= LOW_STOCK) return { ...dots, tone: 'low', label: `¡Últimas ${stock}!` };
  return { ...dots, tone: 'normal', label: `Quedan ${stock} de ${editionSize}` };
}
