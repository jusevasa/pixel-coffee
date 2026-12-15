import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ProductRepository } from '@/modules/catalog/application/ports/out/product-repository.port';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { ProductOrmEntity } from '@/modules/catalog/infrastructure/product.orm-entity';
import { toProductRecord } from '@/modules/catalog/infrastructure/product-record.mapper';

@Injectable()
export class TypeOrmProductRepository implements ProductRepository {
  constructor(
    @InjectRepository(ProductOrmEntity) private readonly rows: Repository<ProductOrmEntity>,
  ) {}

  async findAll(): Promise<ProductRecord[]> {
    const found = await this.rows.find({ order: { priceInCents: 'DESC', name: 'ASC' } });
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
