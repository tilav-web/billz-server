import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentTenantId, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { AuthUser } from '../../common/types/auth-user.type';
import { resolveBranchFilter } from '../../common/utils/branch-scope.util';
import { AuditService } from '../audit/audit.service';
import { SalesService } from './services/sales.service';
import { SaleReturnsService } from './services/sale-returns.service';
import {
  CalculateSaleDto,
  CreateSaleDto,
  CreateSaleReturnDto,
  ListSalesQueryDto,
} from './dto/sales.dto';

@ApiTags('sales')
@ApiBearerAuth('access-token')
@Controller('sales')
export class SalesController {
  constructor(
    private readonly sales: SalesService,
    private readonly returns: SaleReturnsService,
    private readonly audit: AuditService,
  ) {}

  @Post('calculate')
  @ApiOperation({ summary: "Chekni hisoblab ko'rish (preview, chegirma bilan)" })
  @Permissions('sale.create')
  calculate(@CurrentTenantId() tenantId: string, @Body() dto: CalculateSaleDto) {
    return this.sales.calculate(tenantId, dto.warehouseId, dto.items, dto.cartDiscount ?? 0, {
      customerId: dto.customerId ?? null,
      couponCode: dto.couponCode ?? null,
    });
  }

  @Post()
  @ApiOperation({ summary: "Sotuv yaratish (chek). Idempotency-Key header qo'llab-quvvatlanadi." })
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @Permissions('sale.create')
  create(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSaleDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.sales.create(tenantId, {
      shiftId: dto.shiftId,
      items: dto.items,
      payments: dto.payments,
      cartDiscount: dto.cartDiscount,
      couponCode: dto.couponCode ?? null,
      customerId: dto.customerId ?? null,
      note: dto.note,
      idempotencyKey: idempotencyKey ?? null,
      cashierUserId: user.userId,
    });
  }

  @Get()
  @ApiOperation({ summary: "Sotuvlar ro'yxati" })
  @Permissions('sale.read')
  async list(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Query() query: ListSalesQueryDto,
  ) {
    const res = await this.sales.list(tenantId, {
      branchIds: resolveBranchFilter(user, query.branchId),
      shiftId: query.shiftId,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });
    return {
      items: res.items,
      pagination: {
        page: query.page ?? 1,
        limit: query.limit ?? 20,
        total: res.total,
        totalPages: Math.ceil(res.total / (query.limit ?? 20)),
      },
    };
  }

  @Get(':id')
  @Permissions('sale.read')
  detail(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.sales.findById(tenantId, id);
  }

  @Post(':id/refund')
  @ApiOperation({ summary: "Qaytarish (to'liq yoki qisman)" })
  @Permissions('sale.refund')
  async refund(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: CreateSaleReturnDto,
  ) {
    const ret = await this.returns.create(tenantId, {
      originalSaleId: id,
      shiftId: dto.shiftId,
      items: dto.items,
      reason: dto.reason,
      refundMethodCode: dto.refundMethodCode,
      note: dto.note,
      cashierUserId: user.userId,
    });
    await this.audit.log({
      tenantId,
      actorUserId: user.userId,
      action: 'sale.refunded',
      targetType: 'sale',
      targetId: id,
      payload: { returnId: ret.id, total: ret.total, reason: dto.reason },
    });
    return ret;
  }
}
