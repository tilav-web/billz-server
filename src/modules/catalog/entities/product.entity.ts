import { Column, Entity, Index, OneToMany } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { ProductVariant } from './product-variant.entity';
import { ProductImage } from './product-image.entity';

export type ProductStatus = 'active' | 'draft' | 'archived';

@Entity({ name: 'products' })
@Index('idx_products_tenant', ['tenantId'])
@Index('idx_products_tenant_status', ['tenantId', 'status'])
@Index('idx_products_category', ['categoryId'])
@Index('idx_products_brand', ['brandId'])
@Index('uq_products_tenant_sku', ['tenantId', 'sku'], { unique: true, where: '"sku" IS NOT NULL' })
export class Product extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'name', type: 'varchar', length: 200 })
  name!: string;

  @Column({ name: 'slug', type: 'varchar', length: 220, nullable: true })
  slug!: string | null;

  @Column({ name: 'description', type: 'text', nullable: true })
  description!: string | null;

  @Column({ name: 'sku', type: 'varchar', length: 60, nullable: true })
  sku!: string | null;

  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId!: string | null;

  @Column({ name: 'brand_id', type: 'uuid', nullable: true })
  brandId!: string | null;

  @Column({ name: 'unit_id', type: 'uuid', nullable: true })
  unitId!: string | null;

  @Column({ name: 'has_variants', type: 'boolean', default: false })
  hasVariants!: boolean;

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'active' })
  status!: ProductStatus;

  @Column({ name: 'is_service', type: 'boolean', default: false })
  isService!: boolean;

  @Column({ name: 'is_weighed', type: 'boolean', default: false })
  isWeighed!: boolean;

  // Tan narx hisobi: tenant default ishlatadi yoki mahsulot uchun maxsus.
  @Column({ name: 'cost_method', type: 'varchar', length: 20, nullable: true })
  costMethod!: 'moving_average' | 'fifo' | null;

  @Column({ name: 'attributes', type: 'jsonb', default: () => `'{}'::jsonb` })
  attributes!: Record<string, unknown>;

  @Column({ name: 'tags', type: 'text', array: true, default: () => "'{}'::text[]" })
  tags!: string[];

  @OneToMany(() => ProductVariant, (v) => v.product)
  variants?: ProductVariant[];

  @OneToMany(() => ProductImage, (i) => i.product)
  images?: ProductImage[];
}
