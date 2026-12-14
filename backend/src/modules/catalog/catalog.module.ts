import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GetProductUseCase } from './application/get-product.use-case';
import { ListProductsUseCase } from './application/list-products.use-case';
import { PRODUCT_REPOSITORY } from './application/product-repository.port';
import { ProductOrmEntity } from './infrastructure/product.orm-entity';
import { TypeOrmProductRepository } from './infrastructure/typeorm-product.repository';
import { ProductsController } from './interface/products.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ProductOrmEntity])],
  controllers: [ProductsController],
  providers: [
    { provide: PRODUCT_REPOSITORY, useClass: TypeOrmProductRepository },
    ListProductsUseCase,
    GetProductUseCase,
  ],
  exports: [PRODUCT_REPOSITORY],
})
export class CatalogModule {}
