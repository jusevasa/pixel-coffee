import { Injectable, Logger } from '@nestjs/common';
import { FinalizeTransactionPort } from '@/modules/checkout/application/ports/in/finalize-transaction.port';
import { GetTransactionPort } from '@/modules/checkout/application/ports/in/get-transaction.port';
import { TransactionReader } from '@/modules/checkout/application/ports/out/readers/transaction.reader.port';
import { GetTransactionQuery } from '@/modules/checkout/application/queries/get-transaction.query';
import { lookupGatewayTransaction } from '@/modules/checkout/application/services/gateway-lookup';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { PaymentGatewayRegistry } from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';
import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { err, ok } from '@/shared/utils/result';

@Injectable()
export class GetTransactionUseCase implements GetTransactionPort {
  private readonly logger = new Logger(GetTransactionUseCase.name);

  constructor(
    private readonly transactions: TransactionReader,
    private readonly registry: PaymentGatewayRegistry,
    private readonly finalize: FinalizeTransactionPort,
  ) {}

  async execute(query: GetTransactionQuery): Promise<Result<TransactionDetails, AppError>> {
    const details = await this.transactions.findDetails(query.transactionId);
    if (!details) return err(AppErrors.notFound('Transaction'));
    if (details.transaction.status !== TransactionStatus.Pending) return ok(details);
    return this.sync(details);
  }

  private async sync(details: TransactionDetails): Promise<Result<TransactionDetails, AppError>> {
    const { id, reference } = details.transaction;
    const found = await lookupGatewayTransaction(this.registry, details.transaction);
    if (!found.ok) {
      this.logger.warn(`Gateway lookup failed for ${reference}: ${found.error.kind}`);
      return ok(details);
    }
    if (!found.value || found.value.status === GatewayStatus.Pending) return ok(details);
    return this.finalize.execute({
      transactionId: id,
      outcome: { kind: 'gateway', result: found.value },
    });
  }
}
