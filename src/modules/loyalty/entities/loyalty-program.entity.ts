import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type LoyaltyProgramType = 'cashback' | 'discount_tier' | 'punch_card';

/**
 * Sodiqlik dasturi qoidalari.
 * - cashback: har sotuvdan `cashback_percent`% bonus beriladi.
 * - discount_tier: jami sotuv oshgani sayin chegirma (tiers jsonb).
 * - punch_card: har `punch_target`-chi xarid bepul/bonus.
 */
@Entity({ name: 'loyalty_programs' })
@Index('idx_loyalty_programs_tenant', ['tenantId'])
export class LoyaltyProgram extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'type', type: 'varchar', length: 20, default: 'cashback' })
  type!: LoyaltyProgramType;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  // cashback uchun
  @Column({ name: 'cashback_percent', type: 'numeric', precision: 5, scale: 2, default: 0 })
  cashbackPercent!: string;

  // bonusning so'mga nisbati (1 bonus = 1 so'm). Hozircha 1.
  @Column({ name: 'bonus_to_currency_rate', type: 'numeric', precision: 10, scale: 4, default: 1 })
  bonusToCurrencyRate!: string;

  // Chek summasidan bonus bilan to'lash mumkin bo'lgan maksimal foiz (masalan, 50%).
  @Column({ name: 'max_redeem_percent', type: 'numeric', precision: 5, scale: 2, default: 100 })
  maxRedeemPercent!: string;

  // Bonus amal qilish muddati (kun). null = cheksiz.
  @Column({ name: 'bonus_expiry_days', type: 'integer', nullable: true })
  bonusExpiryDays!: number | null;

  // discount_tier / punch_card uchun moslashuvchan konfiguratsiya.
  @Column({ name: 'config', type: 'jsonb', default: () => `'{}'::jsonb` })
  config!: Record<string, unknown>;
}
