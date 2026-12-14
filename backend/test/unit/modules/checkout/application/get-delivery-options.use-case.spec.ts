import { GetDeliveryOptionsUseCase } from '@/modules/checkout/application/get-delivery-options.use-case';
import { CITIES } from '@/modules/checkout/domain/cities';

describe('GetDeliveryOptionsUseCase', () => {
  it('returns the base fee and every city', () => {
    expect(new GetDeliveryOptionsUseCase().execute()).toEqual({
      ok: true,
      value: { baseFeeInCents: 300000, cities: CITIES },
    });
  });
});
