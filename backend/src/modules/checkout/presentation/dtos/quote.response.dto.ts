import { ApiProperty } from '@nestjs/swagger';
import { QuoteItemResponseDto } from '@/modules/checkout/presentation/dtos/quote-item.response.dto';
import { CityCode } from '@/shared/enums/city-code.enum';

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
