import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type ExpenseCategory =
  | 'rent'
  | 'salary'
  | 'utilities'
  | 'supplies'
  | 'marketing'
  | 'transport'
  | 'tax'
  | 'other';

@Entity({ name: 'expenses' })
@Index('idx_expenses_tenant', ['tenantId', 'createdAt'])
@Index('idx_expenses_branch', ['branchId'])
@Index('idx_expenses_shift', ['shiftId'])
export class Expense extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @Column({ name: 'cashbox_id', type: 'uuid', nullable: true })
  cashboxId!: string | null;

  @Column({ name: 'shift_id', type: 'uuid', nullable: true })
  shiftId!: string | null;

  @Column({ name: 'category', type: 'varchar', length: 30, default: 'other' })
  category!: ExpenseCategory;

  @Column({ name: 'amount', type: 'numeric', precision: 18, scale: 2 })
  amount!: string;

  @Column({ name: 'currency', type: 'char', length: 3, default: 'UZS' })
  currency!: string;

  @Column({ name: 'is_cash', type: 'boolean', default: true })
  isCash!: boolean;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById!: string | null;
}
