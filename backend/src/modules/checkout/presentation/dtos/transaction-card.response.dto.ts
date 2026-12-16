import { ApiProperty } from '@nestjs/swagger';
import { CardBrand } from '@/modules/checkout/domain/enums/card-brand.enum';

export class TransactionCardResponseDto {
  @ApiProperty({ example: 'VISA', enum: ['VISA', 'MASTERCARD', 'AMEX'] }) brand!: CardBrand;
  @ApiProperty({ example: '4242' }) last4!: string;
  @ApiProperty({ example: 1 }) installments!: number;
}
