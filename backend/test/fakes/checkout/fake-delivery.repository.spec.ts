import { describeDeliveryRepositoryContract } from '@test/support/checkout-contract/delivery-repository.contract';
import { makeFakeCheckout } from './make-fake-checkout';

describeDeliveryRepositoryContract('FakeDeliveryRepository', makeFakeCheckout);
