import { CheckoutHandle } from '@test/support/checkout-contract/checkout-handle';
import { ProductRecord } from '@/modules/catalog/domain/product';

export type MakeCheckout = (products: ProductRecord[]) => Promise<CheckoutHandle>;
