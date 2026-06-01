import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type LoginFailureReason =
  | 'wrong_password'
  | 'user_blocked'
  | 'not_found'
  | 'two_factor_failed'
  | 'locked'
  | 'pin_wrong'
  | 'device_invalid'
  | 'membership_inactive';

@Entity({ name: 'login_attempts' })
@Index('idx_login_attempts_identifier', ['identifier', 'createdAt'])
@Index('idx_login_attempts_user', ['userId'])
@Index('idx_login_attempts_ip', ['ip', 'createdAt'])
export class LoginAttempt extends BaseEntity {
  @Column({ name: 'identifier', type: 'varchar', length: 160 })
  identifier!: string;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null;

  @Column({ name: 'success', type: 'boolean' })
  success!: boolean;

  @Column({ name: 'failure_reason', type: 'varchar', length: 40, nullable: true })
  failureReason!: LoginFailureReason | null;

  @Column({ name: 'ip', type: 'inet', nullable: true })
  ip!: string | null;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent!: string | null;

  @Column({ name: 'session_type', type: 'varchar', length: 20, nullable: true })
  sessionType!: string | null;
}
