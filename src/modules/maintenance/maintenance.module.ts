import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { PhoneOtpCode } from '../auth/entities/phone-otp-code.entity';
import { Tenant } from '../tenants/entities/tenant.entity';
import { TenantSubscription } from '../tenants/entities/tenant-subscription.entity';
import { MaintenanceService } from './maintenance.service';

@Module({
  imports: [TypeOrmModule.forFeature([RefreshToken, PhoneOtpCode, Tenant, TenantSubscription])],
  providers: [MaintenanceService],
})
export class MaintenanceModule {}
