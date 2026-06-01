import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

/**
 * Kassa apparati (till) — filialga bog'liq. Smena shu kassada ochiladi.
 */
@Entity({ name: 'cashboxes' })
@Index('idx_cashboxes_tenant', ['tenantId'])
@Index('idx_cashboxes_branch', ['branchId'])
@Index('uq_cashboxes_tenant_code', ['tenantId', 'code'], { unique: true })
export class Cashbox extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @Column({ name: 'code', type: 'varchar', length: 40 })
  code!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'is_default', type: 'boolean', default: false })
  isDefault!: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  // Joriy ochiq smena (bo'lsa). Bir kassada bir vaqtda bitta ochiq smena.
  @Column({ name: 'current_shift_id', type: 'uuid', nullable: true })
  currentShiftId!: string | null;
}
