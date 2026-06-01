import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';

export type LoyaltyTxnType = 'earn' | 'spend' | 'adjust' | 'expire' | 'refund_reverse';

/**
 * Bonus kirim/chiqim tarixi (immutable ledger).
 */
@Entity({ name: 'loyalty_transactions' })
@Index('idx_loyalty_txns_tenant', ['tenantId', 'createdAt'])
@Index('idx_loyalty_txns_account', ['accountId'])
@Index('idx_loyalty_txns_customer', ['customerId'])
@Index('idx_loyalty_txns_ref', ['refType', 'refId'])
export class LoyaltyTransaction extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'account_id', type: 'uuid' })
  accountId!: string;

  @Column({ name: 'customer_id', type: 'uuid' })
  customerId!: string;

  @Column({ name: 'type', type: 'varchar', length: 20 })
  type!: LoyaltyTxnType;

  // Musbat = kirim, manfiy = chiqim.
  @Column({ name: 'amount', type: 'numeric', precision: 18, scale: 2 })
  amount!: string;

  @Column({ name: 'balance_after', type: 'numeric', precision: 18, scale: 2 })
  balanceAfter!: string;

  @Column({ name: 'ref_type', type: 'varchar', length: 40, nullable: true })
  refType!: string | null;

  @Column({ name: 'ref_id', type: 'uuid', nullable: true })
  refId!: string | null;

  @Column({ name: 'note', type: 'varchar', length: 300, nullable: true })
  note!: string | null;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;
}
