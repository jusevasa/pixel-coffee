import { EntityManager } from 'typeorm';
import { DeliveryRepository } from '@/modules/checkout/application/ports/out/delivery.repository.port';
import { DeliveryStatus } from '@/modules/checkout/domain/enums/delivery-status.enum';
import { NewDelivery } from '@/modules/checkout/domain/interfaces/new-delivery.interface';
import { DeliveryOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/delivery.orm-entity';

export class TypeOrmDeliveryRepository implements DeliveryRepository {
  constructor(private readonly manager: EntityManager) {}

  async insert(delivery: NewDelivery, now: Date): Promise<void> {
    await this.manager.insert(DeliveryOrmEntity, {
      id: delivery.id,
      transactionId: delivery.transactionId,
      recipientName: delivery.recipientName,
      phone: delivery.phone,
      cityCode: delivery.cityCode,
      addressLine: delivery.addressLine,
      addressDetail: delivery.addressDetail,
      feeInCents: delivery.feeInCents,
      status: DeliveryStatus.Pending,
      createdAt: now,
      updatedAt: now,
    });
  }

  async setStatus(
    transactionId: string,
    status: DeliveryStatus,
    now: Date,
    reason: string | null = null,
  ): Promise<void> {
    await this.manager.update(
      DeliveryOrmEntity,
      { transactionId },
      { status, cancelReason: reason, updatedAt: now },
    );
  }
}
