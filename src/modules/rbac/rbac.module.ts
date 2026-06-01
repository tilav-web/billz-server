import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Permission } from './entities/permission.entity';
import { Role } from './entities/role.entity';
import { UserPermissionOverride } from './entities/user-permission-override.entity';
import { UserBranch } from '../users/entities/user-branch.entity';
import { TenantUser } from '../users/entities/tenant-user.entity';
import { PermissionResolverService } from './permission-resolver.service';
import { RolesService } from './roles.service';
import { RolesController } from './roles.controller';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([Permission, Role, UserPermissionOverride, UserBranch, TenantUser]),
  ],
  providers: [PermissionResolverService, RolesService],
  controllers: [RolesController],
  exports: [PermissionResolverService, RolesService, TypeOrmModule],
})
export class RbacModule {}
