import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { MAX_ITEMS } from '@/modules/checkout/domain/constants/checkout.constants';
import { OrderItemRequestDto } from '@/modules/checkout/presentation/dtos/order-item.request.dto';

export class QuoteRequestDto {
  @ApiProperty({ type: [OrderItemRequestDto], minItems: 1, maxItems: MAX_ITEMS })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => OrderItemRequestDto)
  items!: OrderItemRequestDto[];

  @ApiProperty({ example: 'BOG' })
  @IsString()
  @MaxLength(10)
  cityCode!: string;
}
