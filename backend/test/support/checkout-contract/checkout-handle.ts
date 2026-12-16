import { CheckoutRepositories } from '@/modules/checkout/application/interfaces/checkout-repositories.interface';
import { UnitOfWork } from '@/modules/checkout/application/ports/out/unit-of-work.port';

export interface CheckoutHandle {
  repos: CheckoutRepositories;
  unitOfWork: UnitOfWork;
  close: () => Promise<void>;
}
