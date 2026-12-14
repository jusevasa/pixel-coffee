import { CompactEncrypt, importSPKI } from 'jose';
import type { AppConfig } from '@/config';
import { NetworkError } from './api';
import type { CardToken } from './types';

const WOMPI_MESSAGE = 'No pudimos procesar la tarjeta. Revisa los datos e intenta de nuevo.';

export class WompiError extends Error {
  readonly status: number;
  readonly messages: Record<string, string[]>;

  constructor(status: number, messages: Record<string, string[]> = {}) {
    super(WOMPI_MESSAGE);
    this.name = 'WompiError';
    this.status = status;
    this.messages = messages;
  }
}

export interface CardInput {
  number: string;
  cvc: string;
  expMonth: number;
  expYear: number;
  holder: string;
}

export interface WompiClient {
  tokenizeCard(card: CardInput): Promise<CardToken>;
}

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

  async function fetchTokenizationKey(): Promise<string> {
    const body = await send('/tokens/keys/tokenization', { headers: authorization });
    return (body as { data: { publicKey: string } }).data.publicKey;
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
      const pem = await fetchTokenizationKey();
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
