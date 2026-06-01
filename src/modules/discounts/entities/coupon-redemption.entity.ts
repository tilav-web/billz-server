import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

/**
 * Kupon ishlatilgan har bir holat — limit nazorati va audit uchun.
 */
@Entity({ name: 'coupon_redemptions' })
@Index('idx_coupon_redemptions_coupon', ['couponId'])
@Index('idx_coupon_redemptions_customer', ['customerId'])
export class CouponRedemption extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'coupon_id', type: 'uuid' })
  couponId!: string;

  @Column({ name: 'customer_id', type: 'uuid', nullable: true })
  customerId!: string | null;

  @Column({ name: 'sale_id', type: 'uuid', nullable: true })
  saleId!: string | null;

  @Column({ name: 'discount_amount', type: 'numeric', precision: 18, scale: 2 })
  discountAmount!: string;
}
