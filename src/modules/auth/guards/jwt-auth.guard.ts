import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Request } from 'express';

import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator';
import { AccessTokenPayload, AuthUser } from '../../../common/types/auth-user.type';
import { JwtConfig } from '../../../config/jwt.config';
import { User } from '../../users/entities/user.entity';
import { CacheService } from '../../../infrastructure/cache/cache.service';

const STATUS_CACHE_TTL = 60; // soniya

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    private readonly cache: CacheService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = this.extractToken(req);
    if (!token) {
      throw new UnauthorizedException({ code: 'NO_TOKEN', message: 'Authorization token kerak' });
    }

    const jwtCfg = this.config.getOrThrow<JwtConfig>('jwt');
    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token, {
        secret: jwtCfg.accessSecret,
      });
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_TOKEN',
        message: "Token noto'g'ri yoki muddati o'tgan",
      });
    }

    if (payload.type !== 'access') {
      throw new UnauthorizedException({
        code: 'INVALID_TOKEN_TYPE',
        message: "Token turi noto'g'ri",
      });
    }

    // Bloklangan/o'chirilgan user tekshiruvi (60s Redis cache — har so'rovda DB-ni urmaymiz)
    const status = await this.getUserStatus(payload.sub);
    if (status !== 'active') {
      throw new UnauthorizedException({
        code: 'USER_INACTIVE',
        message: 'Foydalanuvchi faol emas',
      });
    }

    const branchHeader = req.headers['x-branch-id'];
    const branchOverride =
      typeof branchHeader === 'string' && branchHeader.length > 0 ? branchHeader : null;

    req.user = {
      userId: payload.sub,
      tenantId: payload.tenant_id,
      branchId: branchOverride ?? payload.branch_id,
      tenantUserId: payload.tenant_user_id,
      role: payload.role,
      isPlatformStaff: payload.is_platform_staff,
      platformRole: payload.platform_role,
      mustChangePassword: payload.must_change_password,
      twoFactorPassed: payload.two_factor_passed,
      sessionType: payload.session_type,
      deviceId: payload.device_id,
      jti: payload.jti,
    };

    return true;
  }

  private async getUserStatus(userId: string): Promise<string> {
    const cacheKey = `user-status:${userId}`;
    const cached = await this.cache.get<string>(cacheKey);
    if (cached) return cached;
    const user = await this.userRepo.findOne({ where: { id: userId }, select: ['id', 'status'] });
    const status = user?.status ?? 'deleted';
    await this.cache.set(cacheKey, status, STATUS_CACHE_TTL);
    return status;
  }

  private extractToken(req: Request): string | null {
    const header = req.headers.authorization;
    if (!header) return null;
    const [type, token] = header.split(' ');
    if (type !== 'Bearer' || !token) return null;
    return token;
  }
}
