import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type StoreType = 'retail' | 'restaurant' | 'pharmacy' | 'service' | 'wholesale' | 'other';
export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'converted' | 'rejected';
export type LeadSource =
  | 'web'
  | 'landing'
  | 'telegram'
  | 'instagram'
  | 'call'
  | 'partner'
  | 'referral'
  | 'other';
export type RejectionReason =
  | 'not_interested'
  | 'wrong_number'
  | 'competitor'
  | 'price'
  | 'spam'
  | 'other';

/**
 * Lead — marketing saytdan kelgan so'rov. PLATFORMA darajasida (tenant_id YO'Q).
 * Faqat SuperAdmin va sales_manager ko'radi. Hech qachon o'chirilmaydi (rejected qilinadi).
 */
@Entity({ name: 'leads' })
@Index('idx_leads_phone', ['phone'])
@Index('idx_leads_status', ['status'])
@Index('idx_leads_assigned', ['assignedToId'])
@Index('idx_leads_created', ['createdAt'])
@Index('idx_leads_status_assigned', ['status', 'assignedToId'])
export class Lead extends BaseEntity {
  @Column({ name: 'full_name', type: 'varchar', length: 120 })
  fullName!: string;

  @Column({ name: 'phone', type: 'varchar', length: 20 })
  phone!: string;

  @Column({ name: 'email', type: 'varchar', length: 120, nullable: true })
  email!: string | null;

  @Column({ name: 'store_name', type: 'varchar', length: 160 })
  storeName!: string;

  @Column({ name: 'store_type', type: 'varchar', length: 50, default: 'other' })
  storeType!: StoreType;

  @Column({ name: 'region', type: 'varchar', length: 80, nullable: true })
  region!: string | null;

  @Column({ name: 'expected_branches', type: 'smallint', nullable: true })
  expectedBranches!: number | null;

  @Column({ name: 'source', type: 'varchar', length: 40, default: 'web' })
  source!: LeadSource;

  @Column({ name: 'utm_source', type: 'varchar', length: 120, nullable: true })
  utmSource!: string | null;

  @Column({ name: 'utm_medium', type: 'varchar', length: 120, nullable: true })
  utmMedium!: string | null;

  @Column({ name: 'utm_campaign', type: 'varchar', length: 120, nullable: true })
  utmCampaign!: string | null;

  @Column({ name: 'utm_content', type: 'varchar', length: 120, nullable: true })
  utmContent!: string | null;

  @Column({ name: 'utm_term', type: 'varchar', length: 120, nullable: true })
  utmTerm!: string | null;

  @Column({ name: 'ip', type: 'inet', nullable: true })
  ip!: string | null;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent!: string | null;

  @Column({ name: 'referrer', type: 'text', nullable: true })
  referrer!: string | null;

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'new' })
  status!: LeadStatus;

  @Column({ name: 'assigned_to_id', type: 'uuid', nullable: true })
  assignedToId!: string | null;

  @Column({ name: 'contacted_at', type: 'timestamptz', nullable: true })
  contactedAt!: Date | null;

  @Column({ name: 'qualified_at', type: 'timestamptz', nullable: true })
  qualifiedAt!: Date | null;

  @Column({ name: 'converted_at', type: 'timestamptz', nullable: true })
  convertedAt!: Date | null;

  @Column({ name: 'rejected_at', type: 'timestamptz', nullable: true })
  rejectedAt!: Date | null;

  @Column({ name: 'rejection_reason', type: 'varchar', length: 80, nullable: true })
  rejectionReason!: RejectionReason | null;

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'converted_tenant_id', type: 'uuid', nullable: true })
  convertedTenantId!: string | null;

  @Column({ name: 'linked_lead_ids', type: 'uuid', array: true, default: () => "'{}'::uuid[]" })
  linkedLeadIds!: string[];
}
