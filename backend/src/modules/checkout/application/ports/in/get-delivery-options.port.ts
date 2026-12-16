import { DeliveryOptionsDto } from '@/modules/checkout/application/dtos/delivery-options.dto';
import { UseCase } from '@/shared/ports/use-case.port';
import { Result } from '@/shared/types/result.types';

export abstract class GetDeliveryOptionsPort extends UseCase<
  void,
  Result<DeliveryOptionsDto, never>
> {}
