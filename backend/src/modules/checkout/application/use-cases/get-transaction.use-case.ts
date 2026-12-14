import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  FINALIZE_TRANSACTION_PORT,
  FinalizeTransactionPort,
} from '@/modules/checkout/application/ports/in/finalize-transaction.port';
import { GetTransactionPort } from '@/modules/checkout/application/ports/in/get-transaction.port';
import {
  TRANSACTION_REPOSITORY,
  TransactionRepository,
} from '@/modules/checkout/application/ports/out/transaction.repository.port';
import { lookupGatewayTransaction } from '@/modules/checkout/application/services/gateway-lookup';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import {
  PAYMENT_GATEWAY_REGISTRY,
  PaymentGatewayRegistry,
} from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';

@Injectable()
export class GetTransactionUseCase implements GetTransactionPort {
  private readonly logger = new Logger(GetTransactionUseCase.name);

  constructor(
    @Inject(TRANSACTION_REPOSITORY) private readonly transactions: TransactionRepository,
    @Inject(PAYMENT_GATEWAY_REGISTRY) private readonly registry: PaymentGatewayRegistry,
    @Inject(FINALIZE_TRANSACTION_PORT) private readonly finalize: FinalizeTransactionPort,
  ) {}

  async execute(id: string): Promise<Result<TransactionDetails, AppError>> {
    const details = await this.transactions.findDetails(id);
    if (!details) return err(AppErrors.notFound('Transaction'));
    if (details.transaction.status !== 'PENDING') return ok(details);
    return this.sync(details);
  }

  private async sync(details: TransactionDetails): Promise<Result<TransactionDetails, AppError>> {
    const { id, reference } = details.transaction;
    const found = await lookupGatewayTransaction(this.registry, details.transaction);
    if (!found.ok) {
      this.logger.warn(`Gateway lookup failed for ${reference}: ${found.error.kind}`);
      return ok(details);
    }
    if (!found.value || found.value.status === 'PENDING') return ok(details);
    return this.finalize.execute({
      transactionId: id,
      outcome: { kind: 'gateway', result: found.value },
    });
  }
}
