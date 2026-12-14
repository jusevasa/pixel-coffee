import { ApiProperty } from '@nestjs/swagger';

export class ProductResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ example: 'tinto-espacial' }) slug!: string;
  @ApiProperty({ example: 'Tinto espacial' }) name!: string;
  @ApiProperty() description!: string;
  @ApiProperty({ example: '/media/products/tinto-espacial.v1.webp' }) imageUrl!: string;
  @ApiProperty({ example: 9000000, description: 'Precio en centavos de COP' })
  priceInCents!: number;
  @ApiProperty({ example: 10 }) editionSize!: number;
  @ApiProperty({ example: 7 }) stock!: number;
}
