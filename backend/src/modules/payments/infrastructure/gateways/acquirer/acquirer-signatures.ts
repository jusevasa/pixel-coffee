import { createHash } from 'node:crypto';
import { AcquirerEventBody } from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-event-body';

function sha256Hex(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

export function signIntegrity(
  input: { reference: string; amountInCents: number; currency: 'COP' },
  secret: string,
): string {
  return sha256Hex(`${input.reference}${input.amountInCents}${input.currency}${secret}`);
}

function readPath(data: Record<string, unknown>, path: string): string | null {
  let current: unknown = data;
  for (const key of path.split('.')) {
    if (typeof current !== 'object' || current === null || Array.isArray(current)) return null;
    if (!Object.hasOwn(current, key)) return null;
    current = (current as Record<string, unknown>)[key];
  }
  if (typeof current === 'string' || typeof current === 'number' || typeof current === 'boolean') {
    return String(current);
  }
  return null;
}

export function resolveEventValues(body: AcquirerEventBody): string[] | null {
  const values: string[] = [];
  for (const property of body.signature.properties) {
    const value = readPath(body.data, property);
    if (value === null) return null;
    values.push(value);
  }
  return values;
}

export function eventChecksum(body: AcquirerEventBody, secret: string): string {
  const values = resolveEventValues(body);
  if (values === null) throw new Error('Event properties cannot be resolved');
  return sha256Hex(`${values.join('')}${body.timestamp}${secret}`);
}
