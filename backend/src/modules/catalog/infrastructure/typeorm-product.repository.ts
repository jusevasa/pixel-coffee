import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ProductRepository } from '@/modules/catalog/application/ports/out/product-repository.port';
import { LOW_STOCK_THRESHOLD } from '@/modules/catalog/domain/catalog.constants';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { ProductFilters } from '@/modules/catalog/domain/product-filters';
import { containsPattern } from '@/modules/catalog/infrastructure/contains-pattern';
import { ProductOrmEntity } from '@/modules/catalog/infrastructure/product.orm-entity';
import { toProductRecord } from '@/modules/catalog/infrastructure/product-record.mapper';

@Injectable()
export class TypeOrmProductRepository implements ProductRepository {
  constructor(
    @InjectRepository(ProductOrmEntity) private readonly rows: Repository<ProductOrmEntity>,
  ) {}

  async findMatching(filters: ProductFilters): Promise<ProductRecord[]> {
    const query = this.rows.createQueryBuilder('product');
    if (filters.text !== undefined) {
      query.andWhere('unaccent(product.name) ILIKE unaccent(:pattern)', {
        pattern: containsPattern(filters.text),
      });
    }
    if (filters.availability === 'available') {
      query.andWhere('product.stock > 0');
    }
    if (filters.availability === 'low') {
      query.andWhere('product.stock BETWEEN 1 AND :low', { low: LOW_STOCK_THRESHOLD });
    }
    if (filters.maxPriceInCents !== undefined) {
      query.andWhere('product.price_in_cents <= :max', { max: filters.maxPriceInCents });
    }
    const found = await query
      .orderBy('product.price_in_cents', 'DESC')
      .addOrderBy('product.name', 'ASC')
      .getMany();
    return found.map(toProductRecord);
  }

  async findBySlug(slug: string): Promise<ProductRecord | null> {
    const found = await this.rows.findOne({ where: { slug } });
    return found ? toProductRecord(found) : null;
  }

  async findById(id: string): Promise<ProductRecord | null> {
    const found = await this.rows.findOne({ where: { id } });
    return found ? toProductRecord(found) : null;
  }

  async findByIds(ids: readonly string[]): Promise<ProductRecord[]> {
    const found = await this.rows.find({ where: { id: In([...ids]) }, order: { id: 'ASC' } });
    return found.map(toProductRecord);
  }
}
