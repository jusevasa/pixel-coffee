import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { MAX_SEARCH_LENGTH } from '@/modules/catalog/domain/catalog.constants';
import {
  PRODUCT_AVAILABILITIES,
  ProductAvailability,
} from '@/modules/catalog/domain/product-availability.constants';

export class ListProductsQueryDto {
  @ApiPropertyOptional({ example: 'colibri', maxLength: MAX_SEARCH_LENGTH })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  })
  @IsString()
  @MaxLength(MAX_SEARCH_LENGTH)
  q?: string;

  @ApiPropertyOptional({ enum: PRODUCT_AVAILABILITIES })
  @IsOptional()
  @IsIn(PRODUCT_AVAILABILITIES)
  availability?: ProductAvailability;

  @ApiPropertyOptional({ example: 7000000, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxPriceInCents?: number;
}
