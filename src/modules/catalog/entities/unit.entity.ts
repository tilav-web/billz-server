import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type UnitType = 'piece' | 'weight' | 'volume' | 'length' | 'time' | 'other';

@Entity({ name: 'units' })
@Index('idx_units_tenant', ['tenantId'])
@Index('uq_units_tenant_code', ['tenantId', 'code'], { unique: true })
export class Unit extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId!: string | null; // null = tizim default

  @Column({ name: 'code', type: 'varchar', length: 20 })
  code!: string;

  @Column({ name: 'name', type: 'varchar', length: 60 })
  name!: string;

  @Column({ name: 'short_name', type: 'varchar', length: 10 })
  shortName!: string;

  @Column({ name: 'unit_type', type: 'varchar', length: 20, default: 'piece' })
  unitType!: UnitType;

  @Column({ name: 'allow_fractional', type: 'boolean', default: false })
  allowFractional!: boolean;

  @Column({ name: 'precision', type: 'smallint', default: 0 })
  precision!: number;

  @Column({ name: 'is_system', type: 'boolean', default: false })
  isSystem!: boolean;
}
