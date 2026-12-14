import type { DeliveryField } from '@/domain/delivery/delivery.types';

export const SERVER_FIELDS: Readonly<Record<string, DeliveryField>> = {
  'customer.email': 'email',
  'customer.fullName': 'fullName',
  'customer.phone': 'phone',
  'delivery.cityCode': 'cityCode',
  'delivery.addressLine': 'addressLine',
  'delivery.addressDetail': 'addressDetail',
};
