import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { Role } from '../../rbac/entities/role.entity';
import { Tenant } from '../../tenants/entities/tenant.entity';
import { User } from './user.entity';
import { UserBranch } from './user-branch.entity';

@Entity({ name: 'tenant_users' })
@Index('uq_tenant_users', ['tenantId', 'userId'], { unique: true })
@Index('idx_tenant_users_tenant', ['tenantId'])
@Index('idx_tenant_users_user', ['userId'])
@Index('idx_tenant_users_role', ['roleId'])
export class TenantUser extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'role_id', type: 'uuid' })
  roleId!: string;

  @Column({ name: 'pin_hash', type: 'text', nullable: true })
  pinHash!: string | null;

  @Column({ name: 'pin_set_at', type: 'timestamptz', nullable: true })
  pinSetAt!: Date | null;

  @Column({ name: 'pin_failed_count', type: 'smallint', default: 0 })
  pinFailedCount!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'is_read_only', type: 'boolean', default: false })
  isReadOnly!: boolean;

  @Column({ name: 'invited_by_id', type: 'uuid', nullable: true })
  invitedById!: string | null;

  @Column({ name: 'invited_at', type: 'timestamptz', nullable: true })
  invitedAt!: Date | null;

  @Column({ name: 'joined_at', type: 'timestamptz', nullable: true })
  joinedAt!: Date | null;

  @Column({ name: 'last_active_at', type: 'timestamptz', nullable: true })
  lastActiveAt!: Date | null;

  @ManyToOne(() => Tenant, (tenant) => tenant.memberships, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant?: Tenant;

  @ManyToOne(() => User, (user) => user.memberships, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @ManyToOne(() => Role)
  @JoinColumn({ name: 'role_id' })
  role?: Role;

  @OneToMany(() => UserBranch, (ub) => ub.tenantUser)
  userBranches?: UserBranch[];
}
