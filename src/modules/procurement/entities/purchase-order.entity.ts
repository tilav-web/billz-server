import { Column, Entity, Index, OneToMany } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { PurchaseOrderItem } from './purchase-order-item.entity';

export type PurchaseStatus = 'draft' | 'confirmed' | 'cancelled';
export type PaymentMode = 'cash' | 'credit' | 'partial';

@Entity({ name: 'purchase_orders' })
@Index('idx_purchases_tenant', ['tenantId'])
@Index('idx_purchases_supplier', ['supplierId'])
@Index('idx_purchases_status', ['tenantId', 'status'])
export class PurchaseOrder extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'number', type: 'varchar', length: 40 })
  number!: string;

  @Column({ name: 'supplier_id', type: 'uuid' })
  supplierId!: string;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId!: string;

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'draft' })
  status!: PurchaseStatus;

  @Column({ name: 'payment_mode', type: 'varchar', length: 10, default: 'credit' })
  paymentMode!: PaymentMode;

  @Column({ name: 'total_amount', type: 'numeric', precision: 18, scale: 2, default: 0 })
  totalAmount!: string;

  @Column({ name: 'paid_amount', type: 'numeric', precision: 18, scale: 2, default: 0 })
  paidAmount!: string;

  @Column({ name: 'currency', type: 'char', length: 3, default: 'UZS' })
  currency!: string;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById!: string | null;

  @Column({ name: 'confirmed_at', type: 'timestamptz', nullable: true })
  confirmedAt!: Date | null;

  @OneToMany(() => PurchaseOrderItem, (i) => i.purchaseOrder)
  items?: PurchaseOrderItem[];
}
