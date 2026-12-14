import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { ProductResponseDto } from '@/modules/catalog/presentation/dto/product.response.dto';
import { joinUrl } from '@/shared/url';

@Injectable()
export class ProductMapper {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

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
