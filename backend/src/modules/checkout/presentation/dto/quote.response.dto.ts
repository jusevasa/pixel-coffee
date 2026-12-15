import { ApiProperty } from '@nestjs/swagger';
import { CityCode } from '@/modules/checkout/domain/city.types';
import { QuoteItemResponseDto } from '@/modules/checkout/presentation/dto/quote-item.response.dto';

export class QuoteResponseDto {
  @ApiProperty({ type: [QuoteItemResponseDto] }) items!: QuoteItemResponseDto[];
  @ApiProperty({ example: 'BOG' }) cityCode!: CityCode;
  @ApiProperty({ example: 'Bogotá' }) cityName!: string;
  @ApiProperty({ example: 18000000 }) subtotalInCents!: number;
  @ApiProperty({ example: 300000 }) baseFeeInCents!: number;
  @ApiProperty({ example: 800000 }) deliveryFeeInCents!: number;
  @ApiProperty({ example: 19100000 }) totalInCents!: number;
  @ApiProperty({ example: 'COP' }) currency!: 'COP';
}
