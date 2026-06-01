import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Warehouse } from './entities/warehouse.entity';
import { Stock } from './entities/stock.entity';
import { StockMovement } from './entities/stock-movement.entity';
import { CostLayer } from './entities/cost-layer.entity';
import { StockTransfer } from './entities/stock-transfer.entity';
import { StockTransferItem } from './entities/stock-transfer-item.entity';
import { Stocktaking } from './entities/stocktaking.entity';
import { StocktakingItem } from './entities/stocktaking-item.entity';
import { WriteOff } from './entities/write-off.entity';
import { WriteOffItem } from './entities/write-off-item.entity';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import { TenantSettings } from '../tenants/entities/tenant-settings.entity';

import { CostEngineService } from './services/cost-engine.service';
import { StockService } from './services/stock.service';
import { WarehousesService } from './services/warehouses.service';
import { TransfersService } from './services/transfers.service';
import { StocktakingsService } from './services/stocktakings.service';
import { WriteOffsService } from './services/write-offs.service';
import { InventoryController } from './inventory.controller';
import { BranchCreatedListener } from './listeners/branch-created.listener';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Warehouse,
      Stock,
      StockMovement,
      CostLayer,
      StockTransfer,
      StockTransferItem,
      Stocktaking,
      StocktakingItem,
      WriteOff,
      WriteOffItem,
      ProductVariant,
      TenantSettings,
    ]),
  ],
  providers: [
    CostEngineService,
    StockService,
    WarehousesService,
    TransfersService,
    StocktakingsService,
    WriteOffsService,
    BranchCreatedListener,
  ],
  controllers: [InventoryController],
  exports: [StockService, WarehousesService, CostEngineService, TypeOrmModule],
})
export class InventoryModule {}
