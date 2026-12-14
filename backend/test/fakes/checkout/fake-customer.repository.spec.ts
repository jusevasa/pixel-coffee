import { describeCustomerRepositoryContract } from '@test/support/checkout-contract/customer-repository.contract';
import { makeFakeCheckout } from './make-fake-checkout';

describeCustomerRepositoryContract('FakeCustomerRepository', makeFakeCheckout);
