import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { Branch } from '../../branches/entities/branch.entity';
import { TenantUser } from './tenant-user.entity';

@Entity({ name: 'user_branches' })
@Index('uq_user_branches', ['tenantUserId', 'branchId'], { unique: true })
@Index('idx_user_branches_tu', ['tenantUserId'])
@Index('idx_user_branches_branch', ['branchId'])
export class UserBranch extends BaseEntity {
  @Column({ name: 'tenant_user_id', type: 'uuid' })
  tenantUserId!: string;

  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @Column({ name: 'is_default', type: 'boolean', default: false })
  isDefault!: boolean;

  @ManyToOne(() => TenantUser, (tu) => tu.userBranches, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_user_id' })
  tenantUser?: TenantUser;

  @ManyToOne(() => Branch, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'branch_id' })
  branch?: Branch;
}
