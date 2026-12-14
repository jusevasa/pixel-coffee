import type { CardDetails } from '@/services/payments/card-details';
import type { CardToken } from '@/services/types/card-token';

export interface CardTokenizer {
  tokenize(card: CardDetails): Promise<CardToken>;
}
