import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { Shift } from '../entities/shift.entity';
import { Cashbox } from '../../cashbox/entities/cashbox.entity';
import { CashboxesService } from '../../cashbox/services/cashboxes.service';
import { CashMovementsService } from '../../cashbox/services/cash-movements.service';
import { generateDocNumber } from '../../../common/utils/doc-number.util';

export interface ZReport {
  shiftId: string;
  number: string;
  cashierUserId: string;
  openedAt: Date;
  closedAt: Date | null;
  openingCash: string;
  salesCount: number;
  salesTotal: string;
  returnsTotal: string;
  totalsByMethod: Record<string, string>;
  cashIn: string;
  cashOut: string;
  expectedCash: string | null;
  countedCash: string | null;
  cashDifference: string | null;
}

@Injectable()
export class ShiftsService {
  constructor(
    @InjectRepository(Shift) private readonly shiftRepo: Repository<Shift>,
    @InjectRepository(Cashbox) private readonly cashboxRepo: Repository<Cashbox>,
    private readonly cashboxes: CashboxesService,
    private readonly cashMovements: CashMovementsService,
    private readonly dataSource: DataSource,
    private readonly events: EventEmitter2,
  ) {}

  async getById(tenantId: string, id: string): Promise<Shift> {
    const shift = await this.shiftRepo.findOne({ where: { id, tenantId } });
    if (!shift)
      throw new NotFoundException({ code: 'SHIFT_NOT_FOUND', message: 'Smena topilmadi' });
    return shift;
  }

  async getCurrentForCashbox(tenantId: string, cashboxId: string): Promise<Shift | null> {
    return this.shiftRepo.findOne({ where: { tenantId, cashboxId, status: 'open' } });
  }

  async getCurrentForCashier(tenantId: string, cashierUserId: string): Promise<Shift | null> {
    return this.shiftRepo.findOne({ where: { tenantId, cashierUserId, status: 'open' } });
  }

  /** Smena ochish — kassada bitta ochiq smena bo'lishi mumkin. */
  async open(
    tenantId: string,
    input: { cashboxId: string; openingCash: number; cashierUserId: string },
  ): Promise<Shift> {
    const cashbox = await this.cashboxes.findById(tenantId, input.cashboxId);

    return this.dataSource.transaction(async (em) => {
      // Kassani lock qilamiz — parallel ochishni oldini olish
      const locked = await em
        .createQueryBuilder(Cashbox, 'c')
        .where('c.id = :id', { id: cashbox.id })
        .setLock('pessimistic_write')
        .getOne();
      if (locked?.currentShiftId) {
        throw new BadRequestException({
          code: 'SHIFT_ALREADY_OPEN',
          message: 'Bu kassada ochiq smena mavjud',
        });
      }

      const number = await generateDocNumber(em, 'shifts', 'SHIFT', tenantId);
      const shift = em.create(Shift, {
        tenantId,
        branchId: cashbox.branchId,
        cashboxId: cashbox.id,
        number,
        cashierUserId: input.cashierUserId,
        status: 'open',
        openedAt: new Date(),
        openingCash: input.openingCash.toFixed(2),
        totalsByMethod: {},
      });
      await em.save(shift);
      await em.update(Cashbox, cashbox.id, { currentShiftId: shift.id });

      // Ochilish naqd kirim
      if (input.openingCash > 0) {
        await this.cashMovements.record(
          {
            tenantId,
            branchId: cashbox.branchId,
            cashboxId: cashbox.id,
            shiftId: shift.id,
            direction: 'in',
            type: 'opening',
            amount: input.openingCash,
            note: 'Smena ochilish naqdi',
            actorUserId: input.cashierUserId,
          },
          em,
        );
      }

      this.events.emit('shift.opened', { tenantId, shiftId: shift.id, cashboxId: cashbox.id });
      return shift;
    });
  }

  /** Smena yopish — Z-report hisoblanadi. */
  async close(
    tenantId: string,
    shiftId: string,
    input: { countedCash: number; note?: string },
  ): Promise<{ shift: Shift; zReport: ZReport }> {
    const shift = await this.getById(tenantId, shiftId);
    if (shift.status !== 'open') {
      throw new BadRequestException({
        code: 'SHIFT_NOT_OPEN',
        message: 'Smena allaqachon yopilgan',
      });
    }

    const { cashIn, cashOut } = await this.cashMovements.getCashSummaryForShift(tenantId, shiftId);
    // expected = naqd kirimlar − naqd chiqimlar (opening ham 'in' opening type, getCashSummary opening-ni hisobga olmaydi)
    const opening = parseFloat(shift.openingCash);
    const expectedCash = opening + cashIn - cashOut;
    const difference = input.countedCash - expectedCash;

    await this.dataSource.transaction(async (em) => {
      await em.update(Shift, shift.id, {
        status: 'closed',
        closedAt: new Date(),
        expectedCash: expectedCash.toFixed(2),
        countedCash: input.countedCash.toFixed(2),
        cashDifference: difference.toFixed(2),
        note: input.note ?? shift.note,
      });
      await em.update(Cashbox, shift.cashboxId, { currentShiftId: null });
    });

    const updated = await this.getById(tenantId, shiftId);
    const zReport = this.buildZReport(updated, cashIn, cashOut);

    this.events.emit('shift.closed', { tenantId, shiftId: shift.id, zReport });
    return { shift: updated, zReport };
  }

  async getZReport(tenantId: string, shiftId: string): Promise<ZReport> {
    const shift = await this.getById(tenantId, shiftId);
    const { cashIn, cashOut } = await this.cashMovements.getCashSummaryForShift(tenantId, shiftId);
    return this.buildZReport(shift, cashIn, cashOut);
  }

  private buildZReport(shift: Shift, cashIn: number, cashOut: number): ZReport {
    return {
      shiftId: shift.id,
      number: shift.number,
      cashierUserId: shift.cashierUserId,
      openedAt: shift.openedAt,
      closedAt: shift.closedAt,
      openingCash: shift.openingCash,
      salesCount: shift.salesCount,
      salesTotal: shift.salesTotal,
      returnsTotal: shift.returnsTotal,
      totalsByMethod: shift.totalsByMethod,
      cashIn: cashIn.toFixed(2),
      cashOut: cashOut.toFixed(2),
      expectedCash: shift.expectedCash,
      countedCash: shift.countedCash,
      cashDifference: shift.cashDifference,
    };
  }
}
