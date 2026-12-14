import { CITIES } from '../domain/cities';
import { GetDeliveryOptionsUseCase } from './get-delivery-options.use-case';

describe('GetDeliveryOptionsUseCase', () => {
  it('returns the base fee and every city', () => {
    expect(new GetDeliveryOptionsUseCase().execute()).toEqual({
      ok: true,
      value: { baseFeeInCents: 300000, cities: CITIES },
    });
  });
});
