import { describeDeliveryRepositoryContract } from '@test/support/checkout-contract/delivery-repository.contract';
import { makeTypeOrmCheckout } from '@test/support/checkout-contract/make-typeorm-checkout';

describeDeliveryRepositoryContract('TypeOrmDeliveryRepository', makeTypeOrmCheckout);
