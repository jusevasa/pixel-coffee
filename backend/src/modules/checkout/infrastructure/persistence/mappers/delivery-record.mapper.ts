import { CityCode } from '@/modules/checkout/domain/city.types';
import { DeliveryStatus } from '@/modules/checkout/domain/delivery-status.types';
import { DeliveryRecord } from '@/modules/checkout/domain/records/delivery.record';
import { DeliveryOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/delivery.orm-entity';

export function toDeliveryRecord(row: DeliveryOrmEntity): DeliveryRecord {
  return {
    id: row.id,
    transactionId: row.transactionId,
    recipientName: row.recipientName,
    phone: row.phone,
    cityCode: row.cityCode as CityCode,
    addressLine: row.addressLine,
    addressDetail: row.addressDetail,
    feeInCents: row.feeInCents,
    status: row.status as DeliveryStatus,
    cancelReason: row.cancelReason,
  };
}
