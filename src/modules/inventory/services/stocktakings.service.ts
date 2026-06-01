import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { Stocktaking } from '../entities/stocktaking.entity';
import { StocktakingItem } from '../entities/stocktaking-item.entity';
import { Stock } from '../entities/stock.entity';
import { Warehouse } from '../entities/warehouse.entity';
import { StockService } from './stock.service';
import { generateDocNumber } from '../../../common/utils/doc-number.util';

@Injectable()
export class StocktakingsService {
  constructor(
    @InjectRepository(Stocktaking) private readonly repo: Repository<Stocktaking>,
    @InjectRepository(StocktakingItem) private readonly itemRepo: Repository<StocktakingItem>,
    @InjectRepository(Stock) private readonly stockRepo: Repository<Stock>,
    @InjectRepository(Warehouse) private readonly warehouseRepo: Repository<Warehouse>,
    private readonly stock: StockService,
    private readonly dataSource: DataSource,
    private readonly events: EventEmitter2,
  ) {}

  async findById(tenantId: string, id: string): Promise<Stocktaking> {
    const st = await this.repo.findOne({ where: { id, tenantId }, relations: ['items'] });
    if (!st)
      throw new NotFoundException({
        code: 'STOCKTAKING_NOT_FOUND',
        message: 'Inventarizatsiya topilmadi',
      });
    return st;
  }

  /**
   * Inventarizatsiya boshlash — joriy qoldiqlardan snapshot oladi.
   */
  async start(
    tenantId: string,
    input: { warehouseId: string; note?: string; actorUserId?: string },
  ): Promise<Stocktaking> {
    const wh = await this.warehouseRepo.findOne({ where: { id: input.warehouseId, tenantId } });
    if (!wh)
      throw new BadRequestException({ code: 'WAREHOUSE_NOT_FOUND', message: 'Ombor topilmadi' });

    return this.dataSource.transaction(async (em) => {
      const number = await generateDocNumber(em, 'stocktakings', 'INV', tenantId);
      const st = em.create(Stocktaking, {
        tenantId,
        number,
        warehouseId: input.warehouseId,
        status: 'in_progress',
        note: input.note ?? null,
        createdById: input.actorUserId ?? null,
      });
      await em.save(st);

      // Snapshot: ombordagi barcha qoldiqlar
      const stocks = await em.find(Stock, { where: { tenantId, warehouseId: input.warehouseId } });
      for (const s of stocks) {
        await em.save(
          em.create(StocktakingItem, {
            tenantId,
            stocktakingId: st.id,
            variantId: s.variantId,
            expectedQuantity: s.quantity,
            unitCost: s.avgCost,
            counted: false,
          }),
        );
      }
      return st;
    });
  }

  /**
   * Sanab kiritish — bir nechta itemga counted_quantity yozish.
   * Ro'yxatda yo'q variantni ham qo'shish mumkin (expected=0).
   */
  async countItems(
    tenantId: string,
    stocktakingId: string,
    items: Array<{ variantId: string; countedQuantity: number }>,
  ): Promise<Stocktaking> {
    const st = await this.findById(tenantId, stocktakingId);
    if (st.status !== 'in_progress') {
      throw new BadRequestException({
        code: 'NOT_IN_PROGRESS',
        message: 'Inventarizatsiya yakunlangan',
      });
    }

    await this.dataSource.transaction(async (em) => {
      for (const item of items) {
        const existing = await em.findOne(StocktakingItem, {
          where: { stocktakingId, variantId: item.variantId },
        });
        if (existing) {
          await em.update(StocktakingItem, existing.id, {
            countedQuantity: item.countedQuantity.toString(),
            counted: true,
          });
        } else {
          const stockRow = await em.findOne(Stock, {
            where: { tenantId, warehouseId: st.warehouseId, variantId: item.variantId },
          });
          await em.save(
            em.create(StocktakingItem, {
              tenantId,
              stocktakingId,
              variantId: item.variantId,
              expectedQuantity: stockRow?.quantity ?? '0',
              unitCost: stockRow?.avgCost ?? '0',
              countedQuantity: item.countedQuantity.toString(),
              counted: true,
            }),
          );
        }
      }
    });
    return this.findById(tenantId, stocktakingId);
  }

  /**
   * Yakunlash — farqlarni stocktaking_adjustment movement qilib yozadi.
   */
  async finalize(
    tenantId: string,
    stocktakingId: string,
    actorUserId?: string,
  ): Promise<{
    stocktaking: Stocktaking;
    adjustments: number;
  }> {
    const st = await this.findById(tenantId, stocktakingId);
    if (st.status !== 'in_progress') {
      throw new BadRequestException({ code: 'NOT_IN_PROGRESS', message: 'Allaqachon yakunlangan' });
    }

    let adjustments = 0;
    await this.dataSource.transaction(async (em) => {
      const items = await em.find(StocktakingItem, { where: { tenantId, stocktakingId } });
      for (const item of items) {
        if (!item.counted || item.countedQuantity === null) continue;
        const expected = parseFloat(item.expectedQuantity);
        const counted = parseFloat(item.countedQuantity);
        const diff = counted - expected;
        if (Math.abs(diff) < 0.0001) continue;

        await this.stock.applyMovement(
          {
            tenantId,
            warehouseId: st.warehouseId,
            variantId: item.variantId,
            type: 'stocktaking_adjustment',
            quantity: Math.abs(diff),
            direction: diff > 0 ? 'in' : 'out',
            unitCost: diff > 0 ? parseFloat(item.unitCost) : undefined,
            refType: 'stocktaking',
            refId: st.id,
            note: `Inventarizatsiya farqi: ${diff > 0 ? '+' : ''}${diff}`,
            actorUserId: actorUserId ?? null,
          },
          em,
        );
        adjustments += 1;
      }
      await em.update(Stocktaking, st.id, { status: 'finalized', finalizedAt: new Date() });
    });

    this.events.emit('stocktaking.finalized', { tenantId, stocktakingId: st.id, adjustments });
    const updated = await this.findById(tenantId, stocktakingId);
    return { stocktaking: updated, adjustments };
  }
}
