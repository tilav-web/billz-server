import { Column, Entity, Index, OneToMany } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { SaleReturnItem } from './sale-return-item.entity';

export type ReturnReason = 'defective' | 'wrong_item' | 'customer_changed_mind' | 'other';

@Entity({ name: 'sale_returns' })
@Index('idx_sale_returns_tenant', ['tenantId', 'createdAt'])
@Index('idx_sale_returns_sale', ['originalSaleId'])
@Index('idx_sale_returns_shift', ['shiftId'])
export class SaleReturn extends BaseEntity {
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

  @Column({ name: 'original_sale_id', type: 'uuid' })
  originalSaleId!: string;

  @Column({ name: 'cashier_user_id', type: 'uuid' })
  cashierUserId!: string;

  @Column({ name: 'reason', type: 'varchar', length: 30, default: 'other' })
  reason!: ReturnReason;

  @Column({ name: 'total', type: 'numeric', precision: 18, scale: 2 })
  total!: string;

  @Column({ name: 'refund_method_code', type: 'varchar', length: 40, default: 'cash' })
  refundMethodCode!: string;

  @Column({ name: 'is_cash_refund', type: 'boolean', default: true })
  isCashRefund!: boolean;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;

  @OneToMany(() => SaleReturnItem, (i) => i.saleReturn)
  items?: SaleReturnItem[];
}
