import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GET_PRODUCT_PORT } from '@/modules/catalog/application/ports/in/get-product.port';
import { LIST_PRODUCTS_PORT } from '@/modules/catalog/application/ports/in/list-products.port';
import { PRODUCT_REPOSITORY } from '@/modules/catalog/application/ports/out/product-repository.port';
import { GetProductUseCase } from '@/modules/catalog/application/use-cases/get-product.use-case';
import { ListProductsUseCase } from '@/modules/catalog/application/use-cases/list-products.use-case';
import { ProductOrmEntity } from '@/modules/catalog/infrastructure/product.orm-entity';
import { TypeOrmProductRepository } from '@/modules/catalog/infrastructure/typeorm-product.repository';
import { ProductsController } from '@/modules/catalog/presentation/controllers/products.controller';
import { ProductMapper } from '@/modules/catalog/presentation/mappers/product.mapper';

@Module({
  imports: [TypeOrmModule.forFeature([ProductOrmEntity])],
  controllers: [ProductsController],
  providers: [
    { provide: PRODUCT_REPOSITORY, useClass: TypeOrmProductRepository },
    { provide: LIST_PRODUCTS_PORT, useClass: ListProductsUseCase },
    { provide: GET_PRODUCT_PORT, useClass: GetProductUseCase },
    ProductMapper,
  ],
  exports: [PRODUCT_REPOSITORY],
})
export class CatalogModule {}
