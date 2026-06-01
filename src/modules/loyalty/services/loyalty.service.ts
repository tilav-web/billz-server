import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';

import { LoyaltyProgram, LoyaltyProgramType } from '../entities/loyalty-program.entity';
import { LoyaltyAccount } from '../entities/loyalty-account.entity';
import { LoyaltyTransaction, LoyaltyTxnType } from '../entities/loyalty-transaction.entity';
import { addMillis } from '../../../common/utils/duration.util';

@Injectable()
export class LoyaltyService {
  constructor(
    @InjectRepository(LoyaltyProgram) private readonly programRepo: Repository<LoyaltyProgram>,
    @InjectRepository(LoyaltyAccount) private readonly accountRepo: Repository<LoyaltyAccount>,
    @InjectRepository(LoyaltyTransaction) private readonly txnRepo: Repository<LoyaltyTransaction>,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Programs ────────────────────────────────────────────────────
  async listPrograms(tenantId: string): Promise<LoyaltyProgram[]> {
    return this.programRepo.find({ where: { tenantId }, order: { createdAt: 'DESC' } });
  }

  async getActiveProgram(tenantId: string): Promise<LoyaltyProgram | null> {
    return this.programRepo.findOne({ where: { tenantId, isActive: true } });
  }

  async createProgram(
    tenantId: string,
    input: {
      name: string;
      type?: LoyaltyProgramType;
      cashbackPercent?: number;
      maxRedeemPercent?: number;
      bonusExpiryDays?: number | null;
      config?: Record<string, unknown>;
    },
  ): Promise<LoyaltyProgram> {
    // Bitta faol dastur (soddalik uchun). Yangi yaratilsa, eskilari deaktiv.
    await this.programRepo.update({ tenantId, isActive: true }, { isActive: false });
    return this.programRepo.save(
      this.programRepo.create({
        tenantId,
        name: input.name,
        type: input.type ?? 'cashback',
        cashbackPercent: (input.cashbackPercent ?? 0).toString(),
        maxRedeemPercent: (input.maxRedeemPercent ?? 100).toString(),
        bonusExpiryDays: input.bonusExpiryDays ?? null,
        config: input.config ?? {},
        isActive: true,
      }),
    );
  }

  // ─── Account ─────────────────────────────────────────────────────
  async getOrCreateAccount(
    em: EntityManager,
    tenantId: string,
    customerId: string,
  ): Promise<LoyaltyAccount> {
    let account = await em.findOne(LoyaltyAccount, { where: { tenantId, customerId } });
    if (!account) {
      await em
        .createQueryBuilder()
        .insert()
        .into(LoyaltyAccount)
        .values({ tenantId, customerId, balance: '0', lifetimeEarned: '0', lifetimeSpent: '0' })
        .orIgnore()
        .execute();
      account = await em.findOne(LoyaltyAccount, { where: { tenantId, customerId } });
    }
    if (!account) throw new Error('Loyalty account create failed');
    return account;
  }

  async getBalance(tenantId: string, customerId: string): Promise<number> {
    const acc = await this.accountRepo.findOne({ where: { tenantId, customerId } });
    return acc ? parseFloat(acc.balance) : 0;
  }

  async getTransactions(tenantId: string, customerId: string): Promise<LoyaltyTransaction[]> {
    return this.txnRepo.find({
      where: { tenantId, customerId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }

  // ─── Earn / Spend (tranzaksiya ichida) ──────────────────────────
  async earn(
    em: EntityManager,
    tenantId: string,
    customerId: string,
    amount: number,
    opts: { refType?: string; refId?: string; note?: string; expiryDays?: number | null } = {},
  ): Promise<number> {
    if (amount <= 0) return this.getBalanceInTxn(em, tenantId, customerId);
    const account = await this.lockAccount(em, tenantId, customerId);
    const newBalance = parseFloat(account.balance) + amount;
    await em.update(LoyaltyAccount, account.id, {
      balance: newBalance.toFixed(2),
      lifetimeEarned: (parseFloat(account.lifetimeEarned) + amount).toFixed(2),
    });
    await this.writeTxn(em, account, customerId, 'earn', amount, newBalance, opts);
    return newBalance;
  }

  async spend(
    em: EntityManager,
    tenantId: string,
    customerId: string,
    amount: number,
    opts: { refType?: string; refId?: string; note?: string } = {},
  ): Promise<number> {
    if (amount <= 0) return this.getBalanceInTxn(em, tenantId, customerId);
    const account = await this.lockAccount(em, tenantId, customerId);
    const current = parseFloat(account.balance);
    if (amount > current + 0.001) {
      throw new BadRequestException({
        code: 'INSUFFICIENT_BONUS',
        message: `Bonus yetarli emas (mavjud: ${current}, kerak: ${amount})`,
      });
    }
    const newBalance = current - amount;
    await em.update(LoyaltyAccount, account.id, {
      balance: newBalance.toFixed(2),
      lifetimeSpent: (parseFloat(account.lifetimeSpent) + amount).toFixed(2),
    });
    await this.writeTxn(em, account, customerId, 'spend', -amount, newBalance, opts);
    return newBalance;
  }

  /** Qaytarishda bonus to'lov teskari (bonus qaytariladi). */
  async reverseSpend(
    em: EntityManager,
    tenantId: string,
    customerId: string,
    amount: number,
    opts: { refType?: string; refId?: string } = {},
  ): Promise<void> {
    if (amount <= 0) return;
    const account = await this.lockAccount(em, tenantId, customerId);
    const newBalance = parseFloat(account.balance) + amount;
    await em.update(LoyaltyAccount, account.id, { balance: newBalance.toFixed(2) });
    await this.writeTxn(em, account, customerId, 'refund_reverse', amount, newBalance, {
      ...opts,
      note: 'Qaytarish — bonus tiklandi',
    });
  }

  // ─── Internal ────────────────────────────────────────────────────
  private async lockAccount(
    em: EntityManager,
    tenantId: string,
    customerId: string,
  ): Promise<LoyaltyAccount> {
    await this.getOrCreateAccount(em, tenantId, customerId);
    const account = await em
      .createQueryBuilder(LoyaltyAccount, 'a')
      .where('a.tenant_id = :t AND a.customer_id = :c', { t: tenantId, c: customerId })
      .setLock('pessimistic_write')
      .getOne();
    if (!account)
      throw new NotFoundException({ code: 'ACCOUNT_NOT_FOUND', message: "Bonus hisobi yo'q" });
    return account;
  }

  private async getBalanceInTxn(
    em: EntityManager,
    tenantId: string,
    customerId: string,
  ): Promise<number> {
    const acc = await em.findOne(LoyaltyAccount, { where: { tenantId, customerId } });
    return acc ? parseFloat(acc.balance) : 0;
  }

  private async writeTxn(
    em: EntityManager,
    account: LoyaltyAccount,
    customerId: string,
    type: LoyaltyTxnType,
    amount: number,
    balanceAfter: number,
    opts: { refType?: string; refId?: string; note?: string; expiryDays?: number | null },
  ): Promise<void> {
    await em.save(
      em.create(LoyaltyTransaction, {
        tenantId: account.tenantId,
        accountId: account.id,
        customerId,
        type,
        amount: amount.toFixed(2),
        balanceAfter: balanceAfter.toFixed(2),
        refType: opts.refType ?? null,
        refId: opts.refId ?? null,
        note: opts.note ?? null,
        expiresAt: opts.expiryDays ? addMillis(new Date(), opts.expiryDays * 86400000) : null,
      }),
    );
  }
}
