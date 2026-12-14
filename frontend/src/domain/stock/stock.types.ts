export type StockTone = 'normal' | 'low' | 'soldOut';

export type StockIndicator = {
  filled: number;
  total: number;
  tone: StockTone;
  label: string;
};
