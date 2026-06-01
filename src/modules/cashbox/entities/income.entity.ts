import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

/**
 * Sotuvdan tashqari qo'shimcha daromad (masalan, ijaraga berish, xizmat).
 */
@Entity({ name: 'incomes' })
@Index('idx_incomes_tenant', ['tenantId', 'createdAt'])
@Index('idx_incomes_branch', ['branchId'])
@Index('idx_incomes_shift', ['shiftId'])
export class Income extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @Column({ name: 'cashbox_id', type: 'uuid', nullable: true })
  cashboxId!: string | null;

  @Column({ name: 'shift_id', type: 'uuid', nullable: true })
  shiftId!: string | null;

  @Column({ name: 'source', type: 'varchar', length: 80, default: 'other' })
  source!: string;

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
