import { CompactEncrypt, importSPKI } from 'jose';
import type { CardDetails } from '@/services/payments/card-details';
import type { CardTokenizer } from '@/services/payments/card-tokenizer.interface';
import { TokenizationRejectedError } from '@/services/payments/tokenization-rejected.error';
import { TokenizationUnavailableError } from '@/services/payments/tokenization-unavailable.error';

function twoDigits(value: number): string {
  return String(value % 100).padStart(2, '0');
}

export function createAcquirerCardTokenizer(
  client: Record<string, string>,
  fetchFn: typeof fetch,
): CardTokenizer {
  const { publicKey, apiUrl, encryptionKey } = client;

  async function encryptCard(card: CardDetails): Promise<string> {
    const key = await importSPKI(encryptionKey, 'RSA-OAEP-256');
    const plaintext = JSON.stringify({
      number: card.number,
      cvc: card.cvc,
      exp_month: twoDigits(card.expMonth),
      exp_year: twoDigits(card.expYear),
      card_holder: card.holder,
    });
    return new CompactEncrypt(new TextEncoder().encode(plaintext))
      .setProtectedHeader({ alg: 'RSA-OAEP-256', enc: 'A256GCM' })
      .encrypt(key);
  }

  async function send(payload: string): Promise<unknown> {
    let response: Response;
    try {
      response = await fetchFn(`${apiUrl}/tokens/cards`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${publicKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload }),
      });
    } catch {
      throw new TokenizationUnavailableError();
    }
    if (response.status >= 400 && response.status < 500) {
      throw new TokenizationRejectedError(response.status);
    }
    if (!response.ok) throw new TokenizationUnavailableError();
    return response.json();
  }

  return {
    async tokenize(card) {
      if (!publicKey || !apiUrl || !encryptionKey) throw new TokenizationUnavailableError();
      const body = await send(await encryptCard(card));
      const data = (body as { data: { id: string; brand: string; last_four: string } }).data;
      return { token: data.id, brand: data.brand, lastFour: data.last_four };
    },
  };
}
