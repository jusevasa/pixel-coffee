import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  TRANSACTION_REPOSITORY,
  TransactionRepository,
} from '@/modules/checkout/application/ports/out/transaction.repository.port';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import {
  PAYMENT_GATEWAY,
  PaymentGateway,
} from '@/modules/payments/application/ports/out/payment-gateway.port';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';
import { FinalizeTransactionUseCase } from './finalize-transaction.use-case';
import { lookupGatewayTransaction } from './gateway-lookup';

@Injectable()
export class GetTransactionUseCase {
  private readonly logger = new Logger(GetTransactionUseCase.name);

  constructor(
    @Inject(TRANSACTION_REPOSITORY) private readonly transactions: TransactionRepository,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    private readonly finalize: FinalizeTransactionUseCase,
  ) {}

  async execute(id: string): Promise<Result<TransactionDetails, AppError>> {
    const details = await this.transactions.findDetails(id);
    if (!details) return err(AppErrors.notFound('Transaction'));
    if (details.transaction.status !== 'PENDING') return ok(details);
    return this.sync(details);
  }

  private async sync(details: TransactionDetails): Promise<Result<TransactionDetails, AppError>> {
    const { id, reference, wompiTransactionId } = details.transaction;
    const found = await lookupGatewayTransaction(this.gateway, { reference, wompiTransactionId });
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
