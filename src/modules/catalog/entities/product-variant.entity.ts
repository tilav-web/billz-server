import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { Product } from './product.entity';
import { Barcode } from './barcode.entity';

@Entity({ name: 'product_variants' })
@Index('idx_variants_tenant', ['tenantId'])
@Index('idx_variants_product', ['productId'])
@Index('uq_variants_tenant_sku', ['tenantId', 'sku'], { unique: true })
export class ProductVariant extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId!: string;

  @Column({ name: 'sku', type: 'varchar', length: 60 })
  sku!: string;

  @Column({ name: 'name', type: 'varchar', length: 220, nullable: true })
  name!: string | null;

  @Column({ name: 'is_default', type: 'boolean', default: false })
  isDefault!: boolean;

  @Column({ name: 'attribute_values', type: 'jsonb', default: () => `'{}'::jsonb` })
  attributeValues!: Record<string, string>;

  // O'rtacha tan narx — moving_average uchun. FIFO da bu maydon hisoblanmaydi (qatlamlar bilan ishlanadi).
  @Column({ name: 'cost_price', type: 'numeric', precision: 18, scale: 2, default: 0 })
  costPrice!: string;

  @Column({ name: 'cost_currency', type: 'char', length: 3, default: 'UZS' })
  costCurrency!: string;

  // Sotuv narxi tanlangan price_list orqali keladi, lekin tezkor kirish uchun default narx ham bor.
  @Column({ name: 'default_price', type: 'numeric', precision: 18, scale: 2, default: 0 })
  defaultPrice!: string;

  @Column({ name: 'min_price', type: 'numeric', precision: 18, scale: 2, nullable: true })
  minPrice!: string | null;

  @Column({ name: 'weight_grams', type: 'integer', nullable: true })
  weightGrams!: number | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @ManyToOne(() => Product, (p) => p.variants, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product?: Product;

  @OneToMany(() => Barcode, (b) => b.variant)
  barcodes?: Barcode[];
}
