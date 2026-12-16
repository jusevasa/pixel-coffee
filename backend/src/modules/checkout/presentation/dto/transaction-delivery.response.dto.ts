import { ApiProperty } from '@nestjs/swagger';
import { DeliveryStatus } from '@/modules/checkout/domain/enums/delivery-status.enum';
import { CityCode } from '@/shared/enums/city-code.enum';

export class TransactionDeliveryResponseDto {
  @ApiProperty({ example: 'BOG' }) cityCode!: CityCode;
  @ApiProperty({ example: 'Bogotá' }) cityName!: string;
  @ApiProperty({ example: 'Calle 1 # 2-3' }) addressLine!: string;
  @ApiProperty({ type: String, nullable: true, example: 'Apto 401' })
  addressDetail!: string | null;
  @ApiProperty({ example: 'ASSIGNED' }) status!: DeliveryStatus;
}
