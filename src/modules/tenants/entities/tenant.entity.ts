import { Column, Entity, Index, OneToMany, OneToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { Branch } from '../../branches/entities/branch.entity';
import { TenantUser } from '../../users/entities/tenant-user.entity';
import { TenantSubscription } from './tenant-subscription.entity';
import { TenantSettings } from './tenant-settings.entity';

export type TenantStatus = 'active' | 'trial' | 'suspended' | 'cancelled';

@Entity({ name: 'tenants' })
@Index('idx_tenants_status', ['status'])
export class Tenant extends BaseEntity {
  @Column({ name: 'name', type: 'varchar', length: 160 })
  name!: string;

  @Column({ name: 'legal_name', type: 'varchar', length: 200, nullable: true })
  legalName!: string | null;

  @Column({ name: 'inn', type: 'varchar', length: 20, nullable: true })
  inn!: string | null;

  @Column({ name: 'phone', type: 'varchar', length: 20, nullable: true })
  phone!: string | null;

  @Column({ name: 'email', type: 'varchar', length: 160, nullable: true })
  email!: string | null;

  @Column({ name: 'logo_url', type: 'text', nullable: true })
  logoUrl!: string | null;

  @Column({ name: 'country', type: 'char', length: 2, default: 'UZ' })
  country!: string;

  @Column({ name: 'currency', type: 'char', length: 3, default: 'UZS' })
  currency!: string;

  @Column({ name: 'timezone', type: 'varchar', length: 64, default: 'Asia/Tashkent' })
  timezone!: string;

  @Column({ name: 'language', type: 'char', length: 2, default: 'uz' })
  language!: string;

  @Column({
    name: 'status',
    type: 'varchar',
    length: 20,
    default: 'trial',
  })
  status!: TenantStatus;

  @Column({ name: 'trial_ends_at', type: 'timestamptz', nullable: true })
  trialEndsAt!: Date | null;

  @Column({ name: 'suspended_at', type: 'timestamptz', nullable: true })
  suspendedAt!: Date | null;

  @Column({ name: 'owner_user_id', type: 'uuid', nullable: true })
  ownerUserId!: string | null;

  @OneToOne(() => TenantSubscription, (sub) => sub.tenant)
  subscription?: TenantSubscription;

  @OneToOne(() => TenantSettings, (settings) => settings.tenant)
  settings?: TenantSettings;

  @OneToMany(() => Branch, (branch) => branch.tenant)
  branches?: Branch[];

  @OneToMany(() => TenantUser, (tu) => tu.tenant)
  memberships?: TenantUser[];
}
