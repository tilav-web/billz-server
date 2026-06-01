import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Discount } from './entities/discount.entity';
import { Coupon } from './entities/coupon.entity';
import { Promotion } from './entities/promotion.entity';
import { CouponRedemption } from './entities/coupon-redemption.entity';
import { CustomerGroup } from '../customers/entities/customer-group.entity';
import { DiscountEngineService } from './services/discount-engine.service';
import { DiscountsService } from './services/discounts.service';
import { DiscountsController } from './discounts.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Discount, Coupon, Promotion, CouponRedemption, CustomerGroup]),
  ],
  providers: [DiscountEngineService, DiscountsService],
  controllers: [DiscountsController],
  exports: [DiscountEngineService, DiscountsService, TypeOrmModule],
})
export class DiscountsModule {}
