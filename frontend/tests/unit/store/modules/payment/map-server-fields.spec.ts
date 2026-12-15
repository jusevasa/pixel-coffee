import { describe, expect, it } from 'vitest';
import { mapServerFields } from '@/store/modules/payment/map-server-fields';

describe('mapServerFields', () => {
  it('maps each known server field to its delivery field', () => {
    expect(
      mapServerFields({
        'customer.email': 'Correo inválido',
        'customer.fullName': 'Nombre',
        'customer.phone': 'Celular',
        'delivery.cityCode': 'Ciudad',
        'delivery.addressLine': 'Dirección',
        'delivery.addressDetail': 'Detalle',
      }),
    ).toEqual({
      email: 'Correo inválido',
      fullName: 'Nombre',
      phone: 'Celular',
      cityCode: 'Ciudad',
      addressLine: 'Dirección',
      addressDetail: 'Detalle',
    });
  });

  it('ignores fields the delivery form does not show', () => {
    expect(mapServerFields({ 'payment.cardToken': 'x', 'customer.email': 'Malo' })).toEqual({
      email: 'Malo',
    });
    expect(mapServerFields({})).toEqual({});
  });
});
