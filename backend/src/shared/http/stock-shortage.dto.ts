import { ApiProperty } from '@nestjs/swagger';

export class StockShortageDto {
  @ApiProperty({ format: 'uuid', example: '0b7f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d11' })
  productId!: string;
  @ApiProperty({ example: 3 }) requested!: number;
  @ApiProperty({ example: 2 }) available!: number;
}
