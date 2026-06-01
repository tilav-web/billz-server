import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthUser } from '../types/auth-user.type';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const req = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
    if (!req.user) {
      throw new Error('CurrentUser dekoratori — JwtAuthGuard sizdan oldin ishlamagan');
    }
    return req.user;
  },
);

export const CurrentTenantId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const req = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
    const tenantId = req.user?.tenantId;
    if (!tenantId) {
      throw new Error('Active tenant tanlanmagan');
    }
    return tenantId;
  },
);
