export const PRODUCT_AVAILABILITIES = ['available', 'low'] as const;

export type ProductAvailability = (typeof PRODUCT_AVAILABILITIES)[number];
