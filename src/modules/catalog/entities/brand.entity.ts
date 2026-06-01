import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

@Entity({ name: 'brands' })
@Index('idx_brands_tenant', ['tenantId'])
@Index('uq_brands_tenant_slug', ['tenantId', 'slug'], { unique: true })
export class Brand extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'slug', type: 'varchar', length: 140 })
  slug!: string;

  @Column({ name: 'logo_url', type: 'text', nullable: true })
  logoUrl!: string | null;

  @Column({ name: 'country', type: 'char', length: 2, nullable: true })
  country!: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;
}
