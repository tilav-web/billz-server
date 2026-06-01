import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type DiscountType = 'product' | 'category' | 'cart' | 'volume' | 'time' | 'customer_group';
export type DiscountValueType = 'percent' | 'fixed';

/**
 * Avtomatik chegirma qoidasi. DiscountEngine sotuvga qo'llaydi.
 * Har bir tur uchun tegishli shartlar (target_*, min_*, time) ishlatiladi.
 */
@Entity({ name: 'discounts' })
@Index('idx_discounts_tenant', ['tenantId'])
@Index('idx_discounts_active', ['tenantId', 'isActive', 'type'])
export class Discount extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'type', type: 'varchar', length: 20 })
  type!: DiscountType;

  @Column({ name: 'value_type', type: 'varchar', length: 10, default: 'percent' })
  valueType!: DiscountValueType;

  @Column({ name: 'value', type: 'numeric', precision: 18, scale: 2 })
  value!: string;

  // product/category scope
  @Column({ name: 'target_product_id', type: 'uuid', nullable: true })
  targetProductId!: string | null;

  @Column({ name: 'target_variant_id', type: 'uuid', nullable: true })
  targetVariantId!: string | null;

  @Column({ name: 'target_category_id', type: 'uuid', nullable: true })
  targetCategoryId!: string | null;

  // volume: shu miqdordan boshlab
  @Column({ name: 'min_quantity', type: 'numeric', precision: 18, scale: 3, nullable: true })
  minQuantity!: string | null;

  // cart: chek summasidan boshlab
  @Column({ name: 'min_cart_total', type: 'numeric', precision: 18, scale: 2, nullable: true })
  minCartTotal!: string | null;

  // customer_group
  @Column({ name: 'customer_group_id', type: 'uuid', nullable: true })
  customerGroupId!: string | null;

  // time oralig'i
  @Column({ name: 'starts_at', type: 'timestamptz', nullable: true })
  startsAt!: Date | null;

  @Column({ name: 'ends_at', type: 'timestamptz', nullable: true })
  endsAt!: Date | null;

  // Hafta kunlari (0=yakshanba..6) va soatlar (Happy Hour) — jsonb: { days:[1,2], hours:[9,21] }
  @Column({ name: 'time_window', type: 'jsonb', nullable: true })
  timeWindow!: { days?: number[]; fromHour?: number; toHour?: number } | null;

  @Column({ name: 'priority', type: 'integer', default: 0 })
  priority!: number;

  @Column({ name: 'stackable', type: 'boolean', default: true })
  stackable!: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;
}
