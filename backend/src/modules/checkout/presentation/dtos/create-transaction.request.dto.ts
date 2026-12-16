import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsObject, ValidateNested } from 'class-validator';
import { MAX_ITEMS } from '@/modules/checkout/domain/constants/checkout.constants';
import { CustomerRequestDto } from '@/modules/checkout/presentation/dtos/customer.request.dto';
import { DeliveryRequestDto } from '@/modules/checkout/presentation/dtos/delivery.request.dto';
import { OrderItemRequestDto } from '@/modules/checkout/presentation/dtos/order-item.request.dto';
import { PaymentRequestDto } from '@/modules/checkout/presentation/dtos/payment.request.dto';

export class CreateTransactionRequestDto {
  @ApiProperty({ type: [OrderItemRequestDto], minItems: 1, maxItems: MAX_ITEMS })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => OrderItemRequestDto)
  items!: OrderItemRequestDto[];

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
