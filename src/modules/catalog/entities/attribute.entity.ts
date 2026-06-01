import { Column, Entity, Index, OneToMany } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { AttributeValue } from './attribute-value.entity';

export type AttributeKind = 'select' | 'multiselect' | 'text' | 'number' | 'boolean';

@Entity({ name: 'attributes' })
@Index('idx_attributes_tenant', ['tenantId'])
@Index('uq_attributes_tenant_slug', ['tenantId', 'slug'], { unique: true })
export class Attribute extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'slug', type: 'varchar', length: 140 })
  slug!: string;

  @Column({ name: 'kind', type: 'varchar', length: 20, default: 'select' })
  kind!: AttributeKind;

  @Column({ name: 'is_variant_axis', type: 'boolean', default: true })
  isVariantAxis!: boolean;

  @Column({ name: 'sort_order', type: 'integer', default: 0 })
  sortOrder!: number;

  @OneToMany(() => AttributeValue, (v) => v.attribute)
  values?: AttributeValue[];
}
