import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

import { Discount } from '../entities/discount.entity';
import { Coupon } from '../entities/coupon.entity';
import { Promotion } from '../entities/promotion.entity';
import { CouponRedemption } from '../entities/coupon-redemption.entity';

@Injectable()
export class DiscountsService {
  constructor(
    @InjectRepository(Discount) private readonly discountRepo: Repository<Discount>,
    @InjectRepository(Coupon) private readonly couponRepo: Repository<Coupon>,
    @InjectRepository(Promotion) private readonly promotionRepo: Repository<Promotion>,
    @InjectRepository(CouponRedemption)
    private readonly redemptionRepo: Repository<CouponRedemption>,
  ) {}

  // ─── Discounts ───────────────────────────────────────────────────
  listDiscounts(tenantId: string): Promise<Discount[]> {
    return this.discountRepo.find({ where: { tenantId }, order: { priority: 'DESC' } });
  }

  createDiscount(tenantId: string, input: Partial<Discount>): Promise<Discount> {
    return this.discountRepo.save(this.discountRepo.create({ ...input, tenantId }));
  }

  async updateDiscount(tenantId: string, id: string, input: Partial<Discount>): Promise<Discount> {
    const d = await this.discountRepo.findOne({ where: { id, tenantId } });
    if (!d)
      throw new NotFoundException({ code: 'DISCOUNT_NOT_FOUND', message: 'Chegirma topilmadi' });
    Object.assign(d, input);
    return this.discountRepo.save(d);
  }

  async removeDiscount(tenantId: string, id: string): Promise<void> {
    const d = await this.discountRepo.findOne({ where: { id, tenantId } });
    if (!d)
      throw new NotFoundException({ code: 'DISCOUNT_NOT_FOUND', message: 'Chegirma topilmadi' });
    await this.discountRepo.softDelete(id);
  }

  // ─── Coupons ─────────────────────────────────────────────────────
  listCoupons(tenantId: string): Promise<Coupon[]> {
    return this.couponRepo.find({ where: { tenantId }, order: { createdAt: 'DESC' } });
  }

  async createCoupon(tenantId: string, input: Partial<Coupon>): Promise<Coupon> {
    if (input.code) {
      const exists = await this.couponRepo.findOne({ where: { tenantId, code: input.code } });
      if (exists)
        throw new BadRequestException({ code: 'COUPON_CODE_TAKEN', message: 'Bunday kod bor' });
    }
    return this.couponRepo.save(this.couponRepo.create({ ...input, tenantId }));
  }

  async updateCoupon(tenantId: string, id: string, input: Partial<Coupon>): Promise<Coupon> {
    const c = await this.couponRepo.findOne({ where: { id, tenantId } });
    if (!c) throw new NotFoundException({ code: 'COUPON_NOT_FOUND', message: 'Kupon topilmadi' });
    Object.assign(c, input);
    return this.couponRepo.save(c);
  }

  /** Kupon ishlatilganini qayd etish (sotuv tranzaksiyasi ichida). */
  async redeemCoupon(
    em: EntityManager,
    tenantId: string,
    couponId: string,
    discountAmount: number,
    opts: { customerId?: string | null; saleId?: string | null },
  ): Promise<void> {
    await em
      .createQueryBuilder()
      .update(Coupon)
      .set({ usedCount: () => 'used_count + 1' })
      .where('id = :id AND tenant_id = :t', { id: couponId, t: tenantId })
      .execute();
    await em.save(
      em.create(CouponRedemption, {
        tenantId,
        couponId,
        customerId: opts.customerId ?? null,
        saleId: opts.saleId ?? null,
        discountAmount: discountAmount.toFixed(2),
      }),
    );
  }

  // ─── Promotions ──────────────────────────────────────────────────
  listPromotions(tenantId: string): Promise<Promotion[]> {
    return this.promotionRepo.find({ where: { tenantId }, order: { createdAt: 'DESC' } });
  }

  createPromotion(tenantId: string, input: Partial<Promotion>): Promise<Promotion> {
    return this.promotionRepo.save(this.promotionRepo.create({ ...input, tenantId }));
  }

  async updatePromotion(
    tenantId: string,
    id: string,
    input: Partial<Promotion>,
  ): Promise<Promotion> {
    const p = await this.promotionRepo.findOne({ where: { id, tenantId } });
    if (!p)
      throw new NotFoundException({ code: 'PROMOTION_NOT_FOUND', message: 'Aksiya topilmadi' });
    Object.assign(p, input);
    return this.promotionRepo.save(p);
  }
}
