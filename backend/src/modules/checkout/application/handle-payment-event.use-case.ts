import { Inject, Injectable } from '@nestjs/common';
import { PaymentEvent } from '@/modules/payments/application/payment-event-verifier.port';
import {
  PAYMENT_GATEWAY,
  PaymentGateway,
} from '@/modules/payments/application/payment-gateway.port';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';
import { CHECKOUT_STORE, CheckoutStore } from './checkout-store.port';
import { FinalizeTransactionUseCase } from './finalize-transaction.use-case';

@Injectable()
export class HandlePaymentEventUseCase {
  constructor(
    @Inject(CHECKOUT_STORE) private readonly store: CheckoutStore,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    private readonly finalize: FinalizeTransactionUseCase,
  ) {}

  async execute(event: PaymentEvent): Promise<Result<void, AppError>> {
    const found = await this.gateway.findById(event.wompiTransactionId);
    if (!found.ok) return err(AppErrors.gatewayUnavailable());
    const result = found.value;
    if (!result) return ok(undefined);
    const transaction = await this.store.findByReference(result.reference);
    if (!transaction || result.status === 'PENDING') return ok(undefined);
    const finalized = await this.finalize.execute({
      transactionId: transaction.id,
      outcome: { kind: 'gateway', result },
    });
    return finalized.ok ? ok(undefined) : finalized;
  }
}
