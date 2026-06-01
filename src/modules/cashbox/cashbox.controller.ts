import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentTenantId, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { AuthUser } from '../../common/types/auth-user.type';
import { PaymentMethodsService } from './services/payment-methods.service';
import { CashboxesService } from './services/cashboxes.service';
import { CashMovementsService } from './services/cash-movements.service';
import {
  CreateCashboxDto,
  CreateCashMovementDto,
  CreateExpenseDto,
  CreateIncomeDto,
} from './dto/cashbox.dto';

@ApiTags('cashbox')
@ApiBearerAuth('access-token')
@Controller('cashbox')
export class CashboxController {
  constructor(
    private readonly paymentMethods: PaymentMethodsService,
    private readonly cashboxes: CashboxesService,
    private readonly cashMovements: CashMovementsService,
  ) {}

  @Get('payment-methods')
  @ApiOperation({ summary: "To'lov usullari" })
  @Permissions('cashbox.read')
  paymentMethodsList(@CurrentTenantId() tenantId: string) {
    return this.paymentMethods.list(tenantId);
  }

  @Get('cashboxes')
  @Permissions('cashbox.read')
  cashboxList(@CurrentTenantId() tenantId: string, @Query('branchId') branchId?: string) {
    return this.cashboxes.list(tenantId, branchId);
  }

  @Post('cashboxes')
  @Permissions('settings.manage')
  createCashbox(@CurrentTenantId() tenantId: string, @Body() dto: CreateCashboxDto) {
    return this.cashboxes.create(tenantId, dto);
  }

  @Post('expenses')
  @ApiOperation({ summary: 'Xarajat yozish (naqd → kassadan chiqim)' })
  @Permissions('expense.create')
  async createExpense(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateExpenseDto,
  ) {
    const cashbox = await this.cashboxes.findById(tenantId, dto.cashboxId);
    return this.cashMovements.createExpense({
      tenantId,
      branchId: cashbox.branchId,
      cashboxId: cashbox.id,
      shiftId: cashbox.currentShiftId,
      category: dto.category,
      amount: dto.amount,
      isCash: dto.isCash,
      note: dto.note,
      actorUserId: user.userId,
    });
  }

  @Post('incomes')
  @ApiOperation({ summary: "Qo'shimcha daromad (naqd → kassaga kirim)" })
  @Permissions('income.create')
  async createIncome(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateIncomeDto,
  ) {
    const cashbox = await this.cashboxes.findById(tenantId, dto.cashboxId);
    return this.cashMovements.createIncome({
      tenantId,
      branchId: cashbox.branchId,
      cashboxId: cashbox.id,
      shiftId: cashbox.currentShiftId,
      source: dto.source,
      amount: dto.amount,
      isCash: dto.isCash,
      note: dto.note,
      actorUserId: user.userId,
    });
  }

  @Post('movements')
  @ApiOperation({ summary: "Qo'lda kassa harakati (inkassatsiya va h.k.)" })
  @Permissions('cashbox.operate')
  async createMovement(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateCashMovementDto,
  ) {
    const cashbox = await this.cashboxes.findById(tenantId, dto.cashboxId);
    return this.cashMovements.record({
      tenantId,
      branchId: cashbox.branchId,
      cashboxId: cashbox.id,
      shiftId: cashbox.currentShiftId,
      direction: dto.direction,
      type: dto.direction === 'in' ? 'income' : 'collection',
      amount: dto.amount,
      note: dto.note,
      actorUserId: user.userId,
    });
  }
}
