import { Injectable } from '@nestjs/common';
import { HandlePaymentEventCommand } from '@/modules/checkout/application/commands/handle-payment-event.command';
import { FinalizeTransactionPort } from '@/modules/checkout/application/ports/in/finalize-transaction.port';
import { HandlePaymentEventPort } from '@/modules/checkout/application/ports/in/handle-payment-event.port';
import { TransactionReader } from '@/modules/checkout/application/ports/out/readers/transaction.reader.port';
import { PaymentGatewayRegistry } from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { err, ok } from '@/shared/utils/result';

@Injectable()
export class HandlePaymentEventUseCase implements HandlePaymentEventPort {
  constructor(
    private readonly transactions: TransactionReader,
    private readonly registry: PaymentGatewayRegistry,
    private readonly finalize: FinalizeTransactionPort,
  ) {}

  async execute({ event }: HandlePaymentEventCommand): Promise<Result<void, AppError>> {
    const transaction = await this.transactions.findByReference(event.reference);
    if (!transaction) return ok(undefined);
    const gateway = this.registry.get(transaction.paymentProvider);
    if (!gateway) return err(AppErrors.gatewayUnavailable());
    const found = await gateway.findById(event.gatewayTransactionId);
    if (!found.ok) return err(AppErrors.gatewayUnavailable());
    const result = found.value;
    if (!result || result.reference !== transaction.reference) return ok(undefined);
    if (result.status === GatewayStatus.Pending) return ok(undefined);
    const finalized = await this.finalize.execute({
      transactionId: transaction.id,
      outcome: { kind: 'gateway', result },
    });
    return finalized.ok ? ok(undefined) : finalized;
  }
}
