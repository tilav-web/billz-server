import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';

import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator';
import { ALLOW_PASSWORD_CHANGE_KEY } from '../../../common/decorators/allow-password-change.decorator';
import { AuthUser } from '../../../common/types/auth-user.type';

/**
 * must_change_password=true bo'lsa, faqat @AllowWhenPasswordChangeRequired() bilan belgilangan
 * endpointlar ishlaydi (change-password, logout, profil). Qolganlari 403.
 */
@Injectable()
export class MustChangePasswordGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const user = req.user;
    if (!user || !user.mustChangePassword) return true;

    const allowed = this.reflector.getAllAndOverride<boolean>(ALLOW_PASSWORD_CHANGE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (allowed) return true;

    throw new ForbiddenException({
      code: 'PASSWORD_CHANGE_REQUIRED',
      message: "Avval parolni o'zgartiring",
    });
  }
}
