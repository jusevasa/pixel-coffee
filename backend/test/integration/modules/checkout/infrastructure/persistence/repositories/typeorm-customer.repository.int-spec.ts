import { describeCustomerRepositoryContract } from '@test/support/checkout-contract/customer-repository.contract';
import { makeTypeOrmCheckout } from '@test/support/checkout-contract/make-typeorm-checkout';

describeCustomerRepositoryContract('TypeOrmCustomerRepository', makeTypeOrmCheckout);
