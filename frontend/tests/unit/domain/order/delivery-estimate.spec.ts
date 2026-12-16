import { expect, it } from 'vitest';
import { deliveryEstimate } from '@/domain/order/delivery-estimate';

it.each([
  ['BOG', 'De 2 a 3 días hábiles'],
  ['MDE', 'De 4 a 6 días hábiles'],
  ['CLO', 'De 4 a 6 días hábiles'],
])('deliveryEstimate(%s)', (cityCode, text) => expect(deliveryEstimate(cityCode)).toBe(text));
