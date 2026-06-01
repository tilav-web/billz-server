import { Column, Entity, Index, OneToMany } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { SupplierReturnItem } from './supplier-return-item.entity';

export type SupplierReturnStatus = 'draft' | 'confirmed' | 'cancelled';

@Entity({ name: 'supplier_returns' })
@Index('idx_supplier_returns_tenant', ['tenantId'])
@Index('idx_supplier_returns_supplier', ['supplierId'])
export class SupplierReturn extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'number', type: 'varchar', length: 40 })
  number!: string;

  @Column({ name: 'supplier_id', type: 'uuid' })
  supplierId!: string;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId!: string;

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'draft' })
  status!: SupplierReturnStatus;

  @Column({ name: 'total_amount', type: 'numeric', precision: 18, scale: 2, default: 0 })
  totalAmount!: string;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById!: string | null;

  @Column({ name: 'confirmed_at', type: 'timestamptz', nullable: true })
  confirmedAt!: Date | null;

  @OneToMany(() => SupplierReturnItem, (i) => i.supplierReturn)
  items?: SupplierReturnItem[];
}
