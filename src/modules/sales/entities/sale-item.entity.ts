import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { Sale } from './sale.entity';

@Entity({ name: 'sale_items' })
@Index('idx_sale_items_sale', ['saleId'])
@Index('idx_sale_items_variant', ['variantId'])
export class SaleItem extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'sale_id', type: 'uuid' })
  saleId!: string;

  @Column({ name: 'variant_id', type: 'uuid' })
  variantId!: string;

  // Snapshot — sotuv paytidagi nom/sku (mahsulot keyin o'zgarsa ham chek o'zgarmaydi).
  @Column({ name: 'product_name', type: 'varchar', length: 220 })
  productName!: string;

  @Column({ name: 'sku', type: 'varchar', length: 60 })
  sku!: string;

  @Column({ name: 'quantity', type: 'numeric', precision: 18, scale: 3 })
  quantity!: string;

  @Column({ name: 'unit_price', type: 'numeric', precision: 18, scale: 2 })
  unitPrice!: string;

  @Column({ name: 'discount', type: 'numeric', precision: 18, scale: 2, default: 0 })
  discount!: string;

  @Column({ name: 'line_total', type: 'numeric', precision: 18, scale: 2 })
  lineTotal!: string;

  // Sotilgan tovarning tan narxi (COGS) — foyda hisobi uchun.
  @Column({ name: 'unit_cost', type: 'numeric', precision: 18, scale: 4, default: 0 })
  unitCost!: string;

  @Column({ name: 'cost_total', type: 'numeric', precision: 18, scale: 2, default: 0 })
  costTotal!: string;

  @Column({ name: 'refunded_quantity', type: 'numeric', precision: 18, scale: 3, default: 0 })
  refundedQuantity!: string;

  @ManyToOne(() => Sale, (s) => s.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sale_id' })
  sale?: Sale;
}
