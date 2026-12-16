import { EntityManager } from 'typeorm';
import { DeliveryRepository } from '@/modules/checkout/application/ports/out/repositories/delivery.repository.port';
import { DeliveryStatus } from '@/modules/checkout/domain/enums/delivery-status.enum';
import { NewDelivery } from '@/modules/checkout/domain/interfaces/new-delivery.interface';
import { DeliveryEntity } from '@/modules/checkout/infrastructure/entities/delivery.entity';

export class TypeOrmDeliveryRepository implements DeliveryRepository {
  constructor(private readonly manager: EntityManager) {}

  async insert(delivery: NewDelivery, now: Date): Promise<void> {
    await this.manager.insert(DeliveryEntity, {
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
      DeliveryEntity,
      { transactionId },
      { status, cancelReason: reason, updatedAt: now },
    );
  }
}
