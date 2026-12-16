import { ApiProperty } from '@nestjs/swagger';
import { TransactionProductResponseDto } from '@/modules/checkout/presentation/dtos/transaction-product.response.dto';

export class TransactionItemResponseDto {
  @ApiProperty({ type: TransactionProductResponseDto }) product!: TransactionProductResponseDto;
  @ApiProperty({ example: 2 }) quantity!: number;
  @ApiProperty({ example: 9000000 }) unitPriceInCents!: number;
  @ApiProperty({ example: 18000000 }) subtotalInCents!: number;
  @ApiProperty({ type: [Number], example: [4, 5] }) assignedCopies!: number[];
}
