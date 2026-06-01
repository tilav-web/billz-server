import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type LeadActivityType =
  | 'note'
  | 'call'
  | 'meeting'
  | 'email_sent'
  | 'sms_sent'
  | 'status_changed'
  | 'assigned'
  | 'converted'
  | 'rejected';

@Entity({ name: 'lead_activities' })
@Index('idx_lead_activities_lead', ['leadId', 'createdAt'])
export class LeadActivity extends BaseEntity {
  @Column({ name: 'lead_id', type: 'uuid' })
  leadId!: string;

  @Column({ name: 'actor_id', type: 'uuid', nullable: true })
  actorId!: string | null;

  @Column({ name: 'type', type: 'varchar', length: 30 })
  type!: LeadActivityType;

  @Column({ name: 'payload', type: 'jsonb', default: () => `'{}'::jsonb` })
  payload!: Record<string, unknown>;

  @Column({ name: 'body', type: 'text', nullable: true })
  body!: string | null;
}
