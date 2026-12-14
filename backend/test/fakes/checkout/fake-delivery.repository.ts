import { DeliveryRepository } from '@/modules/checkout/application/ports/out/delivery.repository.port';
import { DeliveryStatus } from '@/modules/checkout/domain/delivery-status.types';
import { NewDelivery } from '@/modules/checkout/domain/records/new-delivery';
import { InMemoryCheckoutDb } from './in-memory-checkout-db';

export class FakeDeliveryRepository implements DeliveryRepository {
  constructor(private readonly db: InMemoryCheckoutDb) {}

  insert(delivery: NewDelivery): Promise<void> {
    this.db.deliveries.set(delivery.id, { ...delivery, status: 'PENDING', cancelReason: null });
    return Promise.resolve();
  }

  setStatus(
    transactionId: string,
    status: DeliveryStatus,
    _now: Date,
    reason: string | null = null,
  ): Promise<void> {
    const delivery = [...this.db.deliveries.values()].find(
      (d) => d.transactionId === transactionId,
    );
    if (delivery) {
      delivery.status = status;
      delivery.cancelReason = reason;
    }
    return Promise.resolve();
  }
}
