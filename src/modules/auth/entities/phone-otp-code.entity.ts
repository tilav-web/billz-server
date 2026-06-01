import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type OtpPurpose = 'password_reset' | 'phone_verification' | 'login_otp';

@Entity({ name: 'phone_otp_codes' })
@Index('idx_phone_otp_phone_purpose', ['phone', 'purpose', 'createdAt'])
@Index('idx_phone_otp_expires', ['expiresAt'])
export class PhoneOtpCode extends BaseEntity {
  @Column({ name: 'phone', type: 'varchar', length: 20 })
  phone!: string;

  @Column({ name: 'code_hash', type: 'text' })
  codeHash!: string;

  @Column({ name: 'purpose', type: 'varchar', length: 30 })
  purpose!: OtpPurpose;

  @Column({ name: 'attempts', type: 'smallint', default: 0 })
  attempts!: number;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt!: Date | null;

  @Column({ name: 'ip', type: 'inet', nullable: true })
  ip!: string | null;
}
