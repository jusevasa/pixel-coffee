import { ApiProperty } from '@nestjs/swagger';
import { CityCode } from '@/modules/checkout/domain/city.types';

export class QuoteResponseDto {
  @ApiProperty({ format: 'uuid', example: '0b7f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d11' })
  productId!: string;
  @ApiProperty({ example: 2 }) quantity!: number;
  @ApiProperty({ example: 'BOG' }) cityCode!: CityCode;
  @ApiProperty({ example: 'Bogotá' }) cityName!: string;
  @ApiProperty({ example: 9000000 }) unitPriceInCents!: number;
  @ApiProperty({ example: 18000000 }) subtotalInCents!: number;
  @ApiProperty({ example: 300000 }) baseFeeInCents!: number;
  @ApiProperty({ example: 800000 }) deliveryFeeInCents!: number;
  @ApiProperty({ example: 19100000 }) totalInCents!: number;
  @ApiProperty({ example: 'COP' }) currency!: 'COP';
  @ApiProperty({ example: 7 }) available!: number;
}
