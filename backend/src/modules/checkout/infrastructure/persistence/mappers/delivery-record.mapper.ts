import { DeliveryStatus } from '@/modules/checkout/domain/enums/delivery-status.enum';
import { DeliveryRecord } from '@/modules/checkout/domain/interfaces/delivery.interface';
import { DeliveryOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/delivery.orm-entity';
import { CityCode } from '@/shared/enums/city-code.enum';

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
