import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';

import {
  ANY_PERMISSIONS_KEY,
  PERMISSIONS_KEY,
  PLATFORM_ONLY_KEY,
  PLATFORM_ROLE_KEY,
  ROLES_KEY,
} from '../../../common/decorators/permissions.decorator';
import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator';
import { AuthUser } from '../../../common/types/auth-user.type';
import { PermissionResolverService } from '../../rbac/permission-resolver.service';
import { TenantUser } from '../../users/entities/tenant-user.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly resolver: PermissionResolverService,
    @InjectRepository(TenantUser) private readonly tuRepo: Repository<TenantUser>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const user = req.user;
    if (!user) {
      // JwtAuthGuard hali ishlamagan bo'lsa, bu yerda 401 emas, false qaytaramiz.
      return false;
    }

    const required = this.reflector.getAllAndOverride<string[] | undefined>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const requiredAny = this.reflector.getAllAndOverride<string[] | undefined>(
      ANY_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    const requiredRoles = this.reflector.getAllAndOverride<string[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const platformOnly = this.reflector.getAllAndOverride<boolean | undefined>(PLATFORM_ONLY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const platformRoles = this.reflector.getAllAndOverride<string[] | undefined>(
      PLATFORM_ROLE_KEY,
      [context.getHandler(), context.getClass()],
    );

    const noChecks =
      !required?.length &&
      !requiredAny?.length &&
      !requiredRoles?.length &&
      !platformOnly &&
      !platformRoles?.length;
    if (noChecks) return true;

    // Platform-only
    if (platformOnly && !user.isPlatformStaff) {
      throw new ForbiddenException({ code: 'PLATFORM_ONLY', message: 'Faqat platforma xodimlari' });
    }
    if (platformRoles?.length) {
      if (
        !user.isPlatformStaff ||
        !user.platformRole ||
        !platformRoles.includes(user.platformRole)
      ) {
        throw new ForbiddenException({
          code: 'PLATFORM_ROLE_REQUIRED',
          message: "Yetarli platforma roli yo'q",
        });
      }
      return true;
    }

    // Platform endpoint: barcha kerakli permissionlar 'platform.' bilan boshlansa,
    // tenant kontekstsiz, platforma rolidan tekshiramiz.
    const allRequired = [...(required ?? []), ...(requiredAny ?? [])];
    const isPlatformEndpoint =
      platformOnly === true ||
      (allRequired.length > 0 && allRequired.every((p) => p.startsWith('platform.')));
    if (isPlatformEndpoint) {
      if (!user.isPlatformStaff) {
        throw new ForbiddenException({
          code: 'PLATFORM_ONLY',
          message: 'Faqat platforma xodimlari',
        });
      }
      const platformPerms = await this.resolver.computePlatformPermissions(user.platformRole);
      if (required?.length && !required.every((p) => platformPerms.has(p))) {
        throw new ForbiddenException({
          code: 'PERMISSION_DENIED',
          message: "Yetarli platforma huquqi yo'q",
          details: { required },
        });
      }
      if (requiredAny?.length && !requiredAny.some((p) => platformPerms.has(p))) {
        throw new ForbiddenException({
          code: 'PERMISSION_DENIED',
          message: "Yetarli platforma huquqi yo'q",
          details: { requiredAny },
        });
      }
      return true;
    }

    // Tenant context tekshiruvi (oddiy endpointlar uchun)
    if (!user.tenantUserId) {
      // Platform staff bo'lsa, tenant ichidagi endpointga kira oladimi?
      if (user.isPlatformStaff) {
        // Support roli "access" permission bilan tenant ichida ko'rishi mumkin (faqat o'qish).
        // Bu yerda biz qattiq blocklamasak ham bo'ladi, lekin guard pipeline-ga loyiq.
        // Hozircha — agar tenantUserId yo'q bo'lsa, oddiy tenant resurs uchun rad etamiz.
      }
      throw new ForbiddenException({
        code: 'TENANT_REQUIRED',
        message: 'Active tenant tanlanmagan',
      });
    }

    // Effective permissionlarni hisoblash (kechiktirilgan)
    if (!user.effective) {
      const tu = await this.tuRepo.findOne({
        where: { id: user.tenantUserId },
        relations: ['role'],
      });
      if (!tu || !tu.isActive) {
        throw new ForbiddenException({
          code: 'MEMBERSHIP_INACTIVE',
          message: "Tenant a'zoligi faol emas",
        });
      }
      user.effective = await this.resolver.compute({
        tenantUser: tu,
        isPlatformStaff: user.isPlatformStaff,
        platformRole: user.platformRole,
      });
    }
    const eff = user.effective;

    // Role check
    if (requiredRoles?.length && !requiredRoles.includes(eff.role)) {
      throw new ForbiddenException({
        code: 'ROLE_REQUIRED',
        message: `Kerakli rol: ${requiredRoles.join(' yoki ')}`,
      });
    }

    // AND permissions
    if (required?.length && !this.resolver.hasAllPermissions(eff, required)) {
      throw new ForbiddenException({
        code: 'PERMISSION_DENIED',
        message: "Yetarli huquq yo'q",
        details: { required },
      });
    }

    // OR permissions
    if (requiredAny?.length && !this.resolver.hasAnyPermission(eff, requiredAny)) {
      throw new ForbiddenException({
        code: 'PERMISSION_DENIED',
        message: "Yetarli huquq yo'q",
        details: { requiredAny },
      });
    }

    return true;
  }
}
