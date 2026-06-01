import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { User } from './entities/user.entity';
import { UserCredentials } from './entities/user-credentials.entity';
import { TenantUser } from './entities/tenant-user.entity';
import { UserBranch } from './entities/user-branch.entity';
import { UserInvitation } from './entities/user-invitation.entity';
import { Branch } from '../branches/entities/branch.entity';
import { Role } from '../rbac/entities/role.entity';
import { UserPermissionOverride } from '../rbac/entities/user-permission-override.entity';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      UserCredentials,
      TenantUser,
      UserBranch,
      UserInvitation,
      Branch,
      Role,
      UserPermissionOverride,
    ]),
  ],
  providers: [UsersService],
  controllers: [UsersController],
  exports: [UsersService, TypeOrmModule],
})
export class UsersModule {}
