import { ApiProperty } from '@nestjs/swagger';

export class QuoteItemResponseDto {
  @ApiProperty({ format: 'uuid', example: '0b7f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d11' })
  productId!: string;
  @ApiProperty({ example: 2 }) quantity!: number;
  @ApiProperty({ example: 9000000 }) unitPriceInCents!: number;
  @ApiProperty({ example: 18000000 }) subtotalInCents!: number;
  @ApiProperty({ example: 7 }) available!: number;
}
