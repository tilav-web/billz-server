import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type MovementType =
  | 'purchase'
  | 'sale'
  | 'return_from_customer'
  | 'return_to_supplier'
  | 'transfer_in'
  | 'transfer_out'
  | 'stocktaking_adjustment'
  | 'write_off'
  | 'manual';

export type MovementDirection = 'in' | 'out';

/**
 * Immutable ledger — har bir qoldiq o'zgarishi. O'chirilmaydi (faqat teskari movement yoziladi).
 * `quantity` har doim musbat; yo'nalish `direction` orqali.
 * `unit_cost` — kirim uchun tan narx, chiqim uchun COGS (consumed cost).
 */
@Entity({ name: 'stock_movements' })
@Index('idx_movements_tenant', ['tenantId', 'createdAt'])
@Index('idx_movements_wh_variant', ['warehouseId', 'variantId'])
@Index('idx_movements_variant', ['variantId'])
@Index('idx_movements_ref', ['refType', 'refId'])
@Index('idx_movements_type', ['type'])
export class StockMovement extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId!: string;

  @Column({ name: 'variant_id', type: 'uuid' })
  variantId!: string;

  @Column({ name: 'type', type: 'varchar', length: 30 })
  type!: MovementType;

  @Column({ name: 'direction', type: 'varchar', length: 4 })
  direction!: MovementDirection;

  @Column({ name: 'quantity', type: 'numeric', precision: 18, scale: 3 })
  quantity!: string;

  @Column({ name: 'unit_cost', type: 'numeric', precision: 18, scale: 4, default: 0 })
  unitCost!: string;

  @Column({ name: 'total_cost', type: 'numeric', precision: 18, scale: 2, default: 0 })
  totalCost!: string;

  // Movement-dan keyingi qoldiq (audit/debug uchun).
  @Column({ name: 'balance_after', type: 'numeric', precision: 18, scale: 3, default: 0 })
  balanceAfter!: string;

  @Column({ name: 'ref_type', type: 'varchar', length: 40, nullable: true })
  refType!: string | null;

  @Column({ name: 'ref_id', type: 'uuid', nullable: true })
  refId!: string | null;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;

  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true })
  actorUserId!: string | null;
}
