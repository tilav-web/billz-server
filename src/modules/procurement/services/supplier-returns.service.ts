import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { SupplierReturn } from '../entities/supplier-return.entity';
import { SupplierReturnItem } from '../entities/supplier-return-item.entity';
import { Supplier } from '../entities/supplier.entity';
import { Warehouse } from '../../inventory/entities/warehouse.entity';
import { StockService } from '../../inventory/services/stock.service';
import { SuppliersService } from './suppliers.service';
import { generateDocNumber } from '../../../common/utils/doc-number.util';

export interface CreateSupplierReturnInput {
  supplierId: string;
  warehouseId: string;
  note?: string;
  actorUserId?: string;
  items: Array<{ variantId: string; quantity: number; unitCost?: number }>;
}

@Injectable()
export class SupplierReturnsService {
  constructor(
    @InjectRepository(SupplierReturn) private readonly repo: Repository<SupplierReturn>,
    @InjectRepository(SupplierReturnItem) private readonly itemRepo: Repository<SupplierReturnItem>,
    @InjectRepository(Supplier) private readonly supplierRepo: Repository<Supplier>,
    @InjectRepository(Warehouse) private readonly warehouseRepo: Repository<Warehouse>,
    private readonly stock: StockService,
    private readonly suppliers: SuppliersService,
    private readonly dataSource: DataSource,
  ) {}

  async findById(tenantId: string, id: string): Promise<SupplierReturn> {
    const sr = await this.repo.findOne({ where: { id, tenantId }, relations: ['items'] });
    if (!sr)
      throw new NotFoundException({ code: 'RETURN_NOT_FOUND', message: 'Qaytarish topilmadi' });
    return sr;
  }

  /**
   * Ta'minotchiga qaytarish — darhol bajaradi (confirmed):
   * qoldiq kamayadi (return_to_supplier), supplier qarzi kamayadi.
   */
  async create(tenantId: string, input: CreateSupplierReturnInput): Promise<SupplierReturn> {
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

    const ret = await this.dataSource.transaction(async (em) => {
      const number = await generateDocNumber(em, 'supplier_returns', 'SRT', tenantId);
      const sr = em.create(SupplierReturn, {
        tenantId,
        number,
        supplierId: input.supplierId,
        warehouseId: input.warehouseId,
        status: 'confirmed',
        note: input.note ?? null,
        createdById: input.actorUserId ?? null,
        confirmedAt: new Date(),
        totalAmount: '0',
      });
      await em.save(sr);

      let total = 0;
      for (const item of input.items) {
        const movement = await this.stock.applyMovement(
          {
            tenantId,
            warehouseId: input.warehouseId,
            variantId: item.variantId,
            type: 'return_to_supplier',
            quantity: item.quantity,
            refType: 'supplier_return',
            refId: sr.id,
            actorUserId: input.actorUserId ?? null,
          },
          em,
        );
        const unitCost = item.unitCost ?? parseFloat(movement.unitCost);
        const lineTotal = unitCost * item.quantity;
        total += lineTotal;
        await em.save(
          em.create(SupplierReturnItem, {
            tenantId,
            supplierReturnId: sr.id,
            variantId: item.variantId,
            quantity: item.quantity.toString(),
            unitCost: unitCost.toString(),
            lineTotal: lineTotal.toFixed(2),
          }),
        );
      }

      await em.update(SupplierReturn, sr.id, { totalAmount: total.toFixed(2) });
      // Qaytarish → bizning qarzimiz kamayadi (balance -= total)
      await this.suppliers.adjustBalance(em, tenantId, input.supplierId, -total);
      return sr;
    });

    return this.findById(tenantId, ret.id);
  }
}
