import { CheckoutHandle } from '@test/support/checkout-contract/checkout-handle';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';

export type MakeCheckout = (products: ProductRecord[]) => Promise<CheckoutHandle>;
