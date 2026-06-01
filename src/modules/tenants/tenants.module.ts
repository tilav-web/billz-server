import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Tenant } from './entities/tenant.entity';
import { TenantSubscription } from './entities/tenant-subscription.entity';
import { TenantSettings } from './entities/tenant-settings.entity';
import { Branch } from '../branches/entities/branch.entity';
import { TenantUser } from '../users/entities/tenant-user.entity';
import { User } from '../users/entities/user.entity';
import { TenantsService } from './tenants.service';
import { TenantsController } from './tenants.controller';
import { RbacModule } from '../rbac/rbac.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Tenant,
      TenantSubscription,
      TenantSettings,
      Branch,
      TenantUser,
      User,
    ]),
    forwardRef(() => RbacModule),
  ],
  providers: [TenantsService],
  controllers: [TenantsController],
  exports: [TenantsService, TypeOrmModule],
})
export class TenantsModule {}
