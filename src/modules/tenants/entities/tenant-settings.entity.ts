import { Column, Entity, Index, JoinColumn, OneToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { Tenant } from './tenant.entity';

@Entity({ name: 'tenant_settings' })
@Index('idx_tenant_settings_tenant', ['tenantId'], { unique: true })
export class TenantSettings extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'allow_negative_stock', type: 'boolean', default: false })
  allowNegativeStock!: boolean;

  @Column({ name: 'cost_method', type: 'varchar', length: 20, default: 'moving_average' })
  costMethod!: 'moving_average' | 'fifo';

  @Column({ name: 'fiscal_provider', type: 'varchar', length: 40, nullable: true })
  fiscalProvider!: string | null;

  @Column({ name: 'force_owner_2fa', type: 'boolean', default: false })
  forceOwner2fa!: boolean;

  @Column({ name: 'extra', type: 'jsonb', default: () => `'{}'::jsonb` })
  extra!: Record<string, unknown>;

  @OneToOne(() => Tenant, (tenant) => tenant.settings, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant?: Tenant;
}
