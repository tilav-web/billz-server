import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

@Entity({ name: 'audit_logs' })
@Index('idx_audit_logs_tenant', ['tenantId', 'createdAt'])
@Index('idx_audit_logs_actor', ['actorUserId'])
@Index('idx_audit_logs_action', ['action'])
@Index('idx_audit_logs_target', ['targetType', 'targetId'])
export class AuditLog extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId!: string | null;

  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true })
  actorUserId!: string | null;

  @Column({ name: 'actor_label', type: 'varchar', length: 200, nullable: true })
  actorLabel!: string | null;

  @Column({ name: 'action', type: 'varchar', length: 80 })
  action!: string;

  @Column({ name: 'target_type', type: 'varchar', length: 60, nullable: true })
  targetType!: string | null;

  @Column({ name: 'target_id', type: 'uuid', nullable: true })
  targetId!: string | null;

  @Column({ name: 'target_label', type: 'varchar', length: 200, nullable: true })
  targetLabel!: string | null;

  @Column({ name: 'payload', type: 'jsonb', default: () => `'{}'::jsonb` })
  payload!: Record<string, unknown>;

  @Column({ name: 'ip', type: 'inet', nullable: true })
  ip!: string | null;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent!: string | null;

  @Column({ name: 'request_id', type: 'varchar', length: 80, nullable: true })
  requestId!: string | null;
}
