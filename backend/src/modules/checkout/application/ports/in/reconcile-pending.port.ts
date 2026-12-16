import { ReconcileSummary } from '@/modules/checkout/application/ports/in/reconcile-summary';
import { UseCase } from '@/shared/ports/use-case.port';

export interface ReconcilePendingPort extends UseCase<Date, ReconcileSummary> {}

export const RECONCILE_PENDING_PORT = Symbol('RECONCILE_PENDING_PORT');
