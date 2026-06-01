import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import { PosAuthService } from './services/pos-auth.service';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentTenantId, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { AuthUser } from '../../common/types/auth-user.type';
import { PairDeviceDto, PosElevateDto, PosPinLoginDto, PosUsersDto } from './dto/pos.dto';

@ApiTags('auth/pos')
@Controller()
export class PosAuthController {
  constructor(private readonly posAuth: PosAuthService) {}

  private ctxFromReq(req: Request & { id?: string }) {
    return {
      ip: (req.ip ?? null) as string | null,
      userAgent: (req.headers['user-agent'] ?? null) as string | null,
      requestId: req.id ?? null,
    };
  }

  // ─── Device management (authed, manager+) ────────────────────────
  @ApiBearerAuth('access-token')
  @Post('devices/pair')
  @ApiOperation({ summary: 'POS qurilmasini biriktirish (device_token qaytaradi)' })
  @Permissions('device.manage')
  async pair(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: PairDeviceDto,
  ) {
    return this.posAuth.pairDevice({
      tenantId,
      branchId: dto.branchId,
      name: dto.name,
      deviceFingerprint: dto.deviceFingerprint,
      pairedById: user.userId,
    });
  }

  @ApiBearerAuth('access-token')
  @Get('devices')
  @Permissions('device.manage')
  list(@CurrentTenantId() tenantId: string, @Query('branchId') branchId?: string) {
    return this.posAuth.listDevices(tenantId, branchId);
  }

  @ApiBearerAuth('access-token')
  @Delete('devices/:id')
  @HttpCode(204)
  @Permissions('device.manage')
  async revoke(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidPipe) id: string,
  ): Promise<void> {
    await this.posAuth.revokeDevice(tenantId, id, user.userId);
  }

  // ─── POS PIN login (public, device_token bilan) ──────────────────
  @Public()
  @Post('auth/pos/users')
  @HttpCode(200)
  @ApiOperation({ summary: "Filial kassirlari ro'yxati (device_token)" })
  posUsers(@Body() dto: PosUsersDto) {
    return this.posAuth.listCashiers(dto.deviceToken);
  }

  @Public()
  @Post('auth/pos/pin-login')
  @HttpCode(200)
  @ApiOperation({ summary: 'PIN bilan kirish (pos_pin sessiya)' })
  pinLogin(@Body() dto: PosPinLoginDto, @Req() req: Request & { id?: string }) {
    return this.posAuth.pinLogin(dto.deviceToken, dto.userId, dto.pin, this.ctxFromReq(req));
  }

  @ApiBearerAuth('access-token')
  @Post('auth/pos/elevate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Manager override (PIN bilan tasdiq)' })
  elevate(@CurrentTenantId() tenantId: string, @Body() dto: PosElevateDto) {
    return this.posAuth.elevate(
      tenantId,
      dto.managerUserId,
      dto.managerPin,
      dto.requiredPermission,
    );
  }
}
