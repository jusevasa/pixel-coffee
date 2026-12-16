import { ApiProperty } from '@nestjs/swagger';
import { CityResponseDto } from '@/modules/checkout/presentation/dtos/city.response.dto';

export class DeliveryOptionsResponseDto {
  @ApiProperty({ example: 300000, description: 'Tarifa base en centavos de COP' })
  baseFeeInCents!: number;
  @ApiProperty({ type: [CityResponseDto] }) cities!: CityResponseDto[];
}
