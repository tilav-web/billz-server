import { Column, Entity, Index, OneToMany, OneToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { UserCredentials } from './user-credentials.entity';
import { TenantUser } from './tenant-user.entity';

export type UserStatus = 'active' | 'blocked' | 'deleted';
export type PlatformRole = 'superadmin' | 'sales_manager' | 'support';

@Entity({ name: 'users' })
@Index('uq_users_phone', ['phone'], { unique: true, where: '"deleted_at" IS NULL' })
@Index('uq_users_email', ['email'], {
  unique: true,
  where: '"email" IS NOT NULL AND "deleted_at" IS NULL',
})
@Index('idx_users_platform', ['isPlatformStaff'])
export class User extends BaseEntity {
  @Column({ name: 'phone', type: 'varchar', length: 20 })
  phone!: string;

  @Column({ name: 'phone_verified_at', type: 'timestamptz', nullable: true })
  phoneVerifiedAt!: Date | null;

  @Column({ name: 'email', type: 'varchar', length: 160, nullable: true })
  email!: string | null;

  @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true })
  emailVerifiedAt!: Date | null;

  @Column({ name: 'full_name', type: 'varchar', length: 160 })
  fullName!: string;

  @Column({ name: 'avatar_url', type: 'text', nullable: true })
  avatarUrl!: string | null;

  @Column({ name: 'language', type: 'char', length: 2, default: 'uz' })
  language!: string;

  @Column({ name: 'timezone', type: 'varchar', length: 64, default: 'Asia/Tashkent' })
  timezone!: string;

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'active' })
  status!: UserStatus;

  @Column({ name: 'is_platform_staff', type: 'boolean', default: false })
  isPlatformStaff!: boolean;

  @Column({ name: 'platform_role', type: 'varchar', length: 30, nullable: true })
  platformRole!: PlatformRole | null;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt!: Date | null;

  @Column({ name: 'last_login_ip', type: 'inet', nullable: true })
  lastLoginIp!: string | null;

  @OneToOne(() => UserCredentials, (cred) => cred.user)
  credentials?: UserCredentials;

  @OneToMany(() => TenantUser, (tu) => tu.user)
  memberships?: TenantUser[];
}
