import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type PromotionType = 'buy_x_get_y';

/**
 * Aksiya (BOGO): N dona olsa, M donasiga chegirma.
 * "2+1" → buyQty=2, getQty=1, getDiscountPercent=100 (bepul).
 * "Ikkinchisiga 50%" → buyQty=1, getQty=1, getDiscountPercent=50.
 */
@Entity({ name: 'promotions' })
@Index('idx_promotions_tenant', ['tenantId'])
@Index('idx_promotions_active', ['tenantId', 'isActive'])
export class Promotion extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'type', type: 'varchar', length: 20, default: 'buy_x_get_y' })
  type!: PromotionType;

  @Column({ name: 'buy_qty', type: 'integer' })
  buyQty!: number;

  @Column({ name: 'get_qty', type: 'integer' })
  getQty!: number;

  @Column({ name: 'get_discount_percent', type: 'numeric', precision: 5, scale: 2, default: 100 })
  getDiscountPercent!: string;

  // Qaysi mahsulot/kategoriyaga (null = barchasiga, lekin amalda target kerak)
  @Column({ name: 'target_variant_id', type: 'uuid', nullable: true })
  targetVariantId!: string | null;

  @Column({ name: 'target_category_id', type: 'uuid', nullable: true })
  targetCategoryId!: string | null;

  @Column({ name: 'starts_at', type: 'timestamptz', nullable: true })
  startsAt!: Date | null;

  @Column({ name: 'ends_at', type: 'timestamptz', nullable: true })
  endsAt!: Date | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;
}
