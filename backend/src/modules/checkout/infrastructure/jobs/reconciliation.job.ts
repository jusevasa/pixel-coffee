import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import {
  RECONCILE_PENDING_PORT,
  ReconcilePendingPort,
} from '@/modules/checkout/application/ports/in/reconcile-pending.port';
import { CLOCK, Clock } from '@/shared/clock.port';

@Injectable()
export class ReconciliationJob {
  private readonly logger = new Logger(ReconciliationJob.name);

  constructor(
    @Inject(RECONCILE_PENDING_PORT) private readonly reconcile: ReconcilePendingPort,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE, { waitForCompletion: true })
  async run(): Promise<void> {
    if (!this.config.reconciliationEnabled) return;
    const { resolved, expired, skipped } = await this.reconcile.execute(this.clock.now());
    this.logger.log(`Reconciliation: resolved=${resolved} expired=${expired} skipped=${skipped}`);
  }
}
