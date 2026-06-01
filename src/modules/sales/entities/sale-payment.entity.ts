import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { Sale } from './sale.entity';

@Entity({ name: 'sale_payments' })
@Index('idx_sale_payments_sale', ['saleId'])
export class SalePayment extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'sale_id', type: 'uuid' })
  saleId!: string;

  @Column({ name: 'payment_method_code', type: 'varchar', length: 40 })
  paymentMethodCode!: string;

  @Column({ name: 'is_cash', type: 'boolean', default: false })
  isCash!: boolean;

  @Column({ name: 'amount', type: 'numeric', precision: 18, scale: 2 })
  amount!: string;

  @ManyToOne(() => Sale, (s) => s.payments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sale_id' })
  sale?: Sale;
}
