import { timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { PaymentEventVerifier } from '@/modules/payments/application/ports/out/payment-event-verifier.port';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { PaymentEvent } from '@/modules/payments/domain/interfaces/payment-event.interface';
import { WompiEventBody } from '@/modules/payments/infrastructure/gateways/wompi/wompi-event-body';
import {
  eventChecksum,
  resolveEventValues,
} from '@/modules/payments/infrastructure/gateways/wompi/wompi-signatures';
import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { err, ok } from '@/shared/utils/result';

const KNOWN_STATUSES: readonly string[] = Object.values(GatewayStatus);
const TRANSACTION_UPDATED = 'transaction.updated';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isEventBody(body: unknown): body is WompiEventBody {
  if (!isRecord(body)) return false;
  const { event, data, signature, timestamp } = body;
  if (typeof event !== 'string' || !isRecord(data) || typeof timestamp !== 'number') return false;
  if (!isRecord(signature) || typeof signature.checksum !== 'string') return false;
  const { properties } = signature;
  return Array.isArray(properties) && properties.every((p) => typeof p === 'string');
}

function sameChecksum(expected: string, received: string): boolean {
  const a = Buffer.from(expected.toLowerCase());
  const b = Buffer.from(received.toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

@Injectable()
export class WompiEventVerifier implements PaymentEventVerifier {
  readonly provider = 'wompi';

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  verify(body: unknown, headerChecksum: string | undefined): Result<PaymentEvent | null, AppError> {
    if (isRecord(body) && typeof body.event === 'string' && body.event !== TRANSACTION_UPDATED) {
      return ok(null);
    }
    if (!isEventBody(body)) return err(AppErrors.unauthorized());
    const { properties } = body.signature;
    if (!properties.includes('transaction.id') || !properties.includes('transaction.status')) {
      return err(AppErrors.unauthorized());
    }
    if (resolveEventValues(body) === null) return err(AppErrors.unauthorized());
    const received = headerChecksum ?? body.signature.checksum;
    const expected = eventChecksum(body, this.config.wompi.eventsSecret);
    if (!sameChecksum(expected, received)) return err(AppErrors.unauthorized());
    const transaction = body.data.transaction;
    if (!isRecord(transaction)) return err(AppErrors.unauthorized());
    const { id, reference, status, status_message: statusMessage } = transaction;
    if (
      typeof id !== 'string' ||
      typeof reference !== 'string' ||
      typeof status !== 'string' ||
      !KNOWN_STATUSES.includes(status)
    ) {
      return err(AppErrors.unauthorized());
    }
    return ok({
      reference,
      gatewayTransactionId: id,
      status: status as GatewayStatus,
      statusMessage: typeof statusMessage === 'string' ? statusMessage : null,
    });
  }
}
