import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * JwtAuthGuard tomonidan e'tiborga olinmaydigan endpointlarni belgilash.
 * Misol: `/health`, `/auth/login`, `/api/public/v1/leads`.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
