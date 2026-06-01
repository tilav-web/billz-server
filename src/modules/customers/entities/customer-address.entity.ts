import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { Customer } from './customer.entity';

@Entity({ name: 'customer_addresses' })
@Index('idx_customer_addresses_customer', ['customerId'])
export class CustomerAddress extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'customer_id', type: 'uuid' })
  customerId!: string;

  @Column({ name: 'label', type: 'varchar', length: 60, nullable: true })
  label!: string | null;

  @Column({ name: 'address', type: 'text' })
  address!: string;

  @Column({ name: 'city', type: 'varchar', length: 80, nullable: true })
  city!: string | null;

  @Column({ name: 'latitude', type: 'numeric', precision: 9, scale: 6, nullable: true })
  latitude!: string | null;

  @Column({ name: 'longitude', type: 'numeric', precision: 9, scale: 6, nullable: true })
  longitude!: string | null;

  @Column({ name: 'is_default', type: 'boolean', default: false })
  isDefault!: boolean;

  @ManyToOne(() => Customer, (c) => c.addresses, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customer_id' })
  customer?: Customer;
}
