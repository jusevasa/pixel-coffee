import { Inject, Injectable, Logger } from '@nestjs/common';
import { AppError, AppErrors } from '../../../shared/app-error';
import { Result, err, ok } from '../../../shared/result';
import { PAYMENT_GATEWAY, PaymentGateway } from '../../payments/application/payment-gateway.port';
import { CHECKOUT_STORE, CheckoutStore, TransactionDetails } from './checkout-store.port';
import { FinalizeTransactionUseCase } from './finalize-transaction.use-case';
import { lookupGatewayTransaction } from './gateway-lookup';

@Injectable()
export class GetTransactionUseCase {
  private readonly logger = new Logger(GetTransactionUseCase.name);

  constructor(
    @Inject(CHECKOUT_STORE) private readonly store: CheckoutStore,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    private readonly finalize: FinalizeTransactionUseCase,
  ) {}

  async execute(id: string): Promise<Result<TransactionDetails, AppError>> {
    const details = await this.store.findDetails(id);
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
