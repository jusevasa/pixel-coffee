import { CARD_TOKENIZER_FACTORIES } from '@/services/payments/card-tokenizer.factories.map';
import type { CardTokenizer } from '@/services/payments/card-tokenizer.interface';
import { TokenizationUnavailableError } from '@/services/payments/tokenization-unavailable.error';
import type { PaymentConfig } from '@/services/types/payment-config';

export function createCardTokenizer(
  loadConfig: () => Promise<PaymentConfig>,
  fetchFn: typeof fetch = globalThis.fetch.bind(globalThis),
): CardTokenizer {
  return {
    async tokenize(card) {
      let config: PaymentConfig;
      try {
        config = await loadConfig();
      } catch {
        throw new TokenizationUnavailableError();
      }
      const factory = Object.hasOwn(CARD_TOKENIZER_FACTORIES, config.provider)
        ? CARD_TOKENIZER_FACTORIES[config.provider]
        : undefined;
      if (!factory) throw new TokenizationUnavailableError();
      return factory(config.client, fetchFn).tokenize(card);
    },
  };
}
