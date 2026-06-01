import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { Stock } from '../entities/stock.entity';
import { MovementDirection, MovementType, StockMovement } from '../entities/stock-movement.entity';
import { ProductVariant } from '../../catalog/entities/product-variant.entity';
import { TenantSettings } from '../../tenants/entities/tenant-settings.entity';
import { CostEngineService } from './cost-engine.service';
import { CostMethod } from '../../catalog/cost/cost-method.types';

const INCOMING_TYPES: MovementType[] = [
  'purchase',
  'return_from_customer',
  'transfer_in',
  'manual',
];
const OUTGOING_TYPES: MovementType[] = ['sale', 'return_to_supplier', 'transfer_out', 'write_off'];

export interface ApplyMovementInput {
  tenantId: string;
  warehouseId: string;
  variantId: string;
  type: MovementType;
  quantity: number; // har doim musbat
  unitCost?: number; // kirim uchun majburiy
  refType?: string | null;
  refId?: string | null;
  note?: string | null;
  actorUserId?: string | null;
  /** stocktaking_adjustment uchun aniq yo'nalish berish mumkin. */
  direction?: MovementDirection;
}

export interface StockRow {
  warehouseId: string;
  variantId: string;
  quantity: string;
  reservedQuantity: string;
  avgCost: string;
  lowStockThreshold: string | null;
}

@Injectable()
export class StockService {
  constructor(
    @InjectRepository(Stock) private readonly stockRepo: Repository<Stock>,
    @InjectRepository(StockMovement) private readonly movementRepo: Repository<StockMovement>,
    @InjectRepository(ProductVariant) private readonly variantRepo: Repository<ProductVariant>,
    @InjectRepository(TenantSettings) private readonly settingsRepo: Repository<TenantSettings>,
    private readonly costEngine: CostEngineService,
    private readonly dataSource: DataSource,
    private readonly events: EventEmitter2,
  ) {}

  private directionOf(type: MovementType, explicit?: MovementDirection): MovementDirection {
    if (explicit) return explicit;
    if (INCOMING_TYPES.includes(type)) return 'in';
    if (OUTGOING_TYPES.includes(type)) return 'out';
    if (type === 'stocktaking_adjustment') return 'in';
    return 'in';
  }

  /**
   * Atomik movement. Agar `externalEm` berilsa, o'sha tranzaksiyada ishlaydi
   * (transfer, purchase confirm kabi ko'p movementli operatsiyalar uchun).
   */
  async applyMovement(
    input: ApplyMovementInput,
    externalEm?: EntityManager,
  ): Promise<StockMovement> {
    if (externalEm) {
      return this.applyWithinTransaction(input, externalEm);
    }
    return this.dataSource.transaction((em) => this.applyWithinTransaction(input, em));
  }

  private async applyWithinTransaction(
    input: ApplyMovementInput,
    em: EntityManager,
  ): Promise<StockMovement> {
    if (input.quantity <= 0) {
      throw new BadRequestException({
        code: 'INVALID_QUANTITY',
        message: "Miqdor musbat bo'lishi kerak",
      });
    }
    const direction = this.directionOf(input.type, input.direction);
    const costMethod = await this.resolveCostMethod(em, input.tenantId, input.variantId);

    // Stock satrini lock qilamiz (yo'q bo'lsa yaratamiz)
    let stock = await em
      .createQueryBuilder(Stock, 's')
      .where('s.warehouse_id = :w AND s.variant_id = :v', {
        w: input.warehouseId,
        v: input.variantId,
      })
      .setLock('pessimistic_write')
      .getOne();

    if (!stock) {
      // Insert qilib, qaytadan lock bilan o'qiymiz (concurrent insert bardosh)
      await em
        .createQueryBuilder()
        .insert()
        .into(Stock)
        .values({
          tenantId: input.tenantId,
          warehouseId: input.warehouseId,
          variantId: input.variantId,
          quantity: '0',
          reservedQuantity: '0',
          avgCost: '0',
        })
        .orIgnore()
        .execute();
      stock = await em
        .createQueryBuilder(Stock, 's')
        .where('s.warehouse_id = :w AND s.variant_id = :v', {
          w: input.warehouseId,
          v: input.variantId,
        })
        .setLock('pessimistic_write')
        .getOne();
    }
    if (!stock) {
      throw new Error('Stock row lock failed');
    }

    const currentQty = parseFloat(stock.quantity);
    const currentAvg = parseFloat(stock.avgCost);
    const delta = direction === 'in' ? input.quantity : -input.quantity;
    const newQty = currentQty + delta;

    // Manfiy qoldiq tekshiruvi
    if (newQty < 0) {
      const allowNegative = await this.allowNegativeStock(em, input.tenantId);
      if (!allowNegative) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_STOCK',
          message: `Qoldiq yetarli emas (mavjud: ${currentQty}, kerak: ${input.quantity})`,
        });
      }
    }

    let unitCost: number;
    let totalCost: number;
    let newAvg = currentAvg;

    if (direction === 'in') {
      const inCost = input.unitCost ?? currentAvg;
      unitCost = inCost;
      totalCost = inCost * input.quantity;
      const res = await this.costEngine.applyIncoming({
        em,
        tenantId: input.tenantId,
        warehouseId: input.warehouseId,
        variantId: input.variantId,
        method: costMethod,
        quantity: input.quantity,
        unitCost: inCost,
        currentQty,
        currentAvgCost: currentAvg,
      });
      newAvg = res.newAvgCost;
    } else {
      const res = await this.costEngine.applyOutgoing({
        em,
        tenantId: input.tenantId,
        warehouseId: input.warehouseId,
        variantId: input.variantId,
        method: costMethod,
        quantity: input.quantity,
        currentAvgCost: currentAvg,
      });
      unitCost = res.unitCost;
      totalCost = res.totalCost;
      // avgCost chiqimda o'zgarmaydi (moving avg da)
    }

    // Movement yozamiz
    const movement = em.create(StockMovement, {
      tenantId: input.tenantId,
      warehouseId: input.warehouseId,
      variantId: input.variantId,
      type: input.type,
      direction,
      quantity: input.quantity.toString(),
      unitCost: unitCost.toString(),
      totalCost: totalCost.toString(),
      balanceAfter: newQty.toString(),
      refType: input.refType ?? null,
      refId: input.refId ?? null,
      note: input.note ?? null,
      actorUserId: input.actorUserId ?? null,
    });
    await em.save(movement);

    // cost_layer source movement-ni bog'lash (FIFO incoming)
    if (direction === 'in' && costMethod === 'fifo') {
      await em.query(
        `UPDATE cost_layers SET source_movement_id = $1
         WHERE tenant_id = $2 AND warehouse_id = $3 AND variant_id = $4 AND source_movement_id IS NULL`,
        [movement.id, input.tenantId, input.warehouseId, input.variantId],
      );
    }

    // Stock cache yangilash
    await em.update(Stock, stock.id, {
      quantity: newQty.toString(),
      avgCost: newAvg.toString(),
      lastMovementAt: new Date(),
    });

    // Variant cost_price (ko'rsatuv uchun, moving avg)
    await em.update(ProductVariant, { id: input.variantId }, { costPrice: newAvg.toFixed(2) });

    // stock.low event
    const threshold = stock.lowStockThreshold ? parseFloat(stock.lowStockThreshold) : null;
    if (threshold !== null && newQty <= threshold && direction === 'out') {
      this.events.emit('stock.low', {
        tenantId: input.tenantId,
        warehouseId: input.warehouseId,
        variantId: input.variantId,
        quantity: newQty,
        threshold,
      });
    }

    return movement;
  }

  // ─── Reads ───────────────────────────────────────────────────────
  async getStockForVariant(tenantId: string, variantId: string): Promise<StockRow[]> {
    const rows = await this.stockRepo.find({ where: { tenantId, variantId } });
    return rows.map((s) => this.toRow(s));
  }

  async getWarehouseStock(
    tenantId: string,
    warehouseId: string,
    opts: { lowStockOnly?: boolean; page: number; limit: number },
  ): Promise<{ items: StockRow[]; total: number }> {
    const qb = this.stockRepo
      .createQueryBuilder('s')
      .where('s.tenant_id = :t AND s.warehouse_id = :w', { t: tenantId, w: warehouseId });
    if (opts.lowStockOnly) {
      qb.andWhere('s.low_stock_threshold IS NOT NULL AND s.quantity <= s.low_stock_threshold');
    }
    const total = await qb.getCount();
    qb.orderBy('s.quantity', 'ASC')
      .skip((opts.page - 1) * opts.limit)
      .take(opts.limit);
    const rows = await qb.getMany();
    return { items: rows.map((s) => this.toRow(s)), total };
  }

  async getQuantity(tenantId: string, warehouseId: string, variantId: string): Promise<number> {
    const s = await this.stockRepo.findOne({ where: { tenantId, warehouseId, variantId } });
    return s ? parseFloat(s.quantity) : 0;
  }

  async getAvgCost(tenantId: string, warehouseId: string, variantId: string): Promise<number> {
    const s = await this.stockRepo.findOne({ where: { tenantId, warehouseId, variantId } });
    return s ? parseFloat(s.avgCost) : 0;
  }

  async setLowStockThreshold(
    tenantId: string,
    warehouseId: string,
    variantId: string,
    threshold: number | null,
  ): Promise<void> {
    await this.stockRepo
      .createQueryBuilder()
      .insert()
      .into(Stock)
      .values({
        tenantId,
        warehouseId,
        variantId,
        quantity: '0',
        lowStockThreshold: threshold === null ? null : threshold.toString(),
      })
      .orUpdate(['low_stock_threshold'], ['warehouse_id', 'variant_id'])
      .execute();
  }

  // ─── Internal ────────────────────────────────────────────────────
  private toRow(s: Stock): StockRow {
    return {
      warehouseId: s.warehouseId,
      variantId: s.variantId,
      quantity: s.quantity,
      reservedQuantity: s.reservedQuantity,
      avgCost: s.avgCost,
      lowStockThreshold: s.lowStockThreshold,
    };
  }

  private async resolveCostMethod(
    em: EntityManager,
    tenantId: string,
    variantId: string,
  ): Promise<CostMethod> {
    const rows: Array<{ cost_method: string | null }> = await em.query(
      `SELECT p.cost_method FROM product_variants v
       INNER JOIN products p ON p.id = v.product_id
       WHERE v.id = $1 LIMIT 1`,
      [variantId],
    );
    const productMethod = rows[0]?.cost_method;
    if (productMethod === 'fifo' || productMethod === 'moving_average') {
      return productMethod;
    }
    const settings = await em.findOne(TenantSettings, { where: { tenantId } });
    return (settings?.costMethod as CostMethod) ?? 'moving_average';
  }

  private async allowNegativeStock(em: EntityManager, tenantId: string): Promise<boolean> {
    const settings = await em.findOne(TenantSettings, { where: { tenantId } });
    return settings?.allowNegativeStock ?? false;
  }
}
