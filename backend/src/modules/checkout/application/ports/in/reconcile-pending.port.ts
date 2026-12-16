import { ReconcilePendingCommand } from '@/modules/checkout/application/commands/reconcile-pending.command';
import { ReconcileSummaryDto } from '@/modules/checkout/application/dtos/reconcile-summary.dto';
import { UseCase } from '@/shared/ports/use-case.port';

export abstract class ReconcilePendingPort extends UseCase<
  ReconcilePendingCommand,
  ReconcileSummaryDto
> {}
