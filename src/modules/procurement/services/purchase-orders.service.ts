import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { PurchaseOrder, PaymentMode } from '../entities/purchase-order.entity';
import { PurchaseOrderItem } from '../entities/purchase-order-item.entity';
import { Supplier } from '../entities/supplier.entity';
import { SupplierPayment } from '../entities/supplier-payment.entity';
import { Warehouse } from '../../inventory/entities/warehouse.entity';
import { StockService } from '../../inventory/services/stock.service';
import { SuppliersService } from './suppliers.service';
import { generateDocNumber } from '../../../common/utils/doc-number.util';

export interface CreatePurchaseInput {
  supplierId: string;
  warehouseId: string;
  paymentMode?: PaymentMode;
  paidAmount?: number;
  note?: string;
  actorUserId?: string;
  items: Array<{ variantId: string; quantity: number; unitCost: number }>;
}

@Injectable()
export class PurchaseOrdersService {
  constructor(
    @InjectRepository(PurchaseOrder) private readonly poRepo: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderItem) private readonly itemRepo: Repository<PurchaseOrderItem>,
    @InjectRepository(Supplier) private readonly supplierRepo: Repository<Supplier>,
    @InjectRepository(Warehouse) private readonly warehouseRepo: Repository<Warehouse>,
    private readonly stock: StockService,
    private readonly suppliers: SuppliersService,
    private readonly dataSource: DataSource,
    private readonly events: EventEmitter2,
  ) {}

  async list(tenantId: string): Promise<PurchaseOrder[]> {
    return this.poRepo.find({ where: { tenantId }, order: { createdAt: 'DESC' }, take: 100 });
  }

  async findById(tenantId: string, id: string): Promise<PurchaseOrder> {
    const po = await this.poRepo.findOne({ where: { id, tenantId }, relations: ['items'] });
    if (!po)
      throw new NotFoundException({
        code: 'PURCHASE_NOT_FOUND',
        message: 'Kirim hujjati topilmadi',
      });
    return po;
  }

  /**
   * Kirim hujjati yaratish (draft). Tasdiqlash alohida.
   */
  async create(tenantId: string, input: CreatePurchaseInput): Promise<PurchaseOrder> {
    if (input.items.length === 0) {
      throw new BadRequestException({ code: 'NO_ITEMS', message: "Tovarlar bo'sh" });
    }
    const supplier = await this.supplierRepo.findOne({ where: { id: input.supplierId, tenantId } });
    if (!supplier)
      throw new BadRequestException({
        code: 'SUPPLIER_NOT_FOUND',
        message: "Ta'minotchi topilmadi",
      });
    const wh = await this.warehouseRepo.findOne({ where: { id: input.warehouseId, tenantId } });
    if (!wh)
      throw new BadRequestException({ code: 'WAREHOUSE_NOT_FOUND', message: 'Ombor topilmadi' });

    const total = input.items.reduce((sum, i) => sum + i.quantity * i.unitCost, 0);

    return this.dataSource.transaction(async (em) => {
      const number = await generateDocNumber(em, 'purchase_orders', 'PO', tenantId);
      const po = em.create(PurchaseOrder, {
        tenantId,
        number,
        supplierId: input.supplierId,
        warehouseId: input.warehouseId,
        status: 'draft',
        paymentMode: input.paymentMode ?? 'credit',
        totalAmount: total.toFixed(2),
        paidAmount: (input.paidAmount ?? 0).toFixed(2),
        note: input.note ?? null,
        createdById: input.actorUserId ?? null,
      });
      await em.save(po);

      for (const item of input.items) {
        await em.save(
          em.create(PurchaseOrderItem, {
            tenantId,
            purchaseOrderId: po.id,
            variantId: item.variantId,
            quantity: item.quantity.toString(),
            unitCost: item.unitCost.toString(),
            lineTotal: (item.quantity * item.unitCost).toFixed(2),
          }),
        );
      }
      return po;
    });
  }

  /**
   * Tasdiqlash → qoldiq oshadi (purchase movement), tan narx yangilanadi, qarz/avans hisoblanadi.
   */
  async confirm(tenantId: string, id: string, actorUserId?: string): Promise<PurchaseOrder> {
    const po = await this.findById(tenantId, id);
    if (po.status !== 'draft') {
      throw new BadRequestException({
        code: 'NOT_DRAFT',
        message: 'Faqat draft hujjatni tasdiqlash mumkin',
      });
    }
    const items = po.items ?? [];
    if (items.length === 0) {
      throw new BadRequestException({ code: 'NO_ITEMS', message: "Hujjatda tovar yo'q" });
    }

    await this.dataSource.transaction(async (em) => {
      // Har bir item uchun purchase movement (qoldiq + tan narx)
      for (const item of items) {
        await this.stock.applyMovement(
          {
            tenantId,
            warehouseId: po.warehouseId,
            variantId: item.variantId,
            type: 'purchase',
            quantity: parseFloat(item.quantity),
            unitCost: parseFloat(item.unitCost),
            refType: 'purchase_order',
            refId: po.id,
            actorUserId: actorUserId ?? null,
          },
          em,
        );
      }

      // Qarz: total - paid
      const total = parseFloat(po.totalAmount);
      const paid = parseFloat(po.paidAmount);
      const debt = total - paid;

      // Supplier balance: biz qarzdormiz → balance += debt
      if (debt !== 0) {
        await this.suppliers.adjustBalance(em, tenantId, po.supplierId, debt);
      }

      // To'lov yozuvi (agar oldindan to'langan bo'lsa)
      if (paid > 0) {
        await em.save(
          em.create(SupplierPayment, {
            tenantId,
            supplierId: po.supplierId,
            direction: 'payment',
            amount: paid.toFixed(2),
            method: 'cash',
            purchaseOrderId: po.id,
            createdById: actorUserId ?? null,
            note: `Kirim ${po.number} uchun to'lov`,
          }),
        );
      }

      await em.update(PurchaseOrder, po.id, {
        status: 'confirmed',
        confirmedAt: new Date(),
      });
    });

    this.events.emit('purchase.confirmed', {
      tenantId,
      purchaseOrderId: po.id,
      supplierId: po.supplierId,
    });

    return this.findById(tenantId, id);
  }

  async cancel(tenantId: string, id: string): Promise<PurchaseOrder> {
    const po = await this.findById(tenantId, id);
    if (po.status === 'confirmed') {
      throw new BadRequestException({
        code: 'CANNOT_CANCEL_CONFIRMED',
        message: "Tasdiqlangan kirimni bekor qilib bo'lmaydi (qaytarish hujjati yarating)",
      });
    }
    await this.poRepo.update(po.id, { status: 'cancelled' });
    return this.findById(tenantId, id);
  }
}
