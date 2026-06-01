import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { Sale } from '../entities/sale.entity';
import { SaleItem } from '../entities/sale-item.entity';
import { SaleReturn, ReturnReason } from '../entities/sale-return.entity';
import { SaleReturnItem } from '../entities/sale-return-item.entity';
import { Shift } from '../entities/shift.entity';
import { StockService } from '../../inventory/services/stock.service';
import { CashMovementsService } from '../../cashbox/services/cash-movements.service';
import { generateDocNumber } from '../../../common/utils/doc-number.util';
import {
  fromTiyin,
  maxTiyin,
  mulQtyTiyin,
  roundedDiv,
  tiyinToNumber,
  toTiyin,
} from '../../../common/utils/money.util';

export interface CreateReturnInput {
  originalSaleId: string;
  shiftId: string;
  items: Array<{ saleItemId: string; quantity: number }>;
  reason?: ReturnReason;
  refundMethodCode?: string;
  note?: string;
  cashierUserId: string;
}

@Injectable()
export class SaleReturnsService {
  constructor(
    @InjectRepository(Sale) private readonly saleRepo: Repository<Sale>,
    @InjectRepository(SaleItem) private readonly itemRepo: Repository<SaleItem>,
    @InjectRepository(SaleReturn) private readonly returnRepo: Repository<SaleReturn>,
    @InjectRepository(Shift) private readonly shiftRepo: Repository<Shift>,
    private readonly stock: StockService,
    private readonly cashMovements: CashMovementsService,
    private readonly dataSource: DataSource,
    private readonly events: EventEmitter2,
  ) {}

  async findById(tenantId: string, id: string): Promise<SaleReturn> {
    const r = await this.returnRepo.findOne({ where: { id, tenantId }, relations: ['items'] });
    if (!r)
      throw new NotFoundException({ code: 'RETURN_NOT_FOUND', message: 'Qaytarish topilmadi' });
    return r;
  }

  async create(tenantId: string, input: CreateReturnInput): Promise<SaleReturn> {
    if (input.items.length === 0) {
      throw new BadRequestException({ code: 'NO_ITEMS', message: "Qaytariladigan tovar yo'q" });
    }
    const sale = await this.saleRepo.findOne({
      where: { id: input.originalSaleId, tenantId },
      relations: ['items'],
    });
    if (!sale) throw new NotFoundException({ code: 'SALE_NOT_FOUND', message: 'Sotuv topilmadi' });

    const shift = await this.shiftRepo.findOne({ where: { id: input.shiftId, tenantId } });
    if (!shift || shift.status !== 'open') {
      throw new BadRequestException({ code: 'SHIFT_CLOSED', message: 'Smena ochiq emas' });
    }

    const refundMethodCode = input.refundMethodCode ?? 'cash';
    const isCashRefund = refundMethodCode === 'cash';

    const ret = await this.dataSource.transaction(async (em) => {
      const number = await generateDocNumber(em, 'sale_returns', 'RET', tenantId);
      const saleReturn = em.create(SaleReturn, {
        tenantId,
        branchId: sale.branchId,
        warehouseId: sale.warehouseId,
        shiftId: shift.id,
        number,
        originalSaleId: sale.id,
        cashierUserId: input.cashierUserId,
        reason: input.reason ?? 'other',
        refundMethodCode,
        isCashRefund,
        total: '0',
        note: input.note ?? null,
      });
      await em.save(saleReturn);

      let totalT = 0n;
      for (const reqItem of input.items) {
        const saleItem = (sale.items ?? []).find((si) => si.id === reqItem.saleItemId);
        if (!saleItem) {
          throw new BadRequestException({ code: 'ITEM_NOT_IN_SALE', message: "Satr sotuvda yo'q" });
        }
        const alreadyReturned = parseFloat(saleItem.refundedQuantity);
        const soldQty = parseFloat(saleItem.quantity);
        if (alreadyReturned + reqItem.quantity > soldQty + 0.0001) {
          throw new BadRequestException({
            code: 'RETURN_EXCEEDS_SOLD',
            message: `Qaytarish sotilgandan ko'p (sotilgan: ${soldQty}, qaytarilgan: ${alreadyReturned})`,
          });
        }

        const unitPrice = parseFloat(saleItem.unitPrice);
        // Gross qaytarish + satr chegirmasining proporsional ulushi (tiyinda yaxlitlanadi).
        const grossT = mulQtyTiyin(toTiyin(unitPrice), reqItem.quantity);
        const discountShareT = roundedDiv(
          toTiyin(saleItem.discount) * BigInt(Math.round(reqItem.quantity * 1e3)),
          BigInt(Math.round(soldQty * 1e3)),
        );
        const lineTotalT = maxTiyin(0n, grossT - discountShareT);
        totalT += lineTotalT;

        // Stock qaytadi (return_from_customer) — sotuvdagi tan narx bilan
        await this.stock.applyMovement(
          {
            tenantId,
            warehouseId: sale.warehouseId,
            variantId: saleItem.variantId,
            type: 'return_from_customer',
            quantity: reqItem.quantity,
            unitCost: parseFloat(saleItem.unitCost),
            refType: 'sale_return',
            refId: saleReturn.id,
            actorUserId: input.cashierUserId,
          },
          em,
        );

        await em.save(
          em.create(SaleReturnItem, {
            tenantId,
            saleReturnId: saleReturn.id,
            saleItemId: saleItem.id,
            variantId: saleItem.variantId,
            quantity: reqItem.quantity.toString(),
            unitPrice: fromTiyin(toTiyin(unitPrice)),
            unitCost: saleItem.unitCost,
            lineTotal: fromTiyin(lineTotalT),
          }),
        );

        // sale_item refunded_quantity yangilash
        await em.update(SaleItem, saleItem.id, {
          refundedQuantity: (alreadyReturned + reqItem.quantity).toString(),
        });
      }

      const total = tiyinToNumber(totalT);
      await em.update(SaleReturn, saleReturn.id, { total: fromTiyin(totalT) });

      // Sale status va refunded_total
      const newRefundedTotalT = toTiyin(sale.refundedTotal) + totalT;
      const saleTotalT = toTiyin(sale.total);
      const newStatus = newRefundedTotalT >= saleTotalT ? 'refunded' : 'partially_refunded';
      await em.update(Sale, sale.id, {
        refundedTotal: fromTiyin(newRefundedTotalT),
        status: newStatus,
      });

      // Naqd qaytarish → kassadan chiqim
      if (isCashRefund && totalT > 0n) {
        await this.cashMovements.record(
          {
            tenantId,
            branchId: sale.branchId,
            cashboxId: shift.cashboxId,
            shiftId: shift.id,
            direction: 'out',
            type: 'refund',
            amount: total,
            refType: 'sale_return',
            refId: saleReturn.id,
            actorUserId: input.cashierUserId,
          },
          em,
        );
      }

      // Smena returns_total
      await em.update(Shift, shift.id, {
        returnsTotal: fromTiyin(toTiyin(shift.returnsTotal) + totalT),
      });

      return saleReturn;
    });

    this.events.emit('sale.refunded', {
      tenantId,
      saleId: sale.id,
      returnId: ret.id,
    });
    return this.findById(tenantId, ret.id);
  }
}
