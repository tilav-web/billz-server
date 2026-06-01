import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { SupplierReturn } from './supplier-return.entity';

@Entity({ name: 'supplier_return_items' })
@Index('idx_supplier_return_items_sr', ['supplierReturnId'])
export class SupplierReturnItem extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'supplier_return_id', type: 'uuid' })
  supplierReturnId!: string;

  @Column({ name: 'variant_id', type: 'uuid' })
  variantId!: string;

  @Column({ name: 'quantity', type: 'numeric', precision: 18, scale: 3 })
  quantity!: string;

  @Column({ name: 'unit_cost', type: 'numeric', precision: 18, scale: 4 })
  unitCost!: string;

  @Column({ name: 'line_total', type: 'numeric', precision: 18, scale: 2 })
  lineTotal!: string;

  @ManyToOne(() => SupplierReturn, (s) => s.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'supplier_return_id' })
  supplierReturn?: SupplierReturn;
}
