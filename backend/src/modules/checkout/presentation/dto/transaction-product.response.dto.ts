import { ApiProperty } from '@nestjs/swagger';

export class TransactionProductResponseDto {
  @ApiProperty({ format: 'uuid', example: '0b7f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d11' })
  id!: string;
  @ApiProperty({ example: 'tinto-espacial' }) slug!: string;
  @ApiProperty({ example: 'Tinto espacial' }) name!: string;
  @ApiProperty({ example: '/media/products/tinto-espacial.v1.webp' }) imageUrl!: string;
  @ApiProperty({ example: 6 }) stock!: number;
  @ApiProperty({ example: 10 }) editionSize!: number;
}
