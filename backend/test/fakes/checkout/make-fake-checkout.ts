import { MakeCheckout } from '@test/support/checkout-contract/make-checkout';
import { fakeCheckoutRepositories } from './fake-checkout-repositories';
import { FakeUnitOfWork } from './fake-unit-of-work';
import { InMemoryCheckoutDb } from './in-memory-checkout-db';

export const makeFakeCheckout: MakeCheckout = (products) => {
  const db = new InMemoryCheckoutDb(products);
  return Promise.resolve({
    repos: fakeCheckoutRepositories(db),
    unitOfWork: new FakeUnitOfWork(db),
    close: () => Promise.resolve(),
  });
};
