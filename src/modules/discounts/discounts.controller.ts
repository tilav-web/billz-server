import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { CurrentTenantId } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { DiscountsService } from './services/discounts.service';
import { CreateCouponDto, CreateDiscountDto, CreatePromotionDto } from './dto/discounts.dto';

@ApiTags('discounts')
@ApiBearerAuth('access-token')
@Controller()
export class DiscountsController {
  constructor(private readonly service: DiscountsService) {}

  // ─── Discounts ───────────────────────────────────────────────────
  @Get('discounts')
  @Permissions('discount.read')
  listDiscounts(@CurrentTenantId() tenantId: string) {
    return this.service.listDiscounts(tenantId);
  }

  @Post('discounts')
  @Permissions('discount.manage')
  createDiscount(@CurrentTenantId() tenantId: string, @Body() dto: CreateDiscountDto) {
    return this.service.createDiscount(tenantId, dto);
  }

  @Patch('discounts/:id')
  @Permissions('discount.manage')
  updateDiscount(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: Partial<CreateDiscountDto>,
  ) {
    return this.service.updateDiscount(tenantId, id, dto);
  }

  @Delete('discounts/:id')
  @HttpCode(204)
  @Permissions('discount.manage')
  async removeDiscount(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
  ): Promise<void> {
    await this.service.removeDiscount(tenantId, id);
  }

  // ─── Coupons ─────────────────────────────────────────────────────
  @Get('coupons')
  @Permissions('coupon.manage')
  listCoupons(@CurrentTenantId() tenantId: string) {
    return this.service.listCoupons(tenantId);
  }

  @Post('coupons')
  @Permissions('coupon.manage')
  createCoupon(@CurrentTenantId() tenantId: string, @Body() dto: CreateCouponDto) {
    return this.service.createCoupon(tenantId, dto);
  }

  @Patch('coupons/:id')
  @Permissions('coupon.manage')
  updateCoupon(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: Partial<CreateCouponDto>,
  ) {
    return this.service.updateCoupon(tenantId, id, dto);
  }

  // ─── Promotions ──────────────────────────────────────────────────
  @Get('promotions')
  @Permissions('promotion.manage')
  listPromotions(@CurrentTenantId() tenantId: string) {
    return this.service.listPromotions(tenantId);
  }

  @Post('promotions')
  @Permissions('promotion.manage')
  createPromotion(@CurrentTenantId() tenantId: string, @Body() dto: CreatePromotionDto) {
    return this.service.createPromotion(tenantId, dto);
  }

  @Patch('promotions/:id')
  @Permissions('promotion.manage')
  updatePromotion(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: Partial<CreatePromotionDto>,
  ) {
    return this.service.updatePromotion(tenantId, id, dto);
  }
}
