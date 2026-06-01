import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentTenantId, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { AuthUser } from '../../common/types/auth-user.type';
import { ShiftsService } from './services/shifts.service';
import { CloseShiftDto, OpenShiftDto } from './dto/sales.dto';

@ApiTags('shifts')
@ApiBearerAuth('access-token')
@Controller('shifts')
export class ShiftsController {
  constructor(private readonly shifts: ShiftsService) {}

  @Post('open')
  @ApiOperation({ summary: 'Smena ochish' })
  @Permissions('shift.open')
  open(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: OpenShiftDto,
  ) {
    return this.shifts.open(tenantId, {
      cashboxId: dto.cashboxId,
      openingCash: dto.openingCash ?? 0,
      cashierUserId: user.userId,
    });
  }

  @Get('current')
  @ApiOperation({ summary: "Joriy ochiq smena (kassir bo'yicha)" })
  @Permissions('shift.open')
  current(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Query('cashboxId') cashboxId?: string,
  ) {
    if (cashboxId) {
      return this.shifts.getCurrentForCashbox(tenantId, cashboxId);
    }
    return this.shifts.getCurrentForCashier(tenantId, user.userId);
  }

  @Get(':id')
  @Permissions('shift.open')
  detail(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.shifts.getById(tenantId, id);
  }

  @Get(':id/z-report')
  @ApiOperation({ summary: 'Z-report (smena hisoboti)' })
  @Permissions('shift.close')
  zReport(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.shifts.getZReport(tenantId, id);
  }

  @Post(':id/close')
  @ApiOperation({ summary: 'Smena yopish (Z-report bilan)' })
  @Permissions('shift.close')
  close(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: CloseShiftDto,
  ) {
    return this.shifts.close(tenantId, id, { countedCash: dto.countedCash, note: dto.note });
  }
}
