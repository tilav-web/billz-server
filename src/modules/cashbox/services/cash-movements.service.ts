import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

import { CashMovement, CashDirection, CashMovementType } from '../entities/cash-movement.entity';
import { Expense, ExpenseCategory } from '../entities/expense.entity';
import { Income } from '../entities/income.entity';

export interface RecordCashInput {
  tenantId: string;
  branchId: string;
  cashboxId: string;
  shiftId?: string | null;
  direction: CashDirection;
  type: CashMovementType;
  amount: number;
  refType?: string | null;
  refId?: string | null;
  note?: string | null;
  actorUserId?: string | null;
}

@Injectable()
export class CashMovementsService {
  constructor(
    @InjectRepository(CashMovement) private readonly repo: Repository<CashMovement>,
    @InjectRepository(Expense) private readonly expenseRepo: Repository<Expense>,
    @InjectRepository(Income) private readonly incomeRepo: Repository<Income>,
  ) {}

  /** Kassa pul harakatini yozish (tranzaksiya ichida ham ishlaydi). */
  async record(input: RecordCashInput, em?: EntityManager): Promise<CashMovement> {
    const repo = em ? em.getRepository(CashMovement) : this.repo;
    const movement = repo.create({
      tenantId: input.tenantId,
      branchId: input.branchId,
      cashboxId: input.cashboxId,
      shiftId: input.shiftId ?? null,
      direction: input.direction,
      type: input.type,
      amount: input.amount.toFixed(2),
      refType: input.refType ?? null,
      refId: input.refId ?? null,
      note: input.note ?? null,
      actorUserId: input.actorUserId ?? null,
    });
    return repo.save(movement);
  }

  async listForShift(tenantId: string, shiftId: string): Promise<CashMovement[]> {
    return this.repo.find({ where: { tenantId, shiftId }, order: { createdAt: 'ASC' } });
  }

  // ─── Expense ─────────────────────────────────────────────────────
  async createExpense(input: {
    tenantId: string;
    branchId: string;
    cashboxId?: string | null;
    shiftId?: string | null;
    category?: ExpenseCategory;
    amount: number;
    isCash?: boolean;
    note?: string;
    actorUserId?: string;
  }): Promise<Expense> {
    const expense = await this.expenseRepo.save(
      this.expenseRepo.create({
        tenantId: input.tenantId,
        branchId: input.branchId,
        cashboxId: input.cashboxId ?? null,
        shiftId: input.shiftId ?? null,
        category: input.category ?? 'other',
        amount: input.amount.toFixed(2),
        isCash: input.isCash ?? true,
        note: input.note ?? null,
        createdById: input.actorUserId ?? null,
      }),
    );
    // Naqd xarajat → kassadan chiqim
    if ((input.isCash ?? true) && input.cashboxId) {
      await this.record({
        tenantId: input.tenantId,
        branchId: input.branchId,
        cashboxId: input.cashboxId,
        shiftId: input.shiftId ?? null,
        direction: 'out',
        type: 'expense',
        amount: input.amount,
        refType: 'expense',
        refId: expense.id,
        note: input.note ?? null,
        actorUserId: input.actorUserId ?? null,
      });
    }
    return expense;
  }

  // ─── Income ──────────────────────────────────────────────────────
  async createIncome(input: {
    tenantId: string;
    branchId: string;
    cashboxId?: string | null;
    shiftId?: string | null;
    source?: string;
    amount: number;
    isCash?: boolean;
    note?: string;
    actorUserId?: string;
  }): Promise<Income> {
    const income = await this.incomeRepo.save(
      this.incomeRepo.create({
        tenantId: input.tenantId,
        branchId: input.branchId,
        cashboxId: input.cashboxId ?? null,
        shiftId: input.shiftId ?? null,
        source: input.source ?? 'other',
        amount: input.amount.toFixed(2),
        isCash: input.isCash ?? true,
        note: input.note ?? null,
        createdById: input.actorUserId ?? null,
      }),
    );
    if ((input.isCash ?? true) && input.cashboxId) {
      await this.record({
        tenantId: input.tenantId,
        branchId: input.branchId,
        cashboxId: input.cashboxId,
        shiftId: input.shiftId ?? null,
        direction: 'in',
        type: 'income',
        amount: input.amount,
        refType: 'income',
        refId: income.id,
        note: input.note ?? null,
        actorUserId: input.actorUserId ?? null,
      });
    }
    return income;
  }

  /** Smena uchun naqd jamlanmalar (Z-report uchun). */
  async getCashSummaryForShift(
    tenantId: string,
    shiftId: string,
  ): Promise<{ cashIn: number; cashOut: number }> {
    const rows: Array<{ direction: string; total: string }> = await this.repo
      .createQueryBuilder('m')
      .select('m.direction', 'direction')
      .addSelect('SUM(m.amount)', 'total')
      .where('m.tenant_id = :t AND m.shift_id = :s', { t: tenantId, s: shiftId })
      .andWhere("m.type != 'opening'")
      .groupBy('m.direction')
      .getRawMany();
    let cashIn = 0;
    let cashOut = 0;
    for (const r of rows) {
      if (r.direction === 'in') cashIn = parseFloat(r.total);
      else cashOut = parseFloat(r.total);
    }
    return { cashIn, cashOut };
  }
}
