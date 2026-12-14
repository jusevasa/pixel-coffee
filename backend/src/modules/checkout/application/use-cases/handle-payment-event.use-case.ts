import { Inject, Injectable } from '@nestjs/common';
import {
  FINALIZE_TRANSACTION_PORT,
  FinalizeTransactionPort,
} from '@/modules/checkout/application/ports/in/finalize-transaction.port';
import { HandlePaymentEventPort } from '@/modules/checkout/application/ports/in/handle-payment-event.port';
import {
  TRANSACTION_REPOSITORY,
  TransactionRepository,
} from '@/modules/checkout/application/ports/out/transaction.repository.port';
import {
  PAYMENT_GATEWAY_REGISTRY,
  PaymentGatewayRegistry,
} from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { PaymentEvent } from '@/modules/payments/domain/payment-event';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';

@Injectable()
export class HandlePaymentEventUseCase implements HandlePaymentEventPort {
  constructor(
    @Inject(TRANSACTION_REPOSITORY) private readonly transactions: TransactionRepository,
    @Inject(PAYMENT_GATEWAY_REGISTRY) private readonly registry: PaymentGatewayRegistry,
    @Inject(FINALIZE_TRANSACTION_PORT) private readonly finalize: FinalizeTransactionPort,
  ) {}

  async execute(event: PaymentEvent): Promise<Result<void, AppError>> {
    const transaction = await this.transactions.findByReference(event.reference);
    if (!transaction) return ok(undefined);
    const gateway = this.registry.get(transaction.paymentProvider);
    if (!gateway) return err(AppErrors.gatewayUnavailable());
    const found = await gateway.findById(event.gatewayTransactionId);
    if (!found.ok) return err(AppErrors.gatewayUnavailable());
    const result = found.value;
    if (!result || result.reference !== transaction.reference) return ok(undefined);
    if (result.status === 'PENDING') return ok(undefined);
    const finalized = await this.finalize.execute({
      transactionId: transaction.id,
      outcome: { kind: 'gateway', result },
    });
    return finalized.ok ? ok(undefined) : finalized;
  }
}
