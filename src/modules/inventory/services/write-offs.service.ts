import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { WriteOff, WriteOffReason } from '../entities/write-off.entity';
import { WriteOffItem } from '../entities/write-off-item.entity';
import { Warehouse } from '../entities/warehouse.entity';
import { StockService } from './stock.service';
import { generateDocNumber } from '../../../common/utils/doc-number.util';

export interface CreateWriteOffInput {
  warehouseId: string;
  reason?: WriteOffReason;
  note?: string;
  actorUserId?: string;
  items: Array<{ variantId: string; quantity: number }>;
}

@Injectable()
export class WriteOffsService {
  constructor(
    @InjectRepository(WriteOff) private readonly repo: Repository<WriteOff>,
    @InjectRepository(WriteOffItem) private readonly itemRepo: Repository<WriteOffItem>,
    @InjectRepository(Warehouse) private readonly warehouseRepo: Repository<Warehouse>,
    private readonly stock: StockService,
    private readonly dataSource: DataSource,
  ) {}

  async list(tenantId: string): Promise<WriteOff[]> {
    return this.repo.find({ where: { tenantId }, order: { createdAt: 'DESC' }, take: 100 });
  }

  async findById(tenantId: string, id: string): Promise<WriteOff> {
    const w = await this.repo.findOne({ where: { id, tenantId }, relations: ['items'] });
    if (!w)
      throw new NotFoundException({ code: 'WRITE_OFF_NOT_FOUND', message: 'Hujjat topilmadi' });
    return w;
  }

  async create(tenantId: string, input: CreateWriteOffInput): Promise<WriteOff> {
    if (input.items.length === 0) {
      throw new BadRequestException({ code: 'NO_ITEMS', message: "Tovarlar bo'sh" });
    }
    const wh = await this.warehouseRepo.findOne({ where: { id: input.warehouseId, tenantId } });
    if (!wh)
      throw new BadRequestException({ code: 'WAREHOUSE_NOT_FOUND', message: 'Ombor topilmadi' });

    const writeOff = await this.dataSource.transaction(async (em) => {
      const number = await generateDocNumber(em, 'write_offs', 'WOF', tenantId);
      const wo = em.create(WriteOff, {
        tenantId,
        number,
        warehouseId: input.warehouseId,
        reason: input.reason ?? 'other',
        note: input.note ?? null,
        createdById: input.actorUserId ?? null,
        totalCost: '0',
      });
      await em.save(wo);

      let totalCost = 0;
      for (const item of input.items) {
        const movement = await this.stock.applyMovement(
          {
            tenantId,
            warehouseId: input.warehouseId,
            variantId: item.variantId,
            type: 'write_off',
            quantity: item.quantity,
            refType: 'write_off',
            refId: wo.id,
            actorUserId: input.actorUserId ?? null,
          },
          em,
        );
        totalCost += parseFloat(movement.totalCost);
        await em.save(
          em.create(WriteOffItem, {
            tenantId,
            writeOffId: wo.id,
            variantId: item.variantId,
            quantity: item.quantity.toString(),
            unitCost: movement.unitCost,
          }),
        );
      }
      await em.update(WriteOff, wo.id, { totalCost: totalCost.toFixed(2) });
      return wo;
    });

    return this.findById(tenantId, writeOff.id);
  }
}
