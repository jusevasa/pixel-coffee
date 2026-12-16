import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { GetProductPort } from '@/modules/catalog/application/ports/in/get-product.port';
import { ListProductsPort } from '@/modules/catalog/application/ports/in/list-products.port';
import { ListProductsQueryDto } from '@/modules/catalog/presentation/dtos/list-products.query.dto';
import { ProductResponseDto } from '@/modules/catalog/presentation/dtos/product.response.dto';
import { ProductMapper } from '@/modules/catalog/presentation/mappers/product.mapper';
import { SlugPipe } from '@/modules/catalog/presentation/pipes/slug.pipe';
import { ApiErrorResponse } from '@/shared/http/api-error.dto';
import { unwrapResult } from '@/shared/http/unwrap-result';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsPort,
    private readonly getProduct: GetProductPort,
    private readonly mapper: ProductMapper,
  ) {}

  @Get()
  @ApiOkResponse({ type: [ProductResponseDto] })
  @ApiBadRequestResponse({ type: ApiErrorResponse, description: 'VALIDATION_ERROR' })
  async list(@Query() query: ListProductsQueryDto): Promise<ProductResponseDto[]> {
    const products = unwrapResult(
      await this.listProducts.execute({ filters: this.mapper.toFilters(query) }),
    );
    return products.map((p) => this.mapper.toResponse(p));
  }

  @Get(':slug')
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponse, description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({ type: ApiErrorResponse, description: 'NOT_FOUND' })
  async detail(@Param('slug', SlugPipe) slug: string): Promise<ProductResponseDto> {
    const product = unwrapResult(await this.getProduct.execute({ slug }));
    return this.mapper.toResponse(product);
  }
}
