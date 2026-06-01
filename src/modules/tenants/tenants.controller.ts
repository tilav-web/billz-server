import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { TenantsService } from './tenants.service';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { TransferOwnershipDto } from './dto/transfer-ownership.dto';
import { CurrentTenantId, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions, Roles } from '../../common/decorators/permissions.decorator';
import { AuthUser } from '../../common/types/auth-user.type';

@ApiTags('tenants')
@ApiBearerAuth('access-token')
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenants: TenantsService) {}

  @Get('me')
  @ApiOperation({ summary: "Joriy tenant ma'lumoti" })
  @Permissions('settings.read')
  async me(@CurrentTenantId() tenantId: string) {
    const tenant = await this.tenants.findById(tenantId);
    return {
      id: tenant.id,
      name: tenant.name,
      legalName: tenant.legalName,
      inn: tenant.inn,
      phone: tenant.phone,
      email: tenant.email,
      logoUrl: tenant.logoUrl,
      country: tenant.country,
      currency: tenant.currency,
      timezone: tenant.timezone,
      language: tenant.language,
      status: tenant.status,
      trialEndsAt: tenant.trialEndsAt,
      subscription: tenant.subscription
        ? {
            planCode: tenant.subscription.planCode,
            billingPeriod: tenant.subscription.billingPeriod,
            status: tenant.subscription.status,
            currentPeriodEnd: tenant.subscription.currentPeriodEnd,
          }
        : null,
    };
  }

  @Patch('me')
  @ApiOperation({ summary: 'Joriy tenantni tahrirlash (Owner/Admin)' })
  @Roles('owner', 'admin')
  @Permissions('settings.manage')
  async update(@CurrentTenantId() tenantId: string, @Body() dto: UpdateTenantDto) {
    const tenant = await this.tenants.updateTenant(tenantId, dto);
    return { id: tenant.id, name: tenant.name };
  }

  @Post('me/transfer-ownership')
  @ApiOperation({ summary: "Owner huquqlarini boshqa userga o'tkazish" })
  @Roles('owner')
  async transferOwnership(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: TransferOwnershipDto,
  ) {
    if (dto.newOwnerUserId === user.userId) {
      return { message: 'Allaqachon owner siz' };
    }
    await this.tenants.transferOwnership(tenantId, dto.newOwnerUserId);
    return { message: "Owner muvaffaqiyatli o'zgartirildi" };
  }
}
