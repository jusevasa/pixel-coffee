import { Injectable } from '@nestjs/common';
import { DeliveryOptions } from '@/modules/checkout/application/ports/in/delivery-options';
import { GetDeliveryOptionsPort } from '@/modules/checkout/application/ports/in/get-delivery-options.port';
import { BASE_FEE_IN_CENTS, CITIES } from '@/modules/checkout/domain/cities.constants';
import { ok } from '@/shared/result';
import { Result } from '@/shared/result.types';

@Injectable()
export class GetDeliveryOptionsUseCase implements GetDeliveryOptionsPort {
  async execute(): Promise<Result<DeliveryOptions, never>> {
    return ok({ baseFeeInCents: BASE_FEE_IN_CENTS, cities: CITIES });
  }
}
