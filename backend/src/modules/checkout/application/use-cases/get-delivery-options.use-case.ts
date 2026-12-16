import { Injectable } from '@nestjs/common';
import { DeliveryOptions } from '@/modules/checkout/application/ports/in/delivery-options';
import { GetDeliveryOptionsPort } from '@/modules/checkout/application/ports/in/get-delivery-options.port';
import { BASE_FEE_IN_CENTS, CITIES } from '@/shared/constants/cities.constants';
import { Result } from '@/shared/types/result.types';
import { ok } from '@/shared/utils/result';

@Injectable()
export class GetDeliveryOptionsUseCase implements GetDeliveryOptionsPort {
  async execute(): Promise<Result<DeliveryOptions, never>> {
    return ok({ baseFeeInCents: BASE_FEE_IN_CENTS, cities: CITIES });
  }
}
