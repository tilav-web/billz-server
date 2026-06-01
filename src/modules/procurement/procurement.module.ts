import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Supplier } from './entities/supplier.entity';
import { PurchaseOrder } from './entities/purchase-order.entity';
import { PurchaseOrderItem } from './entities/purchase-order-item.entity';
import { SupplierReturn } from './entities/supplier-return.entity';
import { SupplierReturnItem } from './entities/supplier-return-item.entity';
import { SupplierPayment } from './entities/supplier-payment.entity';
import { Warehouse } from '../inventory/entities/warehouse.entity';

import { SuppliersService } from './services/suppliers.service';
import { PurchaseOrdersService } from './services/purchase-orders.service';
import { SupplierReturnsService } from './services/supplier-returns.service';
import { SupplierPaymentsService } from './services/supplier-payments.service';
import { ProcurementController } from './procurement.controller';
import { InventoryModule } from '../inventory/inventory.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Supplier,
      PurchaseOrder,
      PurchaseOrderItem,
      SupplierReturn,
      SupplierReturnItem,
      SupplierPayment,
      Warehouse,
    ]),
    InventoryModule,
  ],
  providers: [
    SuppliersService,
    PurchaseOrdersService,
    SupplierReturnsService,
    SupplierPaymentsService,
  ],
  controllers: [ProcurementController],
  exports: [SuppliersService, PurchaseOrdersService],
})
export class ProcurementModule {}
