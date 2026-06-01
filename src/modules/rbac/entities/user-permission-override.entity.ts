import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { TenantUser } from '../../users/entities/tenant-user.entity';

export type OverrideMode = 'grant' | 'deny';

@Entity({ name: 'user_permission_overrides' })
@Index('uq_user_perm_override', ['tenantUserId', 'permission'], { unique: true })
@Index('idx_user_perm_override_expires', ['expiresAt'])
export class UserPermissionOverride extends BaseEntity {
  @Column({ name: 'tenant_user_id', type: 'uuid' })
  tenantUserId!: string;

  @Column({ name: 'permission', type: 'varchar', length: 80 })
  permission!: string;

  @Column({ name: 'mode', type: 'varchar', length: 10 })
  mode!: OverrideMode;

  @Column({ name: 'reason', type: 'varchar', length: 200, nullable: true })
  reason!: string | null;

  @Column({ name: 'granted_by_id', type: 'uuid', nullable: true })
  grantedById!: string | null;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;

  @ManyToOne(() => TenantUser, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_user_id' })
  tenantUser?: TenantUser;
}
