import type { CardToken } from '@/services/types/card-token';
import type { CardInput } from '@/services/wompi/card-input';

export interface WompiClient {
  tokenizeCard(card: CardInput): Promise<CardToken>;
}
