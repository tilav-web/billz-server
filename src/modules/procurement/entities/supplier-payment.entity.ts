import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type SupplierPaymentDirection = 'payment' | 'advance' | 'refund';

/**
 * Ta'minotchi bilan pul harakati.
 * `payment` — biz qarzni to'ladik (balance kamayadi).
 * `advance` — oldindan to'lov (balance manfiy tomonga).
 * `refund` — ta'minotchi pul qaytardi (balance oshadi).
 */
@Entity({ name: 'supplier_payments' })
@Index('idx_supplier_payments_tenant', ['tenantId'])
@Index('idx_supplier_payments_supplier', ['supplierId'])
export class SupplierPayment extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'supplier_id', type: 'uuid' })
  supplierId!: string;

  @Column({ name: 'direction', type: 'varchar', length: 10, default: 'payment' })
  direction!: SupplierPaymentDirection;

  @Column({ name: 'amount', type: 'numeric', precision: 18, scale: 2 })
  amount!: string;

  @Column({ name: 'currency', type: 'char', length: 3, default: 'UZS' })
  currency!: string;

  @Column({ name: 'method', type: 'varchar', length: 20, default: 'cash' })
  method!: string;

  @Column({ name: 'purchase_order_id', type: 'uuid', nullable: true })
  purchaseOrderId!: string | null;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;

  @Column({ name: 'created_by_id', type: 'uuid', nullable: true })
  createdById!: string | null;
}
