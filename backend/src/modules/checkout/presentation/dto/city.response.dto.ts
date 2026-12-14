import { ApiProperty } from '@nestjs/swagger';

export class CityResponseDto {
  @ApiProperty({ example: 'BOG' }) code!: string;
  @ApiProperty({ example: 'Bogotá' }) name!: string;
  @ApiProperty({ example: 800000, description: 'Costo de envío en centavos de COP' })
  deliveryFeeInCents!: number;
}
