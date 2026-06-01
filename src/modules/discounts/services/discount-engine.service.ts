import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Discount } from '../entities/discount.entity';
import { Coupon } from '../entities/coupon.entity';
import { Promotion } from '../entities/promotion.entity';
import { CustomerGroup } from '../../customers/entities/customer-group.entity';
import {
  maxTiyin,
  minTiyin,
  mulQtyTiyin,
  percentTiyin,
  tiyinToNumber,
  toTiyin,
} from '../../../common/utils/money.util';

export interface EngineCartItem {
  variantId: string;
  productId: string;
  categoryId: string | null;
  quantity: number;
  unitPrice: number;
}

export interface EngineContext {
  tenantId: string;
  items: EngineCartItem[];
  customerId?: string | null;
  customerGroupId?: string | null;
  couponCode?: string | null;
  now?: Date;
}

export interface AppliedDiscount {
  source: 'discount' | 'coupon' | 'promotion' | 'customer_group';
  refId: string;
  name: string;
  amount: number;
  scope: 'line' | 'cart';
  variantId?: string;
}

export interface EngineResult {
  // variantId → umumiy chegirma (shu satr uchun)
  lineDiscounts: Record<string, number>;
  cartDiscount: number;
  totalDiscount: number;
  applied: AppliedDiscount[];
  couponId?: string | null;
}

/**
 * Chegirma dvigateli — barcha avtomatik chegirmalarni hisoblaydi.
 * Sotuv moduli faqat shu natijani qo'llaydi (qayta hisoblamaydi).
 */
@Injectable()
export class DiscountEngineService {
  constructor(
    @InjectRepository(Discount) private readonly discountRepo: Repository<Discount>,
    @InjectRepository(Coupon) private readonly couponRepo: Repository<Coupon>,
    @InjectRepository(Promotion) private readonly promotionRepo: Repository<Promotion>,
    @InjectRepository(CustomerGroup) private readonly groupRepo: Repository<CustomerGroup>,
  ) {}

  async compute(ctx: EngineContext): Promise<EngineResult> {
    const now = ctx.now ?? new Date();
    // Hisob butun tiyin (bigint) da — float yig'ilish xatosini oldini olish uchun.
    const lineDiscounts: Record<string, bigint> = {};
    const applied: AppliedDiscount[] = [];
    let cartDiscount = 0n;

    const lineGross = (i: EngineCartItem): bigint => mulQtyTiyin(toTiyin(i.unitPrice), i.quantity);
    const cartTotal = ctx.items.reduce((s, i) => s + lineGross(i), 0n);
    const addLine = (variantId: string, amt: bigint): void => {
      lineDiscounts[variantId] = (lineDiscounts[variantId] ?? 0n) + amt;
    };

    const activeDiscounts = await this.discountRepo.find({
      where: { tenantId: ctx.tenantId, isActive: true },
      order: { priority: 'DESC' },
    });

    // ─── Per-line: product / category / volume ────────────────────
    for (const d of activeDiscounts) {
      if (!this.isWithinTime(d, now)) continue;

      if (d.type === 'product' || d.type === 'category' || d.type === 'volume') {
        for (const item of ctx.items) {
          const matches =
            (d.type === 'product' &&
              (d.targetVariantId === item.variantId || d.targetProductId === item.productId)) ||
            (d.type === 'category' && d.targetCategoryId === item.categoryId) ||
            (d.type === 'volume' &&
              (!d.targetVariantId || d.targetVariantId === item.variantId) &&
              d.minQuantity !== null &&
              item.quantity >= parseFloat(d.minQuantity));
          if (!matches) continue;

          const gross = lineGross(item);
          const amt = this.applyValue(d.valueType, d.value, gross);
          if (amt > 0n) {
            addLine(item.variantId, amt);
            applied.push({
              source: 'discount',
              refId: d.id,
              name: d.name,
              amount: tiyinToNumber(amt),
              scope: 'line',
              variantId: item.variantId,
            });
          }
        }
      }
    }

    // ─── Customer group discount ──────────────────────────────────
    if (ctx.customerGroupId) {
      const group = await this.groupRepo.findOne({
        where: { id: ctx.customerGroupId, tenantId: ctx.tenantId },
      });
      const pct = group ? parseFloat(group.discountPercent) : 0;
      if (pct > 0) {
        const amt = percentTiyin(cartTotal, pct);
        cartDiscount += amt;
        applied.push({
          source: 'customer_group',
          refId: ctx.customerGroupId,
          name: group?.name ?? 'Guruh chegirmasi',
          amount: tiyinToNumber(amt),
          scope: 'cart',
        });
      }
    }

    // ─── Cart discount (chek summasi bo'yicha) ────────────────────
    for (const d of activeDiscounts) {
      if (d.type !== 'cart') continue;
      if (!this.isWithinTime(d, now)) continue;
      if (d.minCartTotal !== null && cartTotal < toTiyin(d.minCartTotal)) continue;
      const amt = this.applyValue(d.valueType, d.value, cartTotal);
      if (amt > 0n) {
        cartDiscount += amt;
        applied.push({
          source: 'discount',
          refId: d.id,
          name: d.name,
          amount: tiyinToNumber(amt),
          scope: 'cart',
        });
      }
    }

    // ─── Promotions (BOGO) ────────────────────────────────────────
    const promotions = await this.promotionRepo.find({
      where: { tenantId: ctx.tenantId, isActive: true },
    });
    for (const p of promotions) {
      if (p.startsAt && p.startsAt > now) continue;
      if (p.endsAt && p.endsAt < now) continue;
      for (const item of ctx.items) {
        const matches =
          (p.targetVariantId && p.targetVariantId === item.variantId) ||
          (p.targetCategoryId && p.targetCategoryId === item.categoryId);
        if (!matches) continue;
        const groupSize = p.buyQty + p.getQty;
        const sets = Math.floor(item.quantity / groupSize);
        if (sets <= 0) continue;
        const freeUnits = sets * p.getQty;
        const freeGross = mulQtyTiyin(toTiyin(item.unitPrice), freeUnits);
        const amt = percentTiyin(freeGross, parseFloat(p.getDiscountPercent));
        if (amt > 0n) {
          addLine(item.variantId, amt);
          applied.push({
            source: 'promotion',
            refId: p.id,
            name: p.name,
            amount: tiyinToNumber(amt),
            scope: 'line',
            variantId: item.variantId,
          });
        }
      }
    }

    // ─── Coupon ───────────────────────────────────────────────────
    let couponId: string | null = null;
    if (ctx.couponCode) {
      const coupon = await this.couponRepo.findOne({
        where: { tenantId: ctx.tenantId, code: ctx.couponCode, isActive: true },
      });
      if (coupon && this.isCouponValid(coupon, cartTotal, now)) {
        const amt = this.applyValue(coupon.valueType, coupon.value, cartTotal);
        if (amt > 0n) {
          cartDiscount += amt;
          couponId = coupon.id;
          applied.push({
            source: 'coupon',
            refId: coupon.id,
            name: `Kupon: ${coupon.code}`,
            amount: tiyinToNumber(amt),
            scope: 'cart',
          });
        }
      }
    }

    // Line chegirma satr summasidan oshmasligi kerak
    for (const item of ctx.items) {
      const gross = lineGross(item);
      if ((lineDiscounts[item.variantId] ?? 0n) > gross) {
        lineDiscounts[item.variantId] = gross;
      }
    }
    const lineTotal = Object.values(lineDiscounts).reduce((s, v) => s + v, 0n);
    // Cart chegirma qolgan summadan oshmasligi
    const remaining = cartTotal - lineTotal;
    if (cartDiscount > remaining) cartDiscount = maxTiyin(0n, remaining);

    const lineDiscountsNum: Record<string, number> = {};
    for (const k of Object.keys(lineDiscounts)) {
      lineDiscountsNum[k] = tiyinToNumber(lineDiscounts[k]);
    }

    return {
      lineDiscounts: lineDiscountsNum,
      cartDiscount: tiyinToNumber(cartDiscount),
      totalDiscount: tiyinToNumber(lineTotal + cartDiscount),
      applied,
      couponId,
    };
  }

  /** valueType ga ko'ra chegirma tiyinini hisoblaydi (percent yoki qat'iy summa). */
  private applyValue(valueType: string, value: string, baseTiyin: bigint): bigint {
    if (valueType === 'percent') return percentTiyin(baseTiyin, parseFloat(value));
    return minTiyin(toTiyin(value), baseTiyin);
  }

  private isWithinTime(d: Discount, now: Date): boolean {
    if (d.startsAt && d.startsAt > now) return false;
    if (d.endsAt && d.endsAt < now) return false;
    if (d.type === 'time' || d.timeWindow) {
      const tw = d.timeWindow;
      if (tw) {
        if (tw.days && tw.days.length > 0 && !tw.days.includes(now.getDay())) return false;
        const hour = now.getHours();
        if (tw.fromHour !== undefined && hour < tw.fromHour) return false;
        if (tw.toHour !== undefined && hour >= tw.toHour) return false;
      }
    }
    return true;
  }

  private isCouponValid(coupon: Coupon, cartTotalTiyin: bigint, now: Date): boolean {
    if (coupon.startsAt && coupon.startsAt > now) return false;
    if (coupon.expiresAt && coupon.expiresAt < now) return false;
    if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) return false;
    if (coupon.minCartTotal !== null && cartTotalTiyin < toTiyin(coupon.minCartTotal)) return false;
    return true;
  }
}
