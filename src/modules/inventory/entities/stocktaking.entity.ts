import { Column, Entity, Index, OneToMany } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { StocktakingItem } from './stocktaking-item.entity';

export type StocktakingStatus = 'in_progress' | 'finalized' | 'cancelled';

@Entity({ name: 'stocktakings' })
@Index('idx_stocktakings_tenant', ['tenantId'])
@Index('idx_stocktakings_warehouse', ['warehouseId'])
@Index('idx_stocktakings_status', ['tenantId', 'status'])
export class Stocktaking extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'number', type: 'varchar', length: 40 })
  number!: string;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId!: string;

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'in_progress' })
  status!: StocktakingStatus;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById!: string | null;

  @Column({ name: 'finalized_at', type: 'timestamptz', nullable: true })
  finalizedAt!: Date | null;

  @OneToMany(() => StocktakingItem, (i) => i.stocktaking)
  items?: StocktakingItem[];
}
