import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsObject, IsUUID, Max, Min, ValidateNested } from 'class-validator';
import { CustomerRequestDto } from '@/modules/checkout/presentation/dto/customer.request.dto';
import { DeliveryRequestDto } from '@/modules/checkout/presentation/dto/delivery.request.dto';
import { PaymentRequestDto } from '@/modules/checkout/presentation/dto/payment.request.dto';

export class CreateTransactionRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  quantity!: number;

  @ApiProperty({ type: CustomerRequestDto })
  @IsObject()
  @ValidateNested()
  @Type(() => CustomerRequestDto)
  customer!: CustomerRequestDto;

  @ApiProperty({ type: DeliveryRequestDto })
  @IsObject()
  @ValidateNested()
  @Type(() => DeliveryRequestDto)
  delivery!: DeliveryRequestDto;

  @ApiProperty({ type: PaymentRequestDto })
  @IsObject()
  @ValidateNested()
  @Type(() => PaymentRequestDto)
  payment!: PaymentRequestDto;
}
