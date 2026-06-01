import { Column, Entity, Index, OneToMany } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { StockTransferItem } from './stock-transfer-item.entity';

export type TransferStatus = 'draft' | 'in_transit' | 'completed' | 'cancelled';

@Entity({ name: 'stock_transfers' })
@Index('idx_transfers_tenant', ['tenantId'])
@Index('idx_transfers_status', ['tenantId', 'status'])
export class StockTransfer extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'number', type: 'varchar', length: 40 })
  number!: string;

  @Column({ name: 'from_warehouse_id', type: 'uuid' })
  fromWarehouseId!: string;

  @Column({ name: 'to_warehouse_id', type: 'uuid' })
  toWarehouseId!: string;

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'draft' })
  status!: TransferStatus;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById!: string | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @OneToMany(() => StockTransferItem, (i) => i.transfer)
  items?: StockTransferItem[];
}
