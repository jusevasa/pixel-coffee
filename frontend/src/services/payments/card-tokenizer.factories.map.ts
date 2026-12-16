import { createAcquirerCardTokenizer } from '@/services/payments/acquirer/acquirer-card-tokenizer';
import type { CardTokenizer } from '@/services/payments/card-tokenizer.interface';

export const CARD_TOKENIZER_FACTORIES: Readonly<
  Record<string, (client: Record<string, string>, fetchFn: typeof fetch) => CardTokenizer>
> = {
  acquirer: createAcquirerCardTokenizer,
};
