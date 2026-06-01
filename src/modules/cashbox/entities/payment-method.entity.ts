import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type PaymentMethodType = 'cash' | 'card' | 'online' | 'bonus' | 'other';

@Entity({ name: 'payment_methods' })
@Index('idx_payment_methods_tenant', ['tenantId'])
@Index('uq_payment_methods_tenant_code', ['tenantId', 'code'], { unique: true })
export class PaymentMethod extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'code', type: 'varchar', length: 40 })
  code!: string;

  @Column({ name: 'name', type: 'varchar', length: 80 })
  name!: string;

  @Column({ name: 'type', type: 'varchar', length: 20, default: 'cash' })
  type!: PaymentMethodType;

  // Naqd turi smena Z-report-da kassa pulini hisoblashda ishtirok etadi.
  @Column({ name: 'is_cash', type: 'boolean', default: false })
  isCash!: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'sort_order', type: 'integer', default: 0 })
  sortOrder!: number;
}
