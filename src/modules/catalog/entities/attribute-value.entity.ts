import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { Attribute } from './attribute.entity';

@Entity({ name: 'attribute_values' })
@Index('idx_attribute_values_tenant', ['tenantId'])
@Index('idx_attribute_values_attribute', ['attributeId'])
@Index('uq_attribute_values_attribute_slug', ['attributeId', 'slug'], { unique: true })
export class AttributeValue extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'attribute_id', type: 'uuid' })
  attributeId!: string;

  @Column({ name: 'value', type: 'varchar', length: 120 })
  value!: string;

  @Column({ name: 'slug', type: 'varchar', length: 140 })
  slug!: string;

  @Column({ name: 'hex_color', type: 'varchar', length: 9, nullable: true })
  hexColor!: string | null;

  @Column({ name: 'sort_order', type: 'integer', default: 0 })
  sortOrder!: number;

  @ManyToOne(() => Attribute, (a) => a.values, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'attribute_id' })
  attribute?: Attribute;
}
