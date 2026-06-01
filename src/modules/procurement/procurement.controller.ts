import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentTenantId, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { AuthUser } from '../../common/types/auth-user.type';
import { SuppliersService } from './services/suppliers.service';
import { PurchaseOrdersService } from './services/purchase-orders.service';
import { SupplierReturnsService } from './services/supplier-returns.service';
import { SupplierPaymentsService } from './services/supplier-payments.service';
import {
  CreatePurchaseDto,
  CreateSupplierDto,
  CreateSupplierPaymentDto,
  CreateSupplierReturnDto,
  UpdateSupplierDto,
} from './dto/procurement.dto';

@ApiTags('procurement')
@ApiBearerAuth('access-token')
@Controller('procurement')
export class ProcurementController {
  constructor(
    private readonly suppliers: SuppliersService,
    private readonly purchases: PurchaseOrdersService,
    private readonly returns: SupplierReturnsService,
    private readonly payments: SupplierPaymentsService,
  ) {}

  // ─── Suppliers ───────────────────────────────────────────────────
  @Get('suppliers')
  @Permissions('supplier.read')
  listSuppliers(@CurrentTenantId() tenantId: string, @Query('search') search?: string) {
    return this.suppliers.list(tenantId, search);
  }

  @Get('suppliers/:id')
  @Permissions('supplier.read')
  supplierDetail(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.suppliers.findById(tenantId, id);
  }

  @Post('suppliers')
  @Permissions('supplier.create')
  createSupplier(@CurrentTenantId() tenantId: string, @Body() dto: CreateSupplierDto) {
    return this.suppliers.create(tenantId, dto);
  }

  @Patch('suppliers/:id')
  @Permissions('supplier.update')
  updateSupplier(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateSupplierDto,
  ) {
    return this.suppliers.update(tenantId, id, dto);
  }

  @Get('suppliers/:id/payments')
  @Permissions('supplier.read')
  supplierPayments(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.payments.list(tenantId, id);
  }

  @Post('suppliers/:id/payments')
  @ApiOperation({ summary: "Ta'minotchiga to'lov" })
  @Permissions('supplier_payment.create')
  createPayment(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: CreateSupplierPaymentDto,
  ) {
    return this.payments.create(tenantId, {
      supplierId: id,
      direction: dto.direction,
      amount: dto.amount,
      method: dto.method,
      note: dto.note,
      actorUserId: user.userId,
    });
  }

  // ─── Purchase orders ─────────────────────────────────────────────
  @Get('purchases')
  @Permissions('purchase.read')
  listPurchases(@CurrentTenantId() tenantId: string) {
    return this.purchases.list(tenantId);
  }

  @Get('purchases/:id')
  @Permissions('purchase.read')
  purchaseDetail(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.purchases.findById(tenantId, id);
  }

  @Post('purchases')
  @ApiOperation({ summary: 'Kirim hujjati yaratish (draft)' })
  @Permissions('purchase.create')
  createPurchase(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreatePurchaseDto,
  ) {
    return this.purchases.create(tenantId, {
      supplierId: dto.supplierId,
      warehouseId: dto.warehouseId,
      paymentMode: dto.paymentMode,
      paidAmount: dto.paidAmount,
      note: dto.note,
      actorUserId: user.userId,
      items: dto.items,
    });
  }

  @Post('purchases/:id/confirm')
  @ApiOperation({ summary: 'Kirimni tasdiqlash (qoldiq + tan narx + qarz)' })
  @Permissions('purchase.approve')
  confirmPurchase(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.purchases.confirm(tenantId, id, user.userId);
  }

  @Post('purchases/:id/cancel')
  @Permissions('purchase.create')
  cancelPurchase(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.purchases.cancel(tenantId, id);
  }

  // ─── Supplier returns ────────────────────────────────────────────
  @Get('returns/:id')
  @Permissions('purchase.read')
  returnDetail(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.returns.findById(tenantId, id);
  }

  @Post('returns')
  @ApiOperation({ summary: "Ta'minotchiga qaytarish" })
  @Permissions('purchase.create')
  createReturn(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSupplierReturnDto,
  ) {
    return this.returns.create(tenantId, {
      supplierId: dto.supplierId,
      warehouseId: dto.warehouseId,
      note: dto.note,
      actorUserId: user.userId,
      items: dto.items,
    });
  }
}
