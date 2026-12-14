import { FLOW_TTL_MS } from '@/store/persistence/persistence.constants';
import type { RestoredState } from '@/store/types/persisted-state';

const STEPS = ['product', 'details', 'summary', 'result'];
const STATUSES = ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR', 'EXPIRED'];
const BRANDS = ['VISA', 'MASTERCARD'];
const DELIVERY_TEXT_FIELDS = [
  'fullName',
  'email',
  'phone',
  'cityCode',
  'addressLine',
  'addressDetail',
];

type Dict = Record<string, unknown>;

function isDict(value: unknown): value is Dict {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringOrNull(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isIntBetween(value: unknown, min: number, max: number): boolean {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
}

function isValidDelivery(value: unknown): boolean {
  if (!isDict(value)) return false;
  const texts = DELIVERY_TEXT_FIELDS.every((field) => typeof value[field] === 'string');
  return texts && typeof value.acceptedTerms === 'boolean';
}

function isValidCardMeta(value: unknown): boolean {
  if (value === null) return true;
  if (!isDict(value)) return false;
  const brandOk = typeof value.brand === 'string' && BRANDS.includes(value.brand);
  const last4Ok = typeof value.last4 === 'string' && /^\d{4}$/.test(value.last4);
  return brandOk && last4Ok && isIntBetween(value.installments, 1, 36);
}

function isValidCheckout(value: unknown): value is RestoredState['checkout'] {
  if (!isDict(value)) return false;
  const ids = isStringOrNull(value.productId) && isStringOrNull(value.slug);
  const step = typeof value.step === 'string' && STEPS.includes(value.step);
  return (
    ids &&
    step &&
    isIntBetween(value.quantity, 1, 5) &&
    isValidDelivery(value.delivery) &&
    isValidCardMeta(value.cardMeta)
  );
}

function isValidPayment(value: unknown): value is RestoredState['payment'] {
  if (!isDict(value)) return false;
  const texts = ['cardToken', 'idempotencyKey', 'transactionId', 'reference'].every((key) =>
    isStringOrNull(value[key]),
  );
  const status = value.status === null || STATUSES.includes(value.status as string);
  const attempted = value.payAttempted === undefined || typeof value.payAttempted === 'boolean';
  return texts && status && attempted;
}

function pickCheckout(value: RestoredState['checkout']): RestoredState['checkout'] {
  const { delivery, cardMeta } = value;
  return {
    productId: value.productId,
    slug: value.slug,
    quantity: value.quantity,
    step: value.step,
    delivery: {
      fullName: delivery.fullName,
      email: delivery.email,
      phone: delivery.phone,
      cityCode: delivery.cityCode,
      addressLine: delivery.addressLine,
      addressDetail: delivery.addressDetail,
      acceptedTerms: delivery.acceptedTerms,
    },
    cardMeta: cardMeta
      ? { brand: cardMeta.brand, last4: cardMeta.last4, installments: cardMeta.installments }
      : null,
  };
}

function pickPayment(value: RestoredState['payment']): RestoredState['payment'] {
  return {
    cardToken: value.cardToken,
    idempotencyKey: value.idempotencyKey,
    transactionId: value.transactionId,
    reference: value.reference,
    status: value.status,
    payAttempted: value.payAttempted === true,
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
  if (!isDict(data) || data.version !== 1 || !isFresh(data.savedAt, now)) return null;
  if (!isValidCheckout(data.checkout) || !isValidPayment(data.payment)) return null;
  return { checkout: pickCheckout(data.checkout), payment: pickPayment(data.payment) };
}
