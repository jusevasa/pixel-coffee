import { Injectable } from '@nestjs/common';
import { BASE_FEE_IN_CENTS, CITIES, City } from '@/modules/checkout/domain/cities';
import { ok, Result } from '@/shared/result';

export interface DeliveryOptions {
  baseFeeInCents: number;
  cities: readonly City[];
}

@Injectable()
export class GetDeliveryOptionsUseCase {
  execute(): Result<DeliveryOptions, never> {
    return ok({ baseFeeInCents: BASE_FEE_IN_CENTS, cities: CITIES });
  }
}
