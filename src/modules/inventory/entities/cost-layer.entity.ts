import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

/**
 * FIFO tan narx qatlamlari. Har bir kirim yangi qatlam yaratadi.
 * Chiqim eng eski (created_at ASC) qatlamlardan `remaining_quantity` ni kamaytirib oladi.
 * Faqat cost_method='fifo' bo'lgan variantlar uchun ishlatiladi.
 */
@Entity({ name: 'cost_layers' })
@Index('idx_cost_layers_tenant', ['tenantId'])
@Index('idx_cost_layers_wh_variant_open', ['warehouseId', 'variantId', 'createdAt'])
export class CostLayer extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId!: string;

  @Column({ name: 'variant_id', type: 'uuid' })
  variantId!: string;

  @Column({ name: 'quantity', type: 'numeric', precision: 18, scale: 3 })
  quantity!: string;

  @Column({ name: 'remaining_quantity', type: 'numeric', precision: 18, scale: 3 })
  remainingQuantity!: string;

  @Column({ name: 'unit_cost', type: 'numeric', precision: 18, scale: 4 })
  unitCost!: string;

  @Column({ name: 'source_movement_id', type: 'uuid', nullable: true })
  sourceMovementId!: string | null;

  @Column({ name: 'is_exhausted', type: 'boolean', default: false })
  isExhausted!: boolean;
}
