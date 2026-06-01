import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'permissions';
export const ANY_PERMISSIONS_KEY = 'anyPermissions';
export const ROLES_KEY = 'roles';
export const PLATFORM_ONLY_KEY = 'platformOnly';
export const PLATFORM_ROLE_KEY = 'platformRole';
export const SKIP_TENANT_KEY = 'skipTenant';

/** Barcha berilgan permissionlar bo'lishi shart (AND). */
export const Permissions = (...perms: string[]) => SetMetadata(PERMISSIONS_KEY, perms);

/** Berilgan permissionlardan kamida bittasi (OR). */
export const AnyPermission = (...perms: string[]) => SetMetadata(ANY_PERMISSIONS_KEY, perms);

/** Faqat ushbu rollar (rol nomi bo'yicha). */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

/** Faqat platform_staff=true userlar. */
export const PlatformOnly = () => SetMetadata(PLATFORM_ONLY_KEY, true);

/** Faqat aniq platforma rollari. */
export const PlatformRole = (...roles: string[]) => SetMetadata(PLATFORM_ROLE_KEY, roles);

/** Tenant context tekshiruvini chetlab o'tish. */
export const SkipTenant = () => SetMetadata(SKIP_TENANT_KEY, true);
