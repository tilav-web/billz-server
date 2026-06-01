import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { DiscountValueType } from './discount.entity';

@Entity({ name: 'coupons' })
@Index('idx_coupons_tenant', ['tenantId'])
@Index('uq_coupons_tenant_code', ['tenantId', 'code'], { unique: true })
export class Coupon extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'code', type: 'varchar', length: 40 })
  code!: string;

  @Column({ name: 'value_type', type: 'varchar', length: 10, default: 'percent' })
  valueType!: DiscountValueType;

  @Column({ name: 'value', type: 'numeric', precision: 18, scale: 2 })
  value!: string;

  @Column({ name: 'min_cart_total', type: 'numeric', precision: 18, scale: 2, nullable: true })
  minCartTotal!: string | null;

  @Column({ name: 'max_uses', type: 'integer', nullable: true })
  maxUses!: number | null;

  @Column({ name: 'used_count', type: 'integer', default: 0 })
  usedCount!: number;

  @Column({ name: 'per_customer_limit', type: 'integer', nullable: true })
  perCustomerLimit!: number | null;

  @Column({ name: 'starts_at', type: 'timestamptz', nullable: true })
  startsAt!: Date | null;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;
}
