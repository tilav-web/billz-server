import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentTenantId, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { AuthUser } from '../../common/types/auth-user.type';
import { assertBranchAllowed, branchScopeOf } from '../../common/utils/branch-scope.util';
import { WarehousesService } from './services/warehouses.service';
import { StockService } from './services/stock.service';
import { TransfersService } from './services/transfers.service';
import { StocktakingsService } from './services/stocktakings.service';
import { WriteOffsService } from './services/write-offs.service';
import {
  CountStocktakingDto,
  CreateTransferDto,
  CreateWarehouseDto,
  CreateWriteOffDto,
  SetLowStockThresholdDto,
  StartStocktakingDto,
  StockQueryDto,
} from './dto/inventory.dto';

@ApiTags('inventory')
@ApiBearerAuth('access-token')
@Controller('inventory')
export class InventoryController {
  constructor(
    private readonly warehouses: WarehousesService,
    private readonly stock: StockService,
    private readonly transfers: TransfersService,
    private readonly stocktakings: StocktakingsService,
    private readonly writeOffs: WriteOffsService,
  ) {}

  /** Ombor user ko'ra oladigan filialga tegishliligini tekshiradi. */
  private async assertWarehouseBranch(
    user: AuthUser,
    tenantId: string,
    warehouseId: string,
  ): Promise<void> {
    if (branchScopeOf(user).seesAll) return;
    const w = await this.warehouses.findById(tenantId, warehouseId);
    assertBranchAllowed(user, w.branchId);
  }

  // ─── Warehouses ──────────────────────────────────────────────────
  @Get('warehouses')
  @ApiOperation({ summary: "Omborlar ro'yxati" })
  @Permissions('stock.read')
  listWarehouses(@CurrentTenantId() tenantId: string, @Query('branchId') branchId?: string) {
    return this.warehouses.list(tenantId, branchId);
  }

  @Post('warehouses')
  @ApiOperation({ summary: 'Ombor yaratish' })
  @Permissions('settings.manage')
  createWarehouse(@CurrentTenantId() tenantId: string, @Body() dto: CreateWarehouseDto) {
    return this.warehouses.create(tenantId, dto);
  }

  // ─── Stock ───────────────────────────────────────────────────────
  @Get('stock')
  @ApiOperation({ summary: 'Qoldiqlar (filter: warehouse, variant, low-stock)' })
  @Permissions('stock.read')
  async stockList(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Query() query: StockQueryDto,
  ) {
    if (query.variantId) {
      const rows = await this.stock.getStockForVariant(tenantId, query.variantId);
      const scope = branchScopeOf(user);
      let visible = rows;
      if (!scope.seesAll) {
        const allowedWh = await this.warehouses.listIdsForBranches(tenantId, scope.branchIds);
        const allowed = new Set(allowedWh);
        visible = rows.filter((r) => allowed.has(r.warehouseId));
      }
      return {
        items: visible,
        pagination: { page: 1, limit: visible.length, total: visible.length, totalPages: 1 },
      };
    }
    if (!query.warehouseId) {
      return { items: [], pagination: { page: 1, limit: 0, total: 0, totalPages: 0 } };
    }
    await this.assertWarehouseBranch(user, tenantId, query.warehouseId);
    const res = await this.stock.getWarehouseStock(tenantId, query.warehouseId, {
      lowStockOnly:
        query.lowStockOnly === true || (query.lowStockOnly as unknown as string) === 'true',
      page: query.page ?? 1,
      limit: query.limit ?? 50,
    });
    return {
      items: res.items,
      pagination: {
        page: query.page ?? 1,
        limit: query.limit ?? 50,
        total: res.total,
        totalPages: Math.ceil(res.total / (query.limit ?? 50)),
      },
    };
  }

  @Post('stock/low-threshold')
  @ApiOperation({ summary: "Kam qoldiq chegarasini o'rnatish" })
  @Permissions('stock.adjust')
  async setThreshold(@CurrentTenantId() tenantId: string, @Body() dto: SetLowStockThresholdDto) {
    await this.stock.setLowStockThreshold(
      tenantId,
      dto.warehouseId,
      dto.variantId,
      dto.threshold ?? null,
    );
    return { message: "Chegara o'rnatildi" };
  }

  // ─── Transfers ───────────────────────────────────────────────────
  @Get('transfers')
  @Permissions('transfer.read')
  listTransfers(@CurrentTenantId() tenantId: string) {
    return this.transfers.list(tenantId);
  }

  @Get('transfers/:id')
  @Permissions('transfer.read')
  transferDetail(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.transfers.findById(tenantId, id);
  }

  @Post('transfers')
  @ApiOperation({ summary: "Filiallararo ko'chirish" })
  @Permissions('transfer.create')
  async createTransfer(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateTransferDto,
  ) {
    await this.assertWarehouseBranch(user, tenantId, dto.fromWarehouseId);
    await this.assertWarehouseBranch(user, tenantId, dto.toWarehouseId);
    return this.transfers.create(tenantId, {
      fromWarehouseId: dto.fromWarehouseId,
      toWarehouseId: dto.toWarehouseId,
      note: dto.note,
      actorUserId: user.userId,
      items: dto.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
    });
  }

  // ─── Stocktakings ────────────────────────────────────────────────
  @Get('stocktakings/:id')
  @Permissions('stocktake.read')
  stocktakingDetail(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.stocktakings.findById(tenantId, id);
  }

  @Post('stocktakings')
  @ApiOperation({ summary: 'Inventarizatsiya boshlash' })
  @Permissions('stocktake.conduct')
  async startStocktaking(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: StartStocktakingDto,
  ) {
    await this.assertWarehouseBranch(user, tenantId, dto.warehouseId);
    return this.stocktakings.start(tenantId, {
      warehouseId: dto.warehouseId,
      note: dto.note,
      actorUserId: user.userId,
    });
  }

  @Post('stocktakings/:id/items')
  @ApiOperation({ summary: 'Sanab kiritish' })
  @Permissions('stocktake.conduct')
  countItems(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: CountStocktakingDto,
  ) {
    return this.stocktakings.countItems(
      tenantId,
      id,
      dto.items.map((i) => ({ variantId: i.variantId, countedQuantity: i.countedQuantity })),
    );
  }

  @Post('stocktakings/:id/finalize')
  @ApiOperation({ summary: "Inventarizatsiyani yakunlash (farqlar movement bo'ladi)" })
  @Permissions('stocktake.finalize')
  finalizeStocktaking(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.stocktakings.finalize(tenantId, id, user.userId);
  }

  // ─── Write-offs ──────────────────────────────────────────────────
  @Get('write-offs')
  @Permissions('writeoff.create')
  listWriteOffs(@CurrentTenantId() tenantId: string) {
    return this.writeOffs.list(tenantId);
  }

  @Post('write-offs')
  @ApiOperation({ summary: 'Hisobdan chiqarish' })
  @Permissions('writeoff.create')
  async createWriteOff(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateWriteOffDto,
  ) {
    await this.assertWarehouseBranch(user, tenantId, dto.warehouseId);
    return this.writeOffs.create(tenantId, {
      warehouseId: dto.warehouseId,
      reason: dto.reason,
      note: dto.note,
      actorUserId: user.userId,
      items: dto.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
    });
  }
}
