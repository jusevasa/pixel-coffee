import { ApiProperty } from '@nestjs/swagger';

export class TransactionAmountsResponseDto {
  @ApiProperty({ example: 9000000 }) unitPriceInCents!: number;
  @ApiProperty({ example: 9000000 }) subtotalInCents!: number;
  @ApiProperty({ example: 300000 }) baseFeeInCents!: number;
  @ApiProperty({ example: 800000 }) deliveryFeeInCents!: number;
  @ApiProperty({ example: 10100000 }) totalInCents!: number;
  @ApiProperty({ example: 'COP' }) currency!: 'COP';
}
