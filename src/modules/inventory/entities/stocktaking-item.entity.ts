import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { Stocktaking } from './stocktaking.entity';

@Entity({ name: 'stocktaking_items' })
@Index('idx_stocktaking_items_st', ['stocktakingId'])
@Index('uq_stocktaking_items', ['stocktakingId', 'variantId'], { unique: true })
export class StocktakingItem extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'stocktaking_id', type: 'uuid' })
  stocktakingId!: string;

  @Column({ name: 'variant_id', type: 'uuid' })
  variantId!: string;

  // Tizim hisobiga ko'ra qoldiq (snapshot, sanab kiritish paytida).
  @Column({ name: 'expected_quantity', type: 'numeric', precision: 18, scale: 3, default: 0 })
  expectedQuantity!: string;

  // Aslida sanab topilgan miqdor.
  @Column({ name: 'counted_quantity', type: 'numeric', precision: 18, scale: 3, nullable: true })
  countedQuantity!: string | null;

  @Column({ name: 'unit_cost', type: 'numeric', precision: 18, scale: 4, default: 0 })
  unitCost!: string;

  @Column({ name: 'counted', type: 'boolean', default: false })
  counted!: boolean;

  @ManyToOne(() => Stocktaking, (s) => s.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'stocktaking_id' })
  stocktaking?: Stocktaking;
}
