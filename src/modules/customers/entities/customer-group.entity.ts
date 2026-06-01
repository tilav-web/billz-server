import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

/**
 * Mijozlar segmenti/guruhi. Chegirma (customer_group discount) shu guruhga beriladi.
 * `is_auto` — avtomatik segment (jami sotuv, oxirgi xarid bo'yicha hisoblanadi).
 */
@Entity({ name: 'customer_groups' })
@Index('idx_customer_groups_tenant', ['tenantId'])
@Index('uq_customer_groups_tenant_name', ['tenantId', 'name'], { unique: true })
export class CustomerGroup extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'description', type: 'varchar', length: 200, nullable: true })
  description!: string | null;

  @Column({ name: 'discount_percent', type: 'numeric', precision: 5, scale: 2, default: 0 })
  discountPercent!: string;

  @Column({ name: 'is_auto', type: 'boolean', default: false })
  isAuto!: boolean;

  @Column({ name: 'color', type: 'varchar', length: 9, nullable: true })
  color!: string | null;
}
