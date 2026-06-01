import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

@Entity({ name: 'devices' })
@Index('uq_devices_fingerprint', ['deviceFingerprint'], { unique: true })
@Index('idx_devices_tenant', ['tenantId'])
@Index('idx_devices_branch', ['branchId'])
export class Device extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'device_fingerprint', type: 'varchar', length: 200 })
  deviceFingerprint!: string;

  @Column({ name: 'device_token_hash', type: 'text' })
  deviceTokenHash!: string;

  @Column({ name: 'paired_by_id', type: 'uuid' })
  pairedById!: string;

  @Column({ name: 'paired_at', type: 'timestamptz' })
  pairedAt!: Date;

  @Column({ name: 'last_seen_at', type: 'timestamptz', nullable: true })
  lastSeenAt!: Date | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  @Column({ name: 'revoked_by_id', type: 'uuid', nullable: true })
  revokedById!: string | null;
}
