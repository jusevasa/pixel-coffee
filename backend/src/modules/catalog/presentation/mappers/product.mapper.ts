import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { ProductFilters } from '@/modules/catalog/domain/interfaces/product-filters.interface';
import { ListProductsQueryDto } from '@/modules/catalog/presentation/dtos/list-products.query.dto';
import { ProductResponseDto } from '@/modules/catalog/presentation/dtos/product.response.dto';
import { joinUrl } from '@/shared/utils/url';

@Injectable()
export class ProductMapper {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  toFilters(query: ListProductsQueryDto): ProductFilters {
    return {
      ...(query.q !== undefined && { text: query.q }),
      ...(query.availability !== undefined && { availability: query.availability }),
      ...(query.maxPriceInCents !== undefined && { maxPriceInCents: query.maxPriceInCents }),
    };
  }

  toResponse(record: ProductRecord): ProductResponseDto {
    return {
      id: record.id,
      slug: record.slug,
      name: record.name,
      description: record.description,
      imageUrl: joinUrl(this.config.mediaBaseUrl, record.imagePath),
      priceInCents: record.priceInCents,
      editionSize: record.editionSize,
      stock: record.stock,
    };
  }
}
