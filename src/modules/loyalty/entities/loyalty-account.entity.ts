import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

/**
 * Mijozning bonus hisobi. Bitta mijoz uchun bitta hisob (tenant ichida).
 */
@Entity({ name: 'loyalty_accounts' })
@Index('idx_loyalty_accounts_tenant', ['tenantId'])
@Index('uq_loyalty_accounts_customer', ['customerId'], { unique: true })
export class LoyaltyAccount extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'customer_id', type: 'uuid' })
  customerId!: string;

  @Column({ name: 'balance', type: 'numeric', precision: 18, scale: 2, default: 0 })
  balance!: string;

  @Column({ name: 'lifetime_earned', type: 'numeric', precision: 18, scale: 2, default: 0 })
  lifetimeEarned!: string;

  @Column({ name: 'lifetime_spent', type: 'numeric', precision: 18, scale: 2, default: 0 })
  lifetimeSpent!: string;
}
