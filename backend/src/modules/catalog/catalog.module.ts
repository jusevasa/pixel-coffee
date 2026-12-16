import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GetProductPort } from '@/modules/catalog/application/ports/in/get-product.port';
import { ListProductsPort } from '@/modules/catalog/application/ports/in/list-products.port';
import { ProductReader } from '@/modules/catalog/application/ports/out/readers/product.reader.port';
import { GetProductUseCase } from '@/modules/catalog/application/use-cases/get-product.use-case';
import { ListProductsUseCase } from '@/modules/catalog/application/use-cases/list-products.use-case';
import { ProductEntity } from '@/modules/catalog/infrastructure/entities/product.entity';
import { TypeOrmProductReader } from '@/modules/catalog/infrastructure/readers/typeorm/typeorm-product.reader';
import { ProductsController } from '@/modules/catalog/presentation/controllers/products.controller';
import { ProductMapper } from '@/modules/catalog/presentation/mappers/product.mapper';

@Module({
  imports: [TypeOrmModule.forFeature([ProductEntity])],
  controllers: [ProductsController],
  providers: [
    { provide: ProductReader, useClass: TypeOrmProductReader },
    { provide: ListProductsPort, useClass: ListProductsUseCase },
    { provide: GetProductPort, useClass: GetProductUseCase },
    ProductMapper,
  ],
  exports: [ProductReader],
})
export class CatalogModule {}
