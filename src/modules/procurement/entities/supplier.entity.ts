import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

@Entity({ name: 'suppliers' })
@Index('idx_suppliers_tenant', ['tenantId'])
@Index('uq_suppliers_tenant_code', ['tenantId', 'code'], { unique: true })
export class Supplier extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'code', type: 'varchar', length: 40 })
  code!: string;

  @Column({ name: 'name', type: 'varchar', length: 200 })
  name!: string;

  @Column({ name: 'phone', type: 'varchar', length: 20, nullable: true })
  phone!: string | null;

  @Column({ name: 'email', type: 'varchar', length: 160, nullable: true })
  email!: string | null;

  @Column({ name: 'inn', type: 'varchar', length: 20, nullable: true })
  inn!: string | null;

  @Column({ name: 'address', type: 'text', nullable: true })
  address!: string | null;

  @Column({ name: 'contact_person', type: 'varchar', length: 160, nullable: true })
  contactPerson!: string | null;

  /**
   * Tenant supplierga qancha qarz (musbat = biz qarzdormiz, manfiy = avans berganmiz).
   * Har bir purchase (qarzga) +, har bir payment -, return -.
   */
  @Column({ name: 'balance', type: 'numeric', precision: 18, scale: 2, default: 0 })
  balance!: string;

  @Column({ name: 'currency', type: 'char', length: 3, default: 'UZS' })
  currency!: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;
}
