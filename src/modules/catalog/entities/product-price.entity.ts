import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

@Entity({ name: 'product_prices' })
@Index('idx_product_prices_tenant', ['tenantId'])
@Index('uq_product_prices_variant_list', ['variantId', 'priceListId'], { unique: true })
@Index('idx_product_prices_variant', ['variantId'])
@Index('idx_product_prices_list', ['priceListId'])
export class ProductPrice extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'variant_id', type: 'uuid' })
  variantId!: string;

  @Column({ name: 'price_list_id', type: 'uuid' })
  priceListId!: string;

  @Column({ name: 'price', type: 'numeric', precision: 18, scale: 2 })
  price!: string;

  @Column({ name: 'currency', type: 'char', length: 3, default: 'UZS' })
  currency!: string;

  @Column({ name: 'valid_from', type: 'timestamptz', nullable: true })
  validFrom!: Date | null;

  @Column({ name: 'valid_until', type: 'timestamptz', nullable: true })
  validUntil!: Date | null;
}
