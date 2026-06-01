import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

/**
 * Permission seed jadval. Yangi permission qo'shilganda seed orqali insert qilinadi.
 * Identifikator — `{resource}.{action}` formati, masalan: `product.create`, `sale.refund`.
 *
 * `is_platform_only=true` — permission faqat platform_staff uchun (tenant rollarga biriktirilmaydi).
 */
@Entity({ name: 'permissions' })
@Index('uq_permissions_key', ['key'], { unique: true })
@Index('idx_permissions_group', ['groupKey'])
export class Permission extends BaseEntity {
  @Column({ name: 'key', type: 'varchar', length: 80 })
  key!: string;

  @Column({ name: 'label', type: 'varchar', length: 120 })
  label!: string;

  @Column({ name: 'description', type: 'text', nullable: true })
  description!: string | null;

  @Column({ name: 'group_key', type: 'varchar', length: 40 })
  groupKey!: string;

  @Column({ name: 'group_label', type: 'varchar', length: 80 })
  groupLabel!: string;

  @Column({ name: 'resource', type: 'varchar', length: 40 })
  resource!: string;

  @Column({ name: 'resource_label', type: 'varchar', length: 80 })
  resourceLabel!: string;

  @Column({ name: 'action', type: 'varchar', length: 30 })
  action!: string;

  @Column({ name: 'is_platform_only', type: 'boolean', default: false })
  isPlatformOnly!: boolean;

  @Column({ name: 'is_write_action', type: 'boolean', default: false })
  isWriteAction!: boolean;
}
