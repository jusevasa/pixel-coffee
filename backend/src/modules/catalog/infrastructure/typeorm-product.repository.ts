import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductRepository } from '../application/product-repository.port';
import { ProductRecord } from '../domain/product';
import { ProductOrmEntity } from './product.orm-entity';

function toRecord(row: ProductOrmEntity): ProductRecord {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    imagePath: row.imagePath,
    priceInCents: row.priceInCents,
    editionSize: row.editionSize,
    stock: row.stock,
    nextCopyNumber: row.nextCopyNumber,
  };
}

@Injectable()
export class TypeOrmProductRepository implements ProductRepository {
  constructor(
    @InjectRepository(ProductOrmEntity) private readonly rows: Repository<ProductOrmEntity>,
  ) {}

  async findAll(): Promise<ProductRecord[]> {
    const found = await this.rows.find({ order: { priceInCents: 'DESC', name: 'ASC' } });
    return found.map(toRecord);
  }

  async findBySlug(slug: string): Promise<ProductRecord | null> {
    const found = await this.rows.findOne({ where: { slug } });
    return found ? toRecord(found) : null;
  }

  async findById(id: string): Promise<ProductRecord | null> {
    const found = await this.rows.findOne({ where: { id } });
    return found ? toRecord(found) : null;
  }
}
