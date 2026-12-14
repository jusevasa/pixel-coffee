import type { CardTokenizer } from '@/services/payments/card-tokenizer.interface';
import { createWompiCardTokenizer } from '@/services/payments/wompi/wompi-card-tokenizer';

export const CARD_TOKENIZER_FACTORIES: Readonly<
  Record<string, (client: Record<string, string>, fetchFn: typeof fetch) => CardTokenizer>
> = {
  wompi: createWompiCardTokenizer,
};
