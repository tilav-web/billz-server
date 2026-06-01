import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type ShiftStatus = 'open' | 'closed';

/**
 * Kassir smenasi + kassa drawer sessiyasi (birlashtirilgan).
 * Ochilishda opening_cash, yopilishda counted_cash → expected bilan farqi.
 * `totals_by_method` — har to'lov usuli bo'yicha jami (Z-report uchun).
 */
@Entity({ name: 'shifts' })
@Index('idx_shifts_tenant', ['tenantId'])
@Index('idx_shifts_branch', ['branchId'])
@Index('idx_shifts_cashbox', ['cashboxId'])
@Index('idx_shifts_cashier', ['cashierUserId'])
@Index('idx_shifts_status', ['tenantId', 'status'])
export class Shift extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @Column({ name: 'cashbox_id', type: 'uuid' })
  cashboxId!: string;

  @Column({ name: 'number', type: 'varchar', length: 40 })
  number!: string;

  @Column({ name: 'cashier_user_id', type: 'uuid' })
  cashierUserId!: string;

  @Column({ name: 'status', type: 'varchar', length: 10, default: 'open' })
  status!: ShiftStatus;

  @Column({ name: 'opened_at', type: 'timestamptz' })
  openedAt!: Date;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt!: Date | null;

  @Column({ name: 'opening_cash', type: 'numeric', precision: 18, scale: 2, default: 0 })
  openingCash!: string;

  // Hisoblangan kutilgan naqd (ochilish + naqd sotuv + naqd kirim − naqd chiqim).
  @Column({ name: 'expected_cash', type: 'numeric', precision: 18, scale: 2, nullable: true })
  expectedCash!: string | null;

  // Yopilishda sanab kiritilgan haqiqiy naqd.
  @Column({ name: 'counted_cash', type: 'numeric', precision: 18, scale: 2, nullable: true })
  countedCash!: string | null;

  @Column({ name: 'cash_difference', type: 'numeric', precision: 18, scale: 2, nullable: true })
  cashDifference!: string | null;

  @Column({ name: 'sales_count', type: 'integer', default: 0 })
  salesCount!: number;

  @Column({ name: 'sales_total', type: 'numeric', precision: 18, scale: 2, default: 0 })
  salesTotal!: string;

  @Column({ name: 'returns_total', type: 'numeric', precision: 18, scale: 2, default: 0 })
  returnsTotal!: string;

  // { cash: "100000", card: "50000", ... }
  @Column({ name: 'totals_by_method', type: 'jsonb', default: () => `'{}'::jsonb` })
  totalsByMethod!: Record<string, string>;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;
}
