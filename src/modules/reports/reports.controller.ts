import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';

import { CurrentTenantId, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { AuthUser } from '../../common/types/auth-user.type';
import { resolveBranchFilter } from '../../common/utils/branch-scope.util';
import { ReportsService } from './services/reports.service';
import { ReportsExportService } from './services/reports-export.service';
import { ShiftsService } from '../sales/services/shifts.service';
import {
  DateRangeQueryDto,
  InventoryReportQueryDto,
  SalesReportQueryDto,
  TopQueryDto,
} from './dto/reports.dto';

@ApiTags('reports')
@ApiBearerAuth('access-token')
@Controller('reports')
export class ReportsController {
  constructor(
    private readonly reports: ReportsService,
    private readonly exporter: ReportsExportService,
    private readonly shifts: ShiftsService,
  ) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Dashboard KPI (bugun, oy, mijozlar)' })
  @Permissions('report.sales')
  dashboard(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Query('branchId') branchId?: string,
  ) {
    return this.reports.dashboard(tenantId, resolveBranchFilter(user, branchId));
  }

  @Get('sales')
  @ApiOperation({ summary: 'Sotuv hisoboti (groupBy)' })
  @Permissions('report.sales')
  sales(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Query() query: SalesReportQueryDto,
  ) {
    return this.reports.salesReport(tenantId, query.groupBy ?? 'day', {
      from: query.from,
      to: query.to,
      branchIds: resolveBranchFilter(user, query.branchId),
    });
  }

  @Get('sales/hourly')
  @ApiOperation({ summary: "Soatlar bo'yicha sotuv dinamikasi" })
  @Permissions('report.sales')
  hourly(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Query() query: DateRangeQueryDto,
  ) {
    return this.reports.hourlyDynamics(tenantId, {
      from: query.from,
      to: query.to,
      branchIds: resolveBranchFilter(user, query.branchId),
    });
  }

  @Get('products/abc')
  @ApiOperation({ summary: 'ABC tahlil (mahsulotlar)' })
  @Permissions('report.sales')
  abc(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Query() query: DateRangeQueryDto,
  ) {
    return this.reports.abcAnalysis(tenantId, {
      from: query.from,
      to: query.to,
      branchIds: resolveBranchFilter(user, query.branchId),
    });
  }

  @Get('inventory/value')
  @ApiOperation({ summary: "Qoldiq qiymati (tan narx bo'yicha)" })
  @Permissions('report.inventory')
  inventoryValue(@CurrentTenantId() tenantId: string, @Query() query: InventoryReportQueryDto) {
    return this.reports.inventoryValue(tenantId, query.warehouseId);
  }

  @Get('inventory/low-stock')
  @ApiOperation({ summary: 'Tugayotgan mahsulotlar' })
  @Permissions('report.inventory')
  lowStock(@CurrentTenantId() tenantId: string, @Query() query: InventoryReportQueryDto) {
    return this.reports.lowStock(tenantId, query.warehouseId);
  }

  @Get('customers/top')
  @ApiOperation({ summary: 'Mijozlar reytingi' })
  @Permissions('report.customer')
  topCustomers(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Query() query: TopQueryDto,
  ) {
    return this.reports.topCustomers(
      tenantId,
      { from: query.from, to: query.to, branchIds: resolveBranchFilter(user, query.branchId) },
      query.limit ?? 20,
    );
  }

  @Get('shifts/:id/x-report')
  @ApiOperation({ summary: 'X-report (joriy/ochiq smena holati)' })
  @Permissions('report.sales')
  xReport(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.shifts.getZReport(tenantId, id);
  }

  @Get('export/sales')
  @ApiOperation({ summary: 'Sotuv hisobotini XLSX eksport' })
  @Permissions('report.export')
  async exportSales(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Query() query: SalesReportQueryDto,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.exporter.exportSalesXlsx(
      tenantId,
      query.groupBy ?? 'day',
      {
        from: query.from,
        to: query.to,
        branchIds: resolveBranchFilter(user, query.branchId),
      },
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }
}
