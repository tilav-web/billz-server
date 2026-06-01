import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

/**
 * Kategoriyalar daraxti — `ltree` extension orqali.
 * `path` har bir tugun uchun root-dan boshlanadigan yo'l (masalan: `electronics.phones.iphone`).
 */
@Entity({ name: 'categories' })
@Index('idx_categories_tenant', ['tenantId'])
@Index('idx_categories_parent', ['parentId'])
@Index('uq_categories_tenant_path', ['tenantId', 'path'], { unique: true })
export class Category extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'slug', type: 'varchar', length: 140 })
  slug!: string;

  @Column({ name: 'parent_id', type: 'uuid', nullable: true })
  parentId!: string | null;

  @Column({ name: 'path', type: 'ltree' })
  path!: string;

  @Column({ name: 'depth', type: 'smallint', default: 0 })
  depth!: number;

  @Column({ name: 'sort_order', type: 'integer', default: 0 })
  sortOrder!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'icon_url', type: 'text', nullable: true })
  iconUrl!: string | null;
}
