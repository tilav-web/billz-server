import { Column, Entity, Index, JoinTable, ManyToMany } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { Permission } from './permission.entity';

/**
 * Rol jadvali. Tizim rollari (`is_system=true`) seed orqali yaratiladi, ularni o'zgartirib bo'lmaydi.
 * Custom rollar `tenant_id` ga ega bo'ladi. Tizim rollarida `tenant_id IS NULL` va `is_system=true`.
 */
@Entity({ name: 'roles' })
@Index('idx_roles_tenant', ['tenantId'])
@Index('uq_roles_tenant_name', ['tenantId', 'name'], { unique: true })
@Index('uq_roles_system_name', ['name'], { unique: true, where: '"is_system" = true' })
export class Role extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId!: string | null;

  @Column({ name: 'name', type: 'varchar', length: 60 })
  name!: string;

  @Column({ name: 'description', type: 'varchar', length: 200, nullable: true })
  description!: string | null;

  @Column({ name: 'is_system', type: 'boolean', default: false })
  isSystem!: boolean;

  @Column({ name: 'is_platform_role', type: 'boolean', default: false })
  isPlatformRole!: boolean;

  @Column({ name: 'is_owner_role', type: 'boolean', default: false })
  isOwnerRole!: boolean;

  @Column({ name: 'cloned_from_role_id', type: 'uuid', nullable: true })
  clonedFromRoleId!: string | null;

  @ManyToMany(() => Permission, { cascade: false })
  @JoinTable({
    name: 'role_permissions',
    joinColumn: { name: 'role_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'permission_id', referencedColumnName: 'id' },
  })
  permissions?: Permission[];
}
