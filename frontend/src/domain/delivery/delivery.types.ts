export type DeliveryField =
  'fullName' | 'email' | 'phone' | 'cityCode' | 'addressLine' | 'addressDetail';

export type DeliveryInput = {
  fullName: string;
  email: string;
  phone: string;
  cityCode: string;
  addressLine: string;
  addressDetail: string;
};
