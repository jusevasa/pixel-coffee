import { makeTypeOrmCheckout } from '@test/support/checkout-contract/make-typeorm-checkout';
import { describeUnitOfWorkContract } from '@test/support/checkout-contract/unit-of-work.contract';

describeUnitOfWorkContract('TypeOrmUnitOfWork', makeTypeOrmCheckout);
