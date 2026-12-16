import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { ReconcilePendingPort } from '@/modules/checkout/application/ports/in/reconcile-pending.port';
import { Clock } from '@/shared/ports/clock.port';

@Injectable()
export class ReconciliationJob {
  private readonly logger = new Logger(ReconciliationJob.name);

  constructor(
    private readonly reconcile: ReconcilePendingPort,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE, { waitForCompletion: true })
  async run(): Promise<void> {
    if (!this.config.reconciliationEnabled) return;
    const { resolved, expired, skipped } = await this.reconcile.execute({ now: this.clock.now() });
    this.logger.log(`Reconciliation: resolved=${resolved} expired=${expired} skipped=${skipped}`);
  }
}
