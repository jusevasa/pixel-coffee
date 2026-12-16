import { HandlePaymentEventCommand } from '@/modules/checkout/application/commands/handle-payment-event.command';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export abstract class HandlePaymentEventPort extends UseCase<
  HandlePaymentEventCommand,
  Result<void, AppError>
> {}
