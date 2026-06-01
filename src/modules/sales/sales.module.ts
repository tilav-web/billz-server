import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Shift } from './entities/shift.entity';
import { Sale } from './entities/sale.entity';
import { SaleItem } from './entities/sale-item.entity';
import { SalePayment } from './entities/sale-payment.entity';
import { SaleReturn } from './entities/sale-return.entity';
import { SaleReturnItem } from './entities/sale-return-item.entity';
import { Cashbox } from '../cashbox/entities/cashbox.entity';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import { Product } from '../catalog/entities/product.entity';
import { Customer } from '../customers/entities/customer.entity';

import { ShiftsService } from './services/shifts.service';
import { SalesService } from './services/sales.service';
import { SaleReturnsService } from './services/sale-returns.service';
import { ShiftsController } from './shifts.controller';
import { SalesController } from './sales.controller';

import { InventoryModule } from '../inventory/inventory.module';
import { CashboxModule } from '../cashbox/cashbox.module';
import { DiscountsModule } from '../discounts/discounts.module';
import { LoyaltyModule } from '../loyalty/loyalty.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Shift,
      Sale,
      SaleItem,
      SalePayment,
      SaleReturn,
      SaleReturnItem,
      Cashbox,
      ProductVariant,
      Product,
      Customer,
    ]),
    InventoryModule,
    CashboxModule,
    DiscountsModule,
    LoyaltyModule,
  ],
  providers: [ShiftsService, SalesService, SaleReturnsService],
  controllers: [ShiftsController, SalesController],
  exports: [ShiftsService, SalesService],
})
export class SalesModule {}
