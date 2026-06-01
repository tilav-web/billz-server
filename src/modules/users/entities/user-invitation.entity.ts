import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type InvitationStatus = 'pending' | 'accepted' | 'expired' | 'revoked';

@Entity({ name: 'user_invitations' })
@Index('idx_user_invitations_tenant', ['tenantId'])
@Index('idx_user_invitations_phone', ['phone'])
@Index('idx_user_invitations_status', ['status'])
export class UserInvitation extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'phone', type: 'varchar', length: 20 })
  phone!: string;

  @Column({ name: 'full_name', type: 'varchar', length: 160 })
  fullName!: string;

  @Column({ name: 'email', type: 'varchar', length: 160, nullable: true })
  email!: string | null;

  @Column({ name: 'role_id', type: 'uuid' })
  roleId!: string;

  @Column({ name: 'branch_ids', type: 'uuid', array: true, default: () => "'{}'::uuid[]" })
  branchIds!: string[];

  @Column({ name: 'invited_by_id', type: 'uuid' })
  invitedById!: string;

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'pending' })
  status!: InvitationStatus;

  @Column({ name: 'accepted_at', type: 'timestamptz', nullable: true })
  acceptedAt!: Date | null;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;
}
