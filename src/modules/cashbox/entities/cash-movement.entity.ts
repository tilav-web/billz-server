import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type CashDirection = 'in' | 'out';
export type CashMovementType =
  | 'sale'
  | 'refund'
  | 'expense'
  | 'income'
  | 'collection' // inkassatsiya
  | 'opening'
  | 'manual';

/**
 * Kassadagi pul harakati. Faqat naqd (cash) to'lovlar bu yerga tushadi.
 * Karta/online to'lovlar kassada fizik pul emas — ular sale_payments-da qoladi.
 */
@Entity({ name: 'cash_movements' })
@Index('idx_cash_movements_tenant', ['tenantId', 'createdAt'])
@Index('idx_cash_movements_shift', ['shiftId'])
@Index('idx_cash_movements_cashbox', ['cashboxId'])
@Index('idx_cash_movements_ref', ['refType', 'refId'])
export class CashMovement extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @Column({ name: 'cashbox_id', type: 'uuid' })
  cashboxId!: string;

  @Column({ name: 'shift_id', type: 'uuid', nullable: true })
  shiftId!: string | null;

  @Column({ name: 'direction', type: 'varchar', length: 4 })
  direction!: CashDirection;

  @Column({ name: 'type', type: 'varchar', length: 20 })
  type!: CashMovementType;

  @Column({ name: 'amount', type: 'numeric', precision: 18, scale: 2 })
  amount!: string;

  @Column({ name: 'currency', type: 'char', length: 3, default: 'UZS' })
  currency!: string;

  @Column({ name: 'ref_type', type: 'varchar', length: 40, nullable: true })
  refType!: string | null;

  @Column({ name: 'ref_id', type: 'uuid', nullable: true })
  refId!: string | null;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;

  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true })
  actorUserId!: string | null;
}
