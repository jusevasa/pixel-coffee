import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  GET_PRODUCT_PORT,
  GetProductPort,
} from '@/modules/catalog/application/ports/in/get-product.port';
import {
  LIST_PRODUCTS_PORT,
  ListProductsPort,
} from '@/modules/catalog/application/ports/in/list-products.port';
import { ListProductsQueryDto } from '@/modules/catalog/presentation/dto/list-products.query.dto';
import { ProductResponseDto } from '@/modules/catalog/presentation/dto/product.response.dto';
import { ProductMapper } from '@/modules/catalog/presentation/mappers/product.mapper';
import { SlugPipe } from '@/modules/catalog/presentation/pipes/slug.pipe';
import { ApiErrorResponse } from '@/shared/http/api-error.dto';
import { unwrapResult } from '@/shared/http/unwrap-result';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    @Inject(LIST_PRODUCTS_PORT) private readonly listProducts: ListProductsPort,
    @Inject(GET_PRODUCT_PORT) private readonly getProduct: GetProductPort,
    private readonly mapper: ProductMapper,
  ) {}

  @Get()
  @ApiOkResponse({ type: [ProductResponseDto] })
  @ApiBadRequestResponse({ type: ApiErrorResponse, description: 'VALIDATION_ERROR' })
  async list(@Query() query: ListProductsQueryDto): Promise<ProductResponseDto[]> {
    const products = unwrapResult(await this.listProducts.execute(this.mapper.toFilters(query)));
    return products.map((p) => this.mapper.toResponse(p));
  }

  @Get(':slug')
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponse, description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({ type: ApiErrorResponse, description: 'NOT_FOUND' })
  async detail(@Param('slug', SlugPipe) slug: string): Promise<ProductResponseDto> {
    const product = unwrapResult(await this.getProduct.execute(slug));
    return this.mapper.toResponse(product);
  }
}
