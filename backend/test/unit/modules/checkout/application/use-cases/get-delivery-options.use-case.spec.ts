import { GetDeliveryOptionsUseCase } from '@/modules/checkout/application/use-cases/get-delivery-options.use-case';
import { CITIES } from '@/modules/checkout/domain/cities.constants';

describe('GetDeliveryOptionsUseCase', () => {
  it('returns the base fee and every city', async () => {
    expect(await new GetDeliveryOptionsUseCase().execute()).toEqual({
      ok: true,
      value: { baseFeeInCents: 300000, cities: CITIES },
    });
  });
});
