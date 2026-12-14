import { CompactEncrypt, importSPKI } from 'jose';
import type { AppConfig } from '@/config';
import { NetworkError } from '@/services/api/network.error';
import type { CardInput } from '@/services/wompi/card-input';
import { WompiError } from '@/services/wompi/wompi.error';
import type { WompiClient } from '@/services/wompi/wompi-client.interface';

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function extractMessages(body: unknown): Record<string, string[]> {
  const raw = (body as { error?: { messages?: unknown } } | null)?.error?.messages;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const messages: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (isStringArray(value)) messages[key] = value;
  }
  return messages;
}

function twoDigits(value: number): string {
  return String(value % 100).padStart(2, '0');
}

export function createWompiClient(
  config: AppConfig,
  loadTokenizationKey: () => Promise<string>,
  fetchFn: typeof fetch = globalThis.fetch.bind(globalThis),
): WompiClient {
  const authorization = { Authorization: `Bearer ${config.wompiPublicKey}` };

  async function send(path: string, init: RequestInit): Promise<unknown> {
    let response: Response;
    try {
      response = await fetchFn(`${config.wompiApiUrl}${path}`, init);
    } catch {
      throw new NetworkError();
    }
    const body = await readJson(response);
    if (!response.ok) throw new WompiError(response.status, extractMessages(body));
    return body;
  }

  async function encryptCard(pem: string, card: CardInput): Promise<string> {
    const key = await importSPKI(pem, 'RSA-OAEP-256');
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

  return {
    async tokenizeCard(card) {
      const pem = await loadTokenizationKey();
      const payload = await encryptCard(pem, card);
      const body = await send('/tokens/cards', {
        method: 'POST',
        headers: { ...authorization, 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload }),
      });
      const data = (body as { data: { id: string; brand: string; last_four: string } }).data;
      return { token: data.id, brand: data.brand, lastFour: data.last_four };
    },
  };
}
