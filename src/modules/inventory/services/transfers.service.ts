import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { StockTransfer } from '../entities/stock-transfer.entity';
import { StockTransferItem } from '../entities/stock-transfer-item.entity';
import { Warehouse } from '../entities/warehouse.entity';
import { StockService } from './stock.service';
import { generateDocNumber } from '../../../common/utils/doc-number.util';

export interface CreateTransferInput {
  fromWarehouseId: string;
  toWarehouseId: string;
  note?: string;
  actorUserId?: string;
  items: Array<{ variantId: string; quantity: number }>;
}

@Injectable()
export class TransfersService {
  constructor(
    @InjectRepository(StockTransfer) private readonly transferRepo: Repository<StockTransfer>,
    @InjectRepository(StockTransferItem) private readonly itemRepo: Repository<StockTransferItem>,
    @InjectRepository(Warehouse) private readonly warehouseRepo: Repository<Warehouse>,
    private readonly stock: StockService,
    private readonly dataSource: DataSource,
    private readonly events: EventEmitter2,
  ) {}

  async list(tenantId: string): Promise<StockTransfer[]> {
    return this.transferRepo.find({
      where: { tenantId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }

  async findById(tenantId: string, id: string): Promise<StockTransfer> {
    const t = await this.transferRepo.findOne({ where: { id, tenantId }, relations: ['items'] });
    if (!t)
      throw new NotFoundException({ code: 'TRANSFER_NOT_FOUND', message: "Ko'chirish topilmadi" });
    return t;
  }

  /**
   * Ko'chirishni darhol bajaradi (draft emas, completed):
   * har bir item uchun from-dan transfer_out, to-ga transfer_in. Hammasi bitta tranzaksiyada.
   */
  async create(tenantId: string, input: CreateTransferInput): Promise<StockTransfer> {
    if (input.fromWarehouseId === input.toWarehouseId) {
      throw new BadRequestException({ code: 'SAME_WAREHOUSE', message: 'Bir xil ombor tanlandi' });
    }
    if (input.items.length === 0) {
      throw new BadRequestException({ code: 'NO_ITEMS', message: "Tovarlar ro'yxati bo'sh" });
    }
    const [from, to] = await Promise.all([
      this.warehouseRepo.findOne({ where: { id: input.fromWarehouseId, tenantId } }),
      this.warehouseRepo.findOne({ where: { id: input.toWarehouseId, tenantId } }),
    ]);
    if (!from || !to) {
      throw new BadRequestException({ code: 'WAREHOUSE_NOT_FOUND', message: 'Ombor topilmadi' });
    }

    const transfer = await this.dataSource.transaction(async (em) => {
      const number = await generateDocNumber(em, 'stock_transfers', 'TRF', tenantId);
      const t = em.create(StockTransfer, {
        tenantId,
        number,
        fromWarehouseId: input.fromWarehouseId,
        toWarehouseId: input.toWarehouseId,
        status: 'completed',
        note: input.note ?? null,
        createdById: input.actorUserId ?? null,
        completedAt: new Date(),
      });
      await em.save(t);

      for (const item of input.items) {
        // OUT (from)
        const outMovement = await this.stock.applyMovement(
          {
            tenantId,
            warehouseId: input.fromWarehouseId,
            variantId: item.variantId,
            type: 'transfer_out',
            quantity: item.quantity,
            refType: 'stock_transfer',
            refId: t.id,
            actorUserId: input.actorUserId ?? null,
          },
          em,
        );
        // IN (to) — chiqimdagi tan narx bilan
        await this.stock.applyMovement(
          {
            tenantId,
            warehouseId: input.toWarehouseId,
            variantId: item.variantId,
            type: 'transfer_in',
            quantity: item.quantity,
            unitCost: parseFloat(outMovement.unitCost),
            refType: 'stock_transfer',
            refId: t.id,
            actorUserId: input.actorUserId ?? null,
          },
          em,
        );
        await em.save(
          em.create(StockTransferItem, {
            tenantId,
            transferId: t.id,
            variantId: item.variantId,
            quantity: item.quantity.toString(),
            unitCost: outMovement.unitCost,
          }),
        );
      }
      return t;
    });

    this.events.emit('transfer.created', {
      tenantId,
      transferId: transfer.id,
      fromWarehouseId: input.fromWarehouseId,
      toWarehouseId: input.toWarehouseId,
    });

    return this.findById(tenantId, transfer.id);
  }
}
