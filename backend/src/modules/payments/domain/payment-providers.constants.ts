export const PAYMENT_PROVIDERS = ['wompi'] as const;

export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];
