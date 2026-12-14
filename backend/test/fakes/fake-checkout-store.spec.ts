import { describeStoreContract } from '../support/store-contract';
import { FakeCheckoutStore } from './fake-checkout-store';

describeStoreContract('FakeCheckoutStore', (products) =>
  Promise.resolve({
    store: new FakeCheckoutStore(products),
    close: () => Promise.resolve(),
  }),
);
