import {
  ArgumentMetadata,
  BadRequestException,
  Controller,
  Get,
  Inject,
  Injectable,
  Param,
  PipeTransform,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { GetProductUseCase } from '@/modules/catalog/application/get-product.use-case';
import { ListProductsUseCase } from '@/modules/catalog/application/list-products.use-case';
import { AppErrors } from '@/shared/app-errors';
import { ApiErrorResponse } from '@/shared/http/api-error.dto';
import { unwrapResult } from '@/shared/http/unwrap-result';
import { ProductView, toProductView } from './product.presenter';

const SLUG_PATTERN = /^[a-z0-9-]{1,60}$/;

@Injectable()
export class SlugPipe implements PipeTransform<string, string> {
  transform(value: string, metadata: ArgumentMetadata): string {
    if (SLUG_PATTERN.test(value)) return value;
    const field = metadata.data ?? 'slug';
    throw new BadRequestException({
      message: AppErrors.validation({}).message,
      fields: { [field]: 'El identificador no es válido' },
    });
  }
}

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get()
  @ApiOkResponse({ type: [ProductView] })
  async list(): Promise<ProductView[]> {
    const products = unwrapResult(await this.listProducts.execute());
    return products.map((p) => toProductView(p, this.config.mediaBaseUrl));
  }

  @Get(':slug')
  @ApiOkResponse({ type: ProductView })
  @ApiBadRequestResponse({ type: ApiErrorResponse, description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({ type: ApiErrorResponse, description: 'NOT_FOUND' })
  async detail(@Param('slug', SlugPipe) slug: string): Promise<ProductView> {
    const product = unwrapResult(await this.getProduct.execute(slug));
    return toProductView(product, this.config.mediaBaseUrl);
  }
}
