import { Column, Entity, Index, JoinColumn, OneToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { Tenant } from './tenant.entity';

export type SubscriptionStatus = 'trial' | 'active' | 'past_due' | 'cancelled' | 'expired';
export type BillingPeriod = 'monthly' | 'yearly';

@Entity({ name: 'tenant_subscriptions' })
@Index('idx_tenant_subs_tenant', ['tenantId'])
@Index('idx_tenant_subs_status', ['status'])
@Index('idx_tenant_subs_period_end', ['currentPeriodEnd'])
export class TenantSubscription extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'plan_code', type: 'varchar', length: 40, default: 'trial' })
  planCode!: string;

  @Column({
    name: 'billing_period',
    type: 'varchar',
    length: 10,
    default: 'monthly',
  })
  billingPeriod!: BillingPeriod;

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'trial' })
  status!: SubscriptionStatus;

  @Column({ name: 'current_period_start', type: 'timestamptz' })
  currentPeriodStart!: Date;

  @Column({ name: 'current_period_end', type: 'timestamptz' })
  currentPeriodEnd!: Date;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt!: Date | null;

  @Column({ name: 'cancel_reason', type: 'varchar', length: 200, nullable: true })
  cancelReason!: string | null;

  @OneToOne(() => Tenant, (tenant) => tenant.subscription, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant?: Tenant;
}
