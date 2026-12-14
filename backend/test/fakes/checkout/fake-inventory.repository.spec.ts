import { describeInventoryRepositoryContract } from '@test/support/checkout-contract/inventory-repository.contract';
import { makeFakeCheckout } from './make-fake-checkout';

describeInventoryRepositoryContract('FakeInventoryRepository', makeFakeCheckout);
