import { Injectable, Logger } from '@nestjs/common';
import { ReconcilePendingCommand } from '@/modules/checkout/application/commands/reconcile-pending.command';
import { ReconcileSummaryDto } from '@/modules/checkout/application/dtos/reconcile-summary.dto';
import { FinalizeTransactionPort } from '@/modules/checkout/application/ports/in/finalize-transaction.port';
import { ReconcilePendingPort } from '@/modules/checkout/application/ports/in/reconcile-pending.port';
import { TransactionReader } from '@/modules/checkout/application/ports/out/readers/transaction.reader.port';
import { lookupGatewayTransaction } from '@/modules/checkout/application/services/gateway-lookup';
import { Outcome } from '@/modules/checkout/application/types/finalize-outcome.types';
import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';
import { PaymentGatewayRegistry } from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';

const MIN_AGE_IN_MS = 30_000;
const BATCH_LIMIT = 50;

type Step = keyof ReconcileSummaryDto | 'untouched';

@Injectable()
export class ReconcilePendingUseCase implements ReconcilePendingPort {
  private readonly logger = new Logger(ReconcilePendingUseCase.name);

  constructor(
    private readonly transactions: TransactionReader,
    private readonly registry: PaymentGatewayRegistry,
    private readonly finalize: FinalizeTransactionPort,
  ) {}

  async execute({ now }: ReconcilePendingCommand): Promise<ReconcileSummaryDto> {
    const cutoff = new Date(now.getTime() - MIN_AGE_IN_MS);
    const pending = await this.transactions.listPendingCreatedBefore(cutoff, BATCH_LIMIT);
    const summary: ReconcileSummaryDto = { resolved: 0, expired: 0, skipped: 0 };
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
    const found = await lookupGatewayTransaction(this.registry, transaction);
    if (!found.ok) return 'skipped';
    const gatewayResult = found.value;
    if (gatewayResult && gatewayResult.status !== GatewayStatus.Pending) {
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
