import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

/**
 * Kesh qoldiq. Haqiqiy manba — stock_movements (ledger).
 * Bu jadval tezkor o'qish uchun va har bir movement bilan atomik yangilanadi.
 * Cost moving_average uchun shu yerda (per warehouse+variant) yuriladi.
 */
@Entity({ name: 'stock' })
@Index('uq_stock_wh_variant', ['warehouseId', 'variantId'], { unique: true })
@Index('idx_stock_tenant', ['tenantId'])
@Index('idx_stock_variant', ['variantId'])
@Index('idx_stock_warehouse', ['warehouseId'])
export class Stock extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId!: string;

  @Column({ name: 'variant_id', type: 'uuid' })
  variantId!: string;

  @Column({ name: 'quantity', type: 'numeric', precision: 18, scale: 3, default: 0 })
  quantity!: string;

  @Column({ name: 'reserved_quantity', type: 'numeric', precision: 18, scale: 3, default: 0 })
  reservedQuantity!: string;

  // Moving average tan narx (per warehouse+variant).
  @Column({ name: 'avg_cost', type: 'numeric', precision: 18, scale: 4, default: 0 })
  avgCost!: string;

  @Column({ name: 'low_stock_threshold', type: 'numeric', precision: 18, scale: 3, nullable: true })
  lowStockThreshold!: string | null;

  @Column({ name: 'last_movement_at', type: 'timestamptz', nullable: true })
  lastMovementAt!: Date | null;
}
