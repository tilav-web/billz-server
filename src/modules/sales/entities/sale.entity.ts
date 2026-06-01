import { Column, Entity, Index, OneToMany } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { SaleItem } from './sale-item.entity';
import { SalePayment } from './sale-payment.entity';

export type SaleStatus = 'completed' | 'refunded' | 'partially_refunded';

@Entity({ name: 'sales' })
@Index('idx_sales_tenant', ['tenantId', 'createdAt'])
@Index('idx_sales_branch', ['branchId'])
@Index('idx_sales_shift', ['shiftId'])
@Index('idx_sales_cashier', ['cashierUserId'])
@Index('idx_sales_customer', ['customerId'])
@Index('uq_sales_idempotency', ['tenantId', 'idempotencyKey'], {
  unique: true,
  where: '"idempotency_key" IS NOT NULL',
})
export class Sale extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId!: string;

  @Column({ name: 'shift_id', type: 'uuid' })
  shiftId!: string;

  @Column({ name: 'number', type: 'varchar', length: 40 })
  number!: string;

  @Column({ name: 'customer_id', type: 'uuid', nullable: true })
  customerId!: string | null;

  @Column({ name: 'cashier_user_id', type: 'uuid' })
  cashierUserId!: string;

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'completed' })
  status!: SaleStatus;

  @Column({ name: 'subtotal', type: 'numeric', precision: 18, scale: 2 })
  subtotal!: string;

  @Column({ name: 'discount_total', type: 'numeric', precision: 18, scale: 2, default: 0 })
  discountTotal!: string;

  @Column({ name: 'total', type: 'numeric', precision: 18, scale: 2 })
  total!: string;

  @Column({ name: 'paid_total', type: 'numeric', precision: 18, scale: 2 })
  paidTotal!: string;

  @Column({ name: 'change_amount', type: 'numeric', precision: 18, scale: 2, default: 0 })
  changeAmount!: string;

  @Column({ name: 'cost_total', type: 'numeric', precision: 18, scale: 2, default: 0 })
  costTotal!: string;

  @Column({ name: 'profit', type: 'numeric', precision: 18, scale: 2, default: 0 })
  profit!: string;

  @Column({ name: 'item_count', type: 'integer', default: 0 })
  itemCount!: number;

  @Column({ name: 'refunded_total', type: 'numeric', precision: 18, scale: 2, default: 0 })
  refundedTotal!: string;

  @Column({ name: 'currency', type: 'char', length: 3, default: 'UZS' })
  currency!: string;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 80, nullable: true })
  idempotencyKey!: string | null;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;

  @OneToMany(() => SaleItem, (i) => i.sale)
  items?: SaleItem[];

  @OneToMany(() => SalePayment, (p) => p.sale)
  payments?: SalePayment[];
}
