import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { SaleReturn } from './sale-return.entity';

@Entity({ name: 'sale_return_items' })
@Index('idx_sale_return_items_return', ['saleReturnId'])
export class SaleReturnItem extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'sale_return_id', type: 'uuid' })
  saleReturnId!: string;

  @Column({ name: 'sale_item_id', type: 'uuid' })
  saleItemId!: string;

  @Column({ name: 'variant_id', type: 'uuid' })
  variantId!: string;

  @Column({ name: 'quantity', type: 'numeric', precision: 18, scale: 3 })
  quantity!: string;

  @Column({ name: 'unit_price', type: 'numeric', precision: 18, scale: 2 })
  unitPrice!: string;

  @Column({ name: 'unit_cost', type: 'numeric', precision: 18, scale: 4, default: 0 })
  unitCost!: string;

  @Column({ name: 'line_total', type: 'numeric', precision: 18, scale: 2 })
  lineTotal!: string;

  @ManyToOne(() => SaleReturn, (s) => s.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sale_return_id' })
  saleReturn?: SaleReturn;
}
