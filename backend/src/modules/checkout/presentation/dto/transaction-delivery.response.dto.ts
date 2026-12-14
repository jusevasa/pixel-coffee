import { ApiProperty } from '@nestjs/swagger';
import { CityCode } from '@/modules/checkout/domain/city.types';
import { DeliveryStatus } from '@/modules/checkout/domain/delivery-status.types';

export class TransactionDeliveryResponseDto {
  @ApiProperty({ example: 'BOG' }) cityCode!: CityCode;
  @ApiProperty({ example: 'Bogotá' }) cityName!: string;
  @ApiProperty({ example: 'Calle 1 # 2-3' }) addressLine!: string;
  @ApiProperty({ type: String, nullable: true, example: 'Apto 401' })
  addressDetail!: string | null;
  @ApiProperty({ example: 'ASSIGNED' }) status!: DeliveryStatus;
}
