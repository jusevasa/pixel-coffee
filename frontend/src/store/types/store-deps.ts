import type { ApiClient } from '@/services/api/api-client.interface';
import type { CardTokenizer } from '@/services/payments/card-tokenizer.interface';
import type { PaymentConfig } from '@/services/types/payment-config';

export interface StoreDeps {
  api: ApiClient;
  tokenizer: CardTokenizer;
  paymentConfig: () => Promise<PaymentConfig>;
  now: () => Date;
  newId: () => string;
  storage: Storage | null;
  storageEvents?: EventTarget | null;
  languages?: readonly string[];
}
