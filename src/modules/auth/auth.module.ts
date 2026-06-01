import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';

import { RefreshToken } from './entities/refresh-token.entity';
import { Device } from './entities/device.entity';
import { PhoneOtpCode } from './entities/phone-otp-code.entity';
import { LoginAttempt } from './entities/login-attempt.entity';
import { User } from '../users/entities/user.entity';
import { UserCredentials } from '../users/entities/user-credentials.entity';
import { TenantUser } from '../users/entities/tenant-user.entity';
import { TokenService } from './services/token.service';
import { OtpService } from './services/otp.service';
import { AuthService } from './services/auth.service';
import { PosAuthService } from './services/pos-auth.service';
import { AuthController } from './auth.controller';
import { PosAuthController } from './pos-auth.controller';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PermissionsGuard } from './guards/permissions.guard';
import { TenantsModule } from '../tenants/tenants.module';
import { UsersModule } from '../users/users.module';
import { BranchesModule } from '../branches/branches.module';

@Module({
  imports: [
    JwtModule.register({}),
    TypeOrmModule.forFeature([
      RefreshToken,
      Device,
      PhoneOtpCode,
      LoginAttempt,
      User,
      UserCredentials,
      TenantUser,
    ]),
    TenantsModule,
    UsersModule,
    BranchesModule,
  ],
  providers: [
    TokenService,
    OtpService,
    AuthService,
    PosAuthService,
    JwtAuthGuard,
    PermissionsGuard,
  ],
  controllers: [AuthController, PosAuthController],
  exports: [TokenService, OtpService, AuthService, JwtAuthGuard, PermissionsGuard, JwtModule],
})
export class AuthModule {}
