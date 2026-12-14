import { describeTransactionRepositoryContract } from '@test/support/checkout-contract/transaction-repository.contract';
import { makeFakeCheckout } from './make-fake-checkout';

describeTransactionRepositoryContract('FakeTransactionRepository', makeFakeCheckout);
