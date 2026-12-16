import { type Dict, isDict } from '@/store/persistence/persisted-value';
import { FLOW_TTL_MS } from '@/store/persistence/persistence.constants';
import { restoreQuote } from '@/store/persistence/restore-quote';
import { unresolvedPayment } from '@/store/persistence/unresolved-payment';
import type { PersistedState, RestoredState } from '@/store/types/persisted-state';

const VERSION = 2;
const STEPS = ['delivery', 'card', 'review'];
const STATUSES = ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR', 'EXPIRED'];
const BRANDS = ['VISA', 'MASTERCARD', 'AMEX'];
const DELIVERY_TEXT_FIELDS = [
  'fullName',
  'email',
  'phone',
  'cityCode',
  'addressLine',
  'addressDetail',
];
const PAYMENT_TEXT_FIELDS = ['cardToken', 'idempotencyKey', 'transactionId', 'reference'];

type RestoredCheckout = PersistedState['checkout'];
type RestoredPayment = PersistedState['payment'];

function isStringOrNull(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isIntBetween(value: unknown, min: number, max: number): boolean {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
}

function isValidDelivery(value: unknown): value is Dict {
  return isDict(value) && DELIVERY_TEXT_FIELDS.every((field) => typeof value[field] === 'string');
}

function isValidCompleted(value: unknown): value is Dict {
  return isDict(value) && typeof value.delivery === 'boolean' && typeof value.card === 'boolean';
}

function isValidCardMeta(value: unknown): boolean {
  if (value === null) return true;
  if (!isDict(value)) return false;
  const brandOk = typeof value.brand === 'string' && BRANDS.includes(value.brand);
  const last4Ok = typeof value.last4 === 'string' && /^\d{4}$/.test(value.last4);
  return brandOk && last4Ok && isIntBetween(value.installments, 1, 36);
}

function isValidCheckout(value: unknown): value is RestoredCheckout {
  if (!isDict(value)) return false;
  const step = typeof value.step === 'string' && STEPS.includes(value.step);
  return (
    step &&
    isValidCompleted(value.completed) &&
    isValidDelivery(value.delivery) &&
    typeof value.acceptedTerms === 'boolean' &&
    isValidCardMeta(value.cardMeta) &&
    isStringOrNull(value.quotedFor)
  );
}

function isValidPayment(value: unknown): value is RestoredPayment {
  if (!isDict(value)) return false;
  const texts = PAYMENT_TEXT_FIELDS.every((key) => isStringOrNull(value[key]));
  const status = value.status === null || STATUSES.includes(value.status as string);
  return texts && status && typeof value.payAttempted === 'boolean';
}

function pickCheckout(value: RestoredCheckout): RestoredCheckout {
  const { delivery, cardMeta, completed } = value;
  const quote = restoreQuote(value.quote);
  return {
    step: value.step,
    completed: { delivery: completed.delivery, card: completed.card },
    delivery: {
      fullName: delivery.fullName,
      email: delivery.email,
      phone: delivery.phone,
      cityCode: delivery.cityCode,
      addressLine: delivery.addressLine,
      addressDetail: delivery.addressDetail,
    },
    acceptedTerms: value.acceptedTerms,
    cardMeta: cardMeta
      ? { brand: cardMeta.brand, last4: cardMeta.last4, installments: cardMeta.installments }
      : null,
    quote,
    quotedFor: quote ? value.quotedFor : null,
  };
}

function pickPayment(value: RestoredPayment): RestoredPayment {
  return {
    cardToken: value.cardToken,
    idempotencyKey: value.idempotencyKey,
    transactionId: value.transactionId,
    reference: value.reference,
    status: value.status,
    payAttempted: value.payAttempted,
  };
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isFresh(savedAt: unknown, now: Date): boolean {
  if (typeof savedAt !== 'string') return false;
  const time = Date.parse(savedAt);
  return !Number.isNaN(time) && now.getTime() - time <= FLOW_TTL_MS;
}

export function readPersisted(raw: string | null, now: Date): RestoredState | null {
  if (raw === null) return null;
  const data = parseJson(raw);
  if (!isDict(data) || data.version !== VERSION) return null;
  if (!isValidCheckout(data.checkout) || !isValidPayment(data.payment)) return null;
  const checkout = pickCheckout(data.checkout);
  const payment = pickPayment(data.payment);
  if (isFresh(data.savedAt, now)) return { checkout, payment };
  return unresolvedPayment(checkout, payment);
}
