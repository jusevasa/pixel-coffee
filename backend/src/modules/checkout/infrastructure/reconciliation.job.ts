import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { ReconcilePendingUseCase } from '@/modules/checkout/application/reconcile-pending.use-case';
import { CLOCK, Clock } from '@/shared/clock.port';

@Injectable()
export class ReconciliationJob {
  private readonly logger = new Logger(ReconciliationJob.name);

  constructor(
    private readonly reconcile: ReconcilePendingUseCase,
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
