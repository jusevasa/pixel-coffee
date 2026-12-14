import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  TRANSACTION_REPOSITORY,
  TransactionRepository,
} from '@/modules/checkout/application/ports/out/transaction.repository.port';
import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';
import {
  PAYMENT_GATEWAY,
  PaymentGateway,
} from '@/modules/payments/application/ports/out/payment-gateway.port';
import { FinalizeTransactionUseCase, Outcome } from './finalize-transaction.use-case';
import { lookupGatewayTransaction } from './gateway-lookup';

const MIN_AGE_IN_MS = 30_000;
const BATCH_LIMIT = 50;

export interface ReconcileSummary {
  resolved: number;
  expired: number;
  skipped: number;
}

type Step = keyof ReconcileSummary | 'untouched';

@Injectable()
export class ReconcilePendingUseCase {
  private readonly logger = new Logger(ReconcilePendingUseCase.name);

  constructor(
    @Inject(TRANSACTION_REPOSITORY) private readonly transactions: TransactionRepository,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    private readonly finalize: FinalizeTransactionUseCase,
  ) {}

  async execute(now: Date): Promise<ReconcileSummary> {
    const cutoff = new Date(now.getTime() - MIN_AGE_IN_MS);
    const pending = await this.transactions.listPendingCreatedBefore(cutoff, BATCH_LIMIT);
    const summary: ReconcileSummary = { resolved: 0, expired: 0, skipped: 0 };
    for (const transaction of pending) {
      const step = await this.reconcileOne(transaction, now);
      if (step !== 'untouched') summary[step] += 1;
    }
    return summary;
  }

  private async reconcileOne(transaction: TransactionRecord, now: Date): Promise<Step> {
    try {
      return await this.decide(transaction, now);
    } catch (error) {
      this.logger.warn(
        `Reconciliation failed for ${transaction.reference}: ${error instanceof Error ? error.name : 'unknown'}`,
      );
      return 'skipped';
    }
  }

  private async decide(transaction: TransactionRecord, now: Date): Promise<Step> {
    const found = await lookupGatewayTransaction(this.gateway, transaction);
    if (!found.ok) return 'skipped';
    const gatewayResult = found.value;
    if (gatewayResult && gatewayResult.status !== 'PENDING') {
      return this.apply(transaction, { kind: 'gateway', result: gatewayResult }, 'resolved');
    }
    if (transaction.reservationExpiresAt.getTime() < now.getTime()) {
      return this.apply(transaction, { kind: 'expire' }, 'expired');
    }
    return 'untouched';
  }

  private async apply(
    transaction: TransactionRecord,
    outcome: Outcome,
    counted: 'resolved' | 'expired',
  ): Promise<Step> {
    const finalized = await this.finalize.execute({ transactionId: transaction.id, outcome });
    return finalized.ok ? counted : 'skipped';
  }
}
