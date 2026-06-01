import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { WriteOff } from './write-off.entity';

@Entity({ name: 'write_off_items' })
@Index('idx_write_off_items_wo', ['writeOffId'])
export class WriteOffItem extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'write_off_id', type: 'uuid' })
  writeOffId!: string;

  @Column({ name: 'variant_id', type: 'uuid' })
  variantId!: string;

  @Column({ name: 'quantity', type: 'numeric', precision: 18, scale: 3 })
  quantity!: string;

  @Column({ name: 'unit_cost', type: 'numeric', precision: 18, scale: 4, default: 0 })
  unitCost!: string;

  @ManyToOne(() => WriteOff, (w) => w.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'write_off_id' })
  writeOff?: WriteOff;
}
