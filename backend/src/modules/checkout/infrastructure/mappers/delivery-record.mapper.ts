import { DeliveryStatus } from '@/modules/checkout/domain/enums/delivery-status.enum';
import { DeliveryRecord } from '@/modules/checkout/domain/interfaces/delivery.interface';
import { DeliveryEntity } from '@/modules/checkout/infrastructure/entities/delivery.entity';
import { CityCode } from '@/shared/enums/city-code.enum';

export function toDeliveryRecord(row: DeliveryEntity): DeliveryRecord {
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
