import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { Sale } from '../entities/sale.entity';
import { SaleItem } from '../entities/sale-item.entity';
import { SalePayment } from '../entities/sale-payment.entity';
import { Shift } from '../entities/shift.entity';
import { ProductVariant } from '../../catalog/entities/product-variant.entity';
import { Product } from '../../catalog/entities/product.entity';
import { Customer } from '../../customers/entities/customer.entity';
import { StockService } from '../../inventory/services/stock.service';
import { WarehousesService } from '../../inventory/services/warehouses.service';
import { CashMovementsService } from '../../cashbox/services/cash-movements.service';
import { PaymentMethodsService } from '../../cashbox/services/payment-methods.service';
import { DiscountEngineService } from '../../discounts/services/discount-engine.service';
import { DiscountsService } from '../../discounts/services/discounts.service';
import { LoyaltyService } from '../../loyalty/services/loyalty.service';
import { generateDocNumber } from '../../../common/utils/doc-number.util';
import {
  fromTiyin,
  maxTiyin,
  mulQtyTiyin,
  percentTiyin,
  sumTiyin,
  tiyinToNumber,
  toTiyin,
} from '../../../common/utils/money.util';

export interface CalcItemInput {
  variantId: string;
  quantity: number;
  unitPrice?: number;
  discount?: number; // qo'lda satr chegirmasi
}

export interface CalcResultLine {
  variantId: string;
  productId: string;
  categoryId: string | null;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  manualDiscount: number;
  autoDiscount: number;
  discount: number; // manual + auto
  lineTotal: number;
  unitCost: number;
}

export interface CalcResult {
  lines: CalcResultLine[];
  subtotal: number;
  manualDiscountTotal: number;
  autoDiscountTotal: number;
  cartDiscount: number;
  discountTotal: number;
  total: number;
  costTotal: number;
  profit: number;
  appliedDiscounts: Array<{ source: string; name: string; amount: number }>;
  couponId: string | null;
}

export interface CalcContext {
  customerId?: string | null;
  couponCode?: string | null;
}

export interface CreateSaleInput {
  shiftId: string;
  items: CalcItemInput[];
  payments: Array<{ methodCode: string; amount: number }>;
  cartDiscount?: number;
  couponCode?: string | null;
  customerId?: string | null;
  note?: string;
  idempotencyKey?: string | null;
  cashierUserId: string;
}

@Injectable()
export class SalesService {
  constructor(
    @InjectRepository(Sale) private readonly saleRepo: Repository<Sale>,
    @InjectRepository(Shift) private readonly shiftRepo: Repository<Shift>,
    @InjectRepository(ProductVariant) private readonly variantRepo: Repository<ProductVariant>,
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(Customer) private readonly customerRepo: Repository<Customer>,
    private readonly stock: StockService,
    private readonly warehouses: WarehousesService,
    private readonly cashMovements: CashMovementsService,
    private readonly paymentMethods: PaymentMethodsService,
    private readonly discountEngine: DiscountEngineService,
    private readonly discounts: DiscountsService,
    private readonly loyalty: LoyaltyService,
    private readonly dataSource: DataSource,
    private readonly events: EventEmitter2,
  ) {}

  // ─── Calculate (preview) ─────────────────────────────────────────
  async calculate(
    tenantId: string,
    warehouseId: string,
    items: CalcItemInput[],
    manualCartDiscount: number = 0,
    ctx: CalcContext = {},
  ): Promise<CalcResult> {
    if (items.length === 0) {
      throw new BadRequestException({ code: 'NO_ITEMS', message: "Savat bo'sh" });
    }

    // 1. Variant + product ma'lumotlarini yuklash
    const resolved: CalcResultLine[] = [];
    for (const item of items) {
      if (item.quantity <= 0) {
        throw new BadRequestException({
          code: 'INVALID_QUANTITY',
          message: "Miqdor musbat bo'lishi kerak",
        });
      }
      const variant = await this.variantRepo.findOne({ where: { id: item.variantId, tenantId } });
      if (!variant) {
        throw new NotFoundException({
          code: 'VARIANT_NOT_FOUND',
          message: `Variant topilmadi: ${item.variantId}`,
        });
      }
      const product = await this.productRepo.findOne({
        where: { id: variant.productId, tenantId },
      });
      const unitPrice = item.unitPrice ?? parseFloat(variant.defaultPrice);
      const manualDiscount = item.discount ?? 0;
      const unitCost = await this.stock.getAvgCost(tenantId, warehouseId, item.variantId);
      resolved.push({
        variantId: variant.id,
        productId: variant.productId,
        categoryId: product?.categoryId ?? null,
        productName: product?.name ?? variant.name ?? 'Mahsulot',
        sku: variant.sku,
        quantity: item.quantity,
        unitPrice,
        manualDiscount,
        autoDiscount: 0,
        discount: manualDiscount,
        lineTotal: 0,
        unitCost,
      });
    }

    // 2. Mijoz guruhini aniqlash
    let customerGroupId: string | null = null;
    if (ctx.customerId) {
      const customer = await this.customerRepo.findOne({ where: { id: ctx.customerId, tenantId } });
      customerGroupId = customer?.groupId ?? null;
    }

    // 3. Discount engine
    const engine = await this.discountEngine.compute({
      tenantId,
      items: resolved.map((l) => ({
        variantId: l.variantId,
        productId: l.productId,
        categoryId: l.categoryId,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
      })),
      customerId: ctx.customerId,
      customerGroupId,
      couponCode: ctx.couponCode,
    });

    // 4. Satr jamlari (manual + auto) — butun tiyin (bigint) da hisoblanadi.
    let subtotalT = 0n;
    let manualDiscountTotalT = 0n;
    let autoDiscountTotalT = 0n;
    let costTotalT = 0n;
    for (const line of resolved) {
      const grossT = mulQtyTiyin(toTiyin(line.unitPrice), line.quantity);
      const autoT = toTiyin(engine.lineDiscounts[line.variantId] ?? 0);
      const manualT = toTiyin(line.manualDiscount);
      const discountT = manualT + autoT;
      line.autoDiscount = tiyinToNumber(autoT);
      line.discount = tiyinToNumber(discountT);
      line.lineTotal = tiyinToNumber(maxTiyin(0n, grossT - discountT));
      subtotalT += grossT;
      manualDiscountTotalT += manualT;
      autoDiscountTotalT += autoT;
      // avg cost 2 kasrdan ko'p bo'lishi mumkin — to'liq aniqlikda ko'paytirib, so'ng yaxlitlaymiz.
      costTotalT += toTiyin(line.unitCost * line.quantity);
    }

    const cartDiscountT = toTiyin(manualCartDiscount) + toTiyin(engine.cartDiscount);
    const discountTotalT = manualDiscountTotalT + autoDiscountTotalT + cartDiscountT;
    const totalT = maxTiyin(0n, subtotalT - discountTotalT);
    const profitT = totalT - costTotalT;

    return {
      lines: resolved,
      subtotal: tiyinToNumber(subtotalT),
      manualDiscountTotal: tiyinToNumber(manualDiscountTotalT),
      autoDiscountTotal: tiyinToNumber(autoDiscountTotalT),
      cartDiscount: tiyinToNumber(cartDiscountT),
      discountTotal: tiyinToNumber(discountTotalT),
      total: tiyinToNumber(totalT),
      costTotal: tiyinToNumber(costTotalT),
      profit: tiyinToNumber(profitT),
      appliedDiscounts: engine.applied.map((a) => ({
        source: a.source,
        name: a.name,
        amount: a.amount,
      })),
      couponId: engine.couponId ?? null,
    };
  }

  // ─── Create sale (atomik) ────────────────────────────────────────
  async create(tenantId: string, input: CreateSaleInput): Promise<Sale> {
    if (input.idempotencyKey) {
      const existing = await this.saleRepo.findOne({
        where: { tenantId, idempotencyKey: input.idempotencyKey },
      });
      if (existing) return this.findById(tenantId, existing.id);
    }

    const shift = await this.shiftRepo.findOne({ where: { id: input.shiftId, tenantId } });
    if (!shift)
      throw new NotFoundException({ code: 'SHIFT_NOT_FOUND', message: 'Smena topilmadi' });
    if (shift.status !== 'open') {
      throw new BadRequestException({ code: 'SHIFT_CLOSED', message: 'Smena yopilgan' });
    }
    const warehouse = await this.warehouses.findDefaultForBranch(tenantId, shift.branchId);
    if (!warehouse) {
      throw new BadRequestException({ code: 'NO_WAREHOUSE', message: "Filialda ombor yo'q" });
    }

    const calc = await this.calculate(
      tenantId,
      warehouse.id,
      input.items,
      input.cartDiscount ?? 0,
      {
        customerId: input.customerId,
        couponCode: input.couponCode,
      },
    );

    // Bonus to'lov tekshiruvi
    const bonusPayment = input.payments.find((p) => p.methodCode === 'bonus');
    if (bonusPayment && !input.customerId) {
      throw new BadRequestException({
        code: 'BONUS_NEEDS_CUSTOMER',
        message: "Bonus to'lov uchun mijoz tanlanishi kerak",
      });
    }
    const totalT = toTiyin(calc.total);
    if (bonusPayment) {
      const program = await this.loyalty.getActiveProgram(tenantId);
      const maxPct = program ? parseFloat(program.maxRedeemPercent) : 100;
      const maxBonusT = percentTiyin(totalT, maxPct);
      if (toTiyin(bonusPayment.amount) > maxBonusT) {
        throw new BadRequestException({
          code: 'BONUS_LIMIT',
          message: `Bonus bilan maksimal ${maxPct}% (${tiyinToNumber(maxBonusT)}) to'lash mumkin`,
        });
      }
    }

    const paidTotalT = sumTiyin(input.payments.map((p) => toTiyin(p.amount)));
    if (paidTotalT < totalT) {
      throw new BadRequestException({
        code: 'INSUFFICIENT_PAYMENT',
        message: `To'lov yetarli emas (jami: ${calc.total}, to'langan: ${tiyinToNumber(paidTotalT)})`,
      });
    }
    const changeT = maxTiyin(0n, paidTotalT - totalT);
    const changeAmount = tiyinToNumber(changeT);

    try {
      const sale = await this.dataSource.transaction(async (em) => {
        const number = await generateDocNumber(em, 'sales', 'SALE', tenantId);
        const saleEntity = em.create(Sale, {
          tenantId,
          branchId: shift.branchId,
          warehouseId: warehouse.id,
          shiftId: shift.id,
          number,
          customerId: input.customerId ?? null,
          cashierUserId: input.cashierUserId,
          status: 'completed',
          subtotal: fromTiyin(toTiyin(calc.subtotal)),
          discountTotal: fromTiyin(toTiyin(calc.discountTotal)),
          total: fromTiyin(totalT),
          paidTotal: fromTiyin(paidTotalT),
          changeAmount: fromTiyin(changeT),
          costTotal: fromTiyin(toTiyin(calc.costTotal)),
          profit: fromTiyin(toTiyin(calc.profit)),
          itemCount: calc.lines.length,
          idempotencyKey: input.idempotencyKey ?? null,
          note: input.note ?? null,
        });
        await em.save(saleEntity);

        for (const line of calc.lines) {
          const movement = await this.stock.applyMovement(
            {
              tenantId,
              warehouseId: warehouse.id,
              variantId: line.variantId,
              type: 'sale',
              quantity: line.quantity,
              refType: 'sale',
              refId: saleEntity.id,
              actorUserId: input.cashierUserId,
            },
            em,
          );
          await em.save(
            em.create(SaleItem, {
              tenantId,
              saleId: saleEntity.id,
              variantId: line.variantId,
              productName: line.productName,
              sku: line.sku,
              quantity: line.quantity.toString(),
              unitPrice: line.unitPrice.toFixed(2),
              discount: line.discount.toFixed(2),
              lineTotal: line.lineTotal.toFixed(2),
              unitCost: movement.unitCost,
              costTotal: movement.totalCost,
            }),
          );
        }

        // To'lovlar
        let cashAmountT = 0n;
        for (const p of input.payments) {
          const method = await this.paymentMethods.findByCode(tenantId, p.methodCode);
          const isCash = method?.isCash ?? p.methodCode === 'cash';
          await em.save(
            em.create(SalePayment, {
              tenantId,
              saleId: saleEntity.id,
              paymentMethodCode: p.methodCode,
              isCash,
              amount: fromTiyin(toTiyin(p.amount)),
            }),
          );
          if (isCash) cashAmountT += toTiyin(p.amount);
        }

        // Bonus to'lov → loyalty spend (atomik)
        if (bonusPayment && input.customerId) {
          await this.loyalty.spend(em, tenantId, input.customerId, bonusPayment.amount, {
            refType: 'sale',
            refId: saleEntity.id,
            note: "Bonus bilan to'lov",
          });
        }

        // Kupon redemption
        if (calc.couponId) {
          await this.discounts.redeemCoupon(em, tenantId, calc.couponId, calc.cartDiscount, {
            customerId: input.customerId,
            saleId: saleEntity.id,
          });
        }

        // Naqd → kassaga kirim
        const netCashT = cashAmountT - changeT;
        if (netCashT > 0n) {
          await this.cashMovements.record(
            {
              tenantId,
              branchId: shift.branchId,
              cashboxId: shift.cashboxId,
              shiftId: shift.id,
              direction: 'in',
              type: 'sale',
              amount: tiyinToNumber(netCashT),
              refType: 'sale',
              refId: saleEntity.id,
              actorUserId: input.cashierUserId,
            },
            em,
          );
        }

        await this.updateShiftTotals(em, shift.id, calc.total, input.payments, changeAmount);
        return saleEntity;
      });

      const result = await this.findById(tenantId, sale.id);
      this.events.emit('sale.completed', {
        tenantId,
        saleId: sale.id,
        branchId: shift.branchId,
        customerId: input.customerId ?? null,
        total: calc.total,
      });
      return result;
    } catch (err) {
      if ((err as { code?: string }).code === '23505' && input.idempotencyKey) {
        const existing = await this.saleRepo.findOne({
          where: { tenantId, idempotencyKey: input.idempotencyKey },
        });
        if (existing) return this.findById(tenantId, existing.id);
      }
      throw err;
    }
  }

  async findById(tenantId: string, id: string): Promise<Sale> {
    const sale = await this.saleRepo.findOne({
      where: { id, tenantId },
      relations: ['items', 'payments'],
    });
    if (!sale) throw new NotFoundException({ code: 'SALE_NOT_FOUND', message: 'Sotuv topilmadi' });
    return sale;
  }

  async list(
    tenantId: string,
    filter: { branchIds?: string[] | null; shiftId?: string; page: number; limit: number },
  ): Promise<{ items: Sale[]; total: number }> {
    const qb = this.saleRepo.createQueryBuilder('s').where('s.tenant_id = :t', { t: tenantId });
    if (filter.branchIds) {
      if (filter.branchIds.length === 0) {
        return { items: [], total: 0 }; // ruxsat etilgan filial yo'q
      }
      qb.andWhere('s.branch_id IN (:...branchIds)', { branchIds: filter.branchIds });
    }
    if (filter.shiftId) qb.andWhere('s.shift_id = :sh', { sh: filter.shiftId });
    const total = await qb.getCount();
    qb.orderBy('s.created_at', 'DESC')
      .skip((filter.page - 1) * filter.limit)
      .take(filter.limit);
    const items = await qb.getMany();
    return { items, total };
  }

  private async updateShiftTotals(
    em: EntityManager,
    shiftId: string,
    total: number,
    payments: Array<{ methodCode: string; amount: number }>,
    changeAmount: number,
  ): Promise<void> {
    const shift = await em.findOne(Shift, { where: { id: shiftId } });
    if (!shift) return;
    const totals = { ...shift.totalsByMethod };
    for (const p of payments) {
      totals[p.methodCode] = fromTiyin(toTiyin(totals[p.methodCode] ?? '0') + toTiyin(p.amount));
    }
    if (changeAmount > 0 && totals['cash']) {
      totals['cash'] = fromTiyin(toTiyin(totals['cash']) - toTiyin(changeAmount));
    }
    await em.update(Shift, shiftId, {
      salesCount: shift.salesCount + 1,
      salesTotal: fromTiyin(toTiyin(shift.salesTotal) + toTiyin(total)),
      totalsByMethod: totals,
    });
  }
}
