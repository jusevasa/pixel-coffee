import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ProductReader } from '@/modules/catalog/application/ports/out/readers/product.reader.port';
import { LOW_STOCK_THRESHOLD } from '@/modules/catalog/domain/constants/catalog.constants';
import { ProductAvailability } from '@/modules/catalog/domain/enums/product-availability.enum';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { ProductFilters } from '@/modules/catalog/domain/interfaces/product-filters.interface';
import { ProductEntity } from '@/modules/catalog/infrastructure/entities/product.entity';
import { toProductRecord } from '@/modules/catalog/infrastructure/mappers/product-record.mapper';

@Injectable()
export class TypeOrmProductReader implements ProductReader {
  constructor(@InjectRepository(ProductEntity) private readonly rows: Repository<ProductEntity>) {}

  async findMatching(filters: ProductFilters): Promise<ProductRecord[]> {
    const query = this.rows.createQueryBuilder('product');
    if (filters.text !== undefined) {
      query.andWhere('strpos(lower(unaccent(product.name)), lower(unaccent(:text))) > 0', {
        text: filters.text,
      });
    }
    if (filters.availability === ProductAvailability.Available) {
      query.andWhere('product.stock > 0');
    }
    if (filters.availability === ProductAvailability.Low) {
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
