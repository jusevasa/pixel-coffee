import { ApiProperty } from '@nestjs/swagger';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { stripLeadingSlashes, stripTrailingSlashes } from '@/shared/url';

export class ProductView {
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

export function joinUrl(base: string, path: string): string {
  return `${stripTrailingSlashes(base)}/${stripLeadingSlashes(path)}`;
}

export function toProductView(p: ProductRecord, mediaBaseUrl: string): ProductView {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    imageUrl: joinUrl(mediaBaseUrl, p.imagePath),
    priceInCents: p.priceInCents,
    editionSize: p.editionSize,
    stock: p.stock,
  };
}
