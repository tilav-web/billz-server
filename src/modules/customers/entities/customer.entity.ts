import { Column, Entity, Index, OneToMany } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { CustomerAddress } from './customer-address.entity';

export type CustomerGender = 'male' | 'female' | 'unknown';

@Entity({ name: 'customers' })
@Index('idx_customers_tenant', ['tenantId'])
@Index('idx_customers_group', ['groupId'])
@Index('uq_customers_tenant_phone', ['tenantId', 'phone'], {
  unique: true,
  where: '"phone" IS NOT NULL AND "deleted_at" IS NULL',
})
@Index('uq_customers_tenant_card', ['tenantId', 'cardNumber'], {
  unique: true,
  where: '"card_number" IS NOT NULL AND "deleted_at" IS NULL',
})
export class Customer extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'full_name', type: 'varchar', length: 160 })
  fullName!: string;

  @Column({ name: 'phone', type: 'varchar', length: 20, nullable: true })
  phone!: string | null;

  @Column({ name: 'email', type: 'varchar', length: 160, nullable: true })
  email!: string | null;

  @Column({ name: 'card_number', type: 'varchar', length: 40, nullable: true })
  cardNumber!: string | null;

  @Column({ name: 'gender', type: 'varchar', length: 10, default: 'unknown' })
  gender!: CustomerGender;

  @Column({ name: 'birth_date', type: 'date', nullable: true })
  birthDate!: string | null;

  @Column({ name: 'group_id', type: 'uuid', nullable: true })
  groupId!: string | null;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;

  // Statistika (sale.completed listener yangilaydi).
  @Column({ name: 'total_spent', type: 'numeric', precision: 18, scale: 2, default: 0 })
  totalSpent!: string;

  @Column({ name: 'sales_count', type: 'integer', default: 0 })
  salesCount!: number;

  @Column({ name: 'last_sale_at', type: 'timestamptz', nullable: true })
  lastSaleAt!: Date | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @OneToMany(() => CustomerAddress, (a) => a.customer)
  addresses?: CustomerAddress[];
}
