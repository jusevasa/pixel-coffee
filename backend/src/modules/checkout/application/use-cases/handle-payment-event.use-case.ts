import { Inject, Injectable } from '@nestjs/common';
import {
  FINALIZE_TRANSACTION_PORT,
  FinalizeTransactionPort,
} from '@/modules/checkout/application/ports/in/finalize-transaction.port';
import { HandlePaymentEventPort } from '@/modules/checkout/application/ports/in/handle-payment-event.port';
import {
  TRANSACTION_READER,
  TransactionReader,
} from '@/modules/checkout/application/ports/out/transaction-reader.port';
import {
  PAYMENT_GATEWAY_REGISTRY,
  PaymentGatewayRegistry,
} from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { PaymentEvent } from '@/modules/payments/domain/payment-event';
import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { err, ok } from '@/shared/utils/result';

@Injectable()
export class HandlePaymentEventUseCase implements HandlePaymentEventPort {
  constructor(
    @Inject(TRANSACTION_READER) private readonly transactions: TransactionReader,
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
