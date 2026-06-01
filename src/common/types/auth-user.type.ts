import { EffectivePermissionsResult } from '../../modules/rbac/permission-resolver.service';

/**
 * Request-da JWT-dan ajratib olingan + effective permissions hisoblangan user holati.
 * req.user sifatida saqlanadi.
 */
export interface AuthUser {
  userId: string;
  tenantId: string | null;
  branchId: string | null;
  tenantUserId: string | null;
  role: string | null;
  isPlatformStaff: boolean;
  platformRole: string | null;
  mustChangePassword: boolean;
  twoFactorPassed: boolean;
  sessionType: 'web' | 'mobile' | 'pos_pin';
  deviceId: string | null;
  jti: string;

  // Computed at request time (PermissionsGuard ham foydalanadi)
  effective?: EffectivePermissionsResult;
}

/**
 * JWT-dagi access token payloadi (qisqartirilgan).
 */
export interface AccessTokenPayload {
  sub: string; // userId
  type: 'access';
  tenant_id: string | null;
  branch_id: string | null;
  tenant_user_id: string | null;
  role: string | null;
  is_platform_staff: boolean;
  platform_role: string | null;
  must_change_password: boolean;
  two_factor_passed: boolean;
  session_type: 'web' | 'mobile' | 'pos_pin';
  device_id: string | null;
  jti: string;
  iat?: number;
  exp?: number;
}

export interface RefreshTokenPayload {
  sub: string;
  type: 'refresh';
  session_id: string;
  jti: string;
  iat?: number;
  exp?: number;
}

export interface ResetTokenPayload {
  sub: string;
  type: 'password_reset';
  jti: string;
  iat?: number;
  exp?: number;
}

export interface TwoFactorTokenPayload {
  sub: string;
  type: 'two_factor';
  jti: string;
  iat?: number;
  exp?: number;
}
