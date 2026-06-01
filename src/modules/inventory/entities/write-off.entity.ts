import { Column, Entity, Index, OneToMany } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { WriteOffItem } from './write-off-item.entity';

export type WriteOffReason = 'damage' | 'expiry' | 'loss' | 'theft' | 'internal_use' | 'other';

@Entity({ name: 'write_offs' })
@Index('idx_write_offs_tenant', ['tenantId'])
@Index('idx_write_offs_warehouse', ['warehouseId'])
export class WriteOff extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'number', type: 'varchar', length: 40 })
  number!: string;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId!: string;

  @Column({ name: 'reason', type: 'varchar', length: 30, default: 'other' })
  reason!: WriteOffReason;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;

  @Column({ name: 'total_cost', type: 'numeric', precision: 18, scale: 2, default: 0 })
  totalCost!: string;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById!: string | null;

  @OneToMany(() => WriteOffItem, (i) => i.writeOff)
  items?: WriteOffItem[];
}
