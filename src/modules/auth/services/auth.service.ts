import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { User } from '../../users/entities/user.entity';
import { UserCredentials } from '../../users/entities/user-credentials.entity';
import { TenantUser } from '../../users/entities/tenant-user.entity';
import { Role } from '../../rbac/entities/role.entity';
import { LoginAttempt, LoginFailureReason } from '../entities/login-attempt.entity';
import { TokenService } from './token.service';
import { OtpService } from './otp.service';
import { CryptoService } from '../../../infrastructure/crypto/crypto.service';
import { SmsService } from '../../../infrastructure/sms/sms.service';
import { TenantsService } from '../../tenants/tenants.service';
import { UsersService } from '../../users/users.service';
import { AuditService } from '../../audit/audit.service';
import { ensureValidPhone, normalizePhone } from '../../../common/utils/phone.util';
import { addMillis } from '../../../common/utils/duration.util';

const MAX_FAILED_LOGINS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

export interface AuthContext {
  ip?: string | null;
  userAgent?: string | null;
  deviceName?: string | null;
  requestId?: string | null;
}

export interface LoginSuccess {
  twoFactorRequired: false;
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    fullName: string;
    phone: string;
    mustChangePassword: boolean;
    isPlatformStaff: boolean;
    platformRole: string | null;
  };
  memberships: Array<{ tenantId: string; tenantName: string; role: string }>;
  activeTenantId: string | null;
  activeBranchId: string | null;
}

export interface LoginTwoFactor {
  twoFactorRequired: true;
  twoFactorToken: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(UserCredentials) private readonly credRepo: Repository<UserCredentials>,
    @InjectRepository(TenantUser) private readonly tuRepo: Repository<TenantUser>,
    @InjectRepository(LoginAttempt) private readonly attemptRepo: Repository<LoginAttempt>,
    private readonly tokens: TokenService,
    private readonly otp: OtpService,
    private readonly crypto: CryptoService,
    private readonly sms: SmsService,
    private readonly tenants: TenantsService,
    private readonly users: UsersService,
    private readonly audit: AuditService,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Register company ────────────────────────────────────────────
  async registerCompany(input: {
    phone: string;
    fullName: string;
    password: string;
    email?: string | null;
    companyName: string;
  }): Promise<LoginSuccess> {
    const phone = ensureValidPhone(input.phone);
    const existing = await this.userRepo.findOne({ where: { phone } });
    if (existing) {
      throw new BadRequestException({
        code: 'PHONE_TAKEN',
        message: "Bu telefon allaqachon ro'yxatdan o'tgan",
      });
    }
    const user = await this.users.createUserWithPassword({
      phone,
      fullName: input.fullName,
      email: input.email ?? null,
      password: input.password,
      phoneVerified: false,
    });
    const { tenant, tenantUser, branch } = await this.tenants.createTenantWithOwner({
      name: input.companyName,
      ownerUserId: user.id,
      phone,
      email: input.email ?? null,
    });

    await this.audit.log({
      tenantId: tenant.id,
      actorUserId: user.id,
      actorLabel: user.fullName,
      action: 'tenant.created',
      targetType: 'tenant',
      targetId: tenant.id,
      targetLabel: tenant.name,
      payload: { source: 'self_register' },
    });

    return this.buildLoginSuccess(user, tenant.id, branch.id, tenantUser.id, {});
  }

  // ─── Login ───────────────────────────────────────────────────────
  async login(
    input: { phone: string; password: string; deviceName?: string },
    ctx: AuthContext,
  ): Promise<LoginSuccess | LoginTwoFactor> {
    const phone = ensureValidPhone(input.phone);
    const user = await this.userRepo.findOne({ where: { phone } });
    if (!user) {
      await this.recordAttempt(null, phone, false, 'not_found', ctx);
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: "Telefon yoki parol noto'g'ri",
      });
    }
    if (user.status !== 'active') {
      await this.recordAttempt(user.id, phone, false, 'user_blocked', ctx);
      throw new UnauthorizedException({
        code: 'USER_BLOCKED',
        message: 'Foydalanuvchi bloklangan',
      });
    }
    const cred = await this.credRepo.findOne({ where: { userId: user.id } });
    if (!cred || !cred.passwordHash) {
      await this.recordAttempt(user.id, phone, false, 'not_found', ctx);
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: "Telefon yoki parol noto'g'ri",
      });
    }
    if (cred.lockedUntil && cred.lockedUntil.getTime() > Date.now()) {
      await this.recordAttempt(user.id, phone, false, 'locked', ctx);
      throw new UnauthorizedException({
        code: 'ACCOUNT_LOCKED',
        message: "Akkaunt vaqtinchalik bloklangan. 15 daqiqadan keyin qayta urinib ko'ring",
      });
    }

    const valid = await this.crypto.verifyPassword(input.password, cred.passwordHash);
    if (!valid) {
      const newCount = cred.failedLoginCount + 1;
      const update: { failedLoginCount: number; lockedUntil?: Date | null } = {
        failedLoginCount: newCount,
      };
      if (newCount >= MAX_FAILED_LOGINS) {
        update.lockedUntil = addMillis(new Date(), LOCK_DURATION_MS);
        update.failedLoginCount = 0;
      }
      await this.credRepo.update(cred.id, update);
      await this.recordAttempt(user.id, phone, false, 'wrong_password', ctx);
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: "Telefon yoki parol noto'g'ri",
      });
    }

    // Reset failed counter
    if (cred.failedLoginCount !== 0 || cred.lockedUntil) {
      await this.credRepo.update(cred.id, { failedLoginCount: 0, lockedUntil: null });
    }

    // 2FA?
    if (cred.twoFactorEnabled) {
      const twoFactorToken = await this.tokens.signTwoFactorToken(user.id);
      await this.recordAttempt(user.id, phone, true, null, ctx);
      return { twoFactorRequired: true, twoFactorToken };
    }

    return this.completeLogin(user, ctx, { mustChangePassword: cred.mustChangePassword });
  }

  async verifyTwoFactor(
    twoFactorToken: string,
    _code: string,
    ctx: AuthContext,
  ): Promise<LoginSuccess> {
    const payload = await this.tokens.verifyTwoFactorToken(twoFactorToken);
    const user = await this.userRepo.findOne({ where: { id: payload.sub } });
    if (!user) {
      throw new UnauthorizedException({ code: 'USER_NOT_FOUND', message: 'User topilmadi' });
    }
    // TODO: TOTP code tekshiruvi (otplib bilan). Sprint 1 da yumshoq joriy etamiz.
    const cred = await this.credRepo.findOne({ where: { userId: user.id } });
    return this.completeLogin(user, ctx, { mustChangePassword: cred?.mustChangePassword ?? false });
  }

  // ─── Refresh ─────────────────────────────────────────────────────
  async refresh(refreshToken: string, _ctx: AuthContext): Promise<LoginSuccess> {
    const { user, newRefresh, newSession } = await this.tokens.rotateRefresh(refreshToken);
    const tenantId = newSession.tenantId;
    const branchId = newSession.branchId;
    let tenantUser: TenantUser | null = null;
    if (tenantId) {
      tenantUser = await this.tuRepo.findOne({
        where: { tenantId, userId: user.id },
        relations: ['role'],
      });
    }
    const accessToken = await this.tokens.signAccessToken({
      user,
      tenantUser: tenantUser ?? undefined,
      branchId,
      sessionType: newSession.sessionType,
      twoFactorPassed: true,
    });

    return {
      twoFactorRequired: false,
      accessToken,
      refreshToken: newRefresh,
      user: {
        id: user.id,
        fullName: user.fullName,
        phone: user.phone,
        mustChangePassword: false,
        isPlatformStaff: user.isPlatformStaff,
        platformRole: user.platformRole,
      },
      memberships: await this.listMembershipsFor(user.id),
      activeTenantId: tenantId,
      activeBranchId: branchId,
    };
  }

  // ─── Logout ──────────────────────────────────────────────────────
  async logout(refreshToken: string): Promise<void> {
    try {
      const lastDot = refreshToken.lastIndexOf('.');
      if (lastDot < 0) return;
      const jwtPart = refreshToken.substring(0, lastDot);
      const payload = JSON.parse(Buffer.from(jwtPart.split('.')[1], 'base64url').toString('utf8'));
      if (payload?.session_id) {
        await this.tokens.revokeSession(payload.session_id, 'logout');
      }
    } catch {
      // ignore — yumshoq logout
    }
  }

  async logoutAll(userId: string): Promise<void> {
    await this.tokens.revokeAllForUser(userId, 'logout_all');
  }

  // ─── Forgot password ─────────────────────────────────────────────
  async forgotPassword(phoneRaw: string, ctx: AuthContext): Promise<void> {
    const phone = normalizePhone(phoneRaw);
    if (!phone) return; // jim qaytamiz — phishing oldini olish
    const user = await this.userRepo.findOne({ where: { phone } });
    if (!user || user.status !== 'active') return;

    const code = await this.otp.issue(phone, 'password_reset', ctx.ip);
    await this.sms.sendOtp(phone, code);
    this.logger.log(`Forgot password OTP issued for ${phone} (dev: ${code})`);
  }

  async verifyForgotPassword(phoneRaw: string, code: string): Promise<{ resetToken: string }> {
    const phone = normalizePhone(phoneRaw);
    if (!phone) {
      throw new BadRequestException({ code: 'INVALID_PHONE', message: "Telefon noto'g'ri" });
    }
    const valid = await this.otp.verify(phone, code, 'password_reset');
    if (!valid) {
      throw new BadRequestException({
        code: 'INVALID_OTP',
        message: "Kod noto'g'ri yoki muddati o'tgan",
      });
    }
    const user = await this.userRepo.findOne({ where: { phone } });
    if (!user) {
      throw new BadRequestException({ code: 'USER_NOT_FOUND', message: 'User topilmadi' });
    }
    const resetToken = await this.tokens.signResetToken(user.id);
    return { resetToken };
  }

  async resetPassword(resetToken: string, newPassword: string, ctx: AuthContext): Promise<void> {
    const payload = await this.tokens.verifyResetToken(resetToken);
    const user = await this.userRepo.findOne({ where: { id: payload.sub } });
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User topilmadi' });
    }
    const cred = await this.credRepo.findOne({ where: { userId: user.id } });
    if (!cred) {
      throw new NotFoundException({
        code: 'CREDENTIALS_NOT_FOUND',
        message: 'Credentials topilmadi',
      });
    }
    const newHash = await this.crypto.hashPassword(newPassword);
    await this.credRepo.update(cred.id, {
      passwordHash: newHash,
      passwordChangedAt: new Date(),
      mustChangePassword: false,
      failedLoginCount: 0,
      lockedUntil: null,
    });
    await this.tokens.revokeAllForUser(user.id, 'password_reset');
    await this.audit.log({
      actorUserId: user.id,
      actorLabel: user.fullName,
      action: 'auth.password_reset',
      targetType: 'user',
      targetId: user.id,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      requestId: ctx.requestId,
    });
    await this.sms.sendPasswordChanged(user.phone);
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const cred = await this.credRepo.findOne({ where: { userId } });
    if (!cred || !cred.passwordHash) {
      throw new BadRequestException({ code: 'NO_CREDENTIALS', message: "Credentials yo'q" });
    }
    const valid = await this.crypto.verifyPassword(currentPassword, cred.passwordHash);
    if (!valid) {
      throw new UnauthorizedException({
        code: 'WRONG_PASSWORD',
        message: "Hozirgi parol noto'g'ri",
      });
    }
    const newHash = await this.crypto.hashPassword(newPassword);
    await this.credRepo.update(cred.id, {
      passwordHash: newHash,
      passwordChangedAt: new Date(),
      mustChangePassword: false,
    });
    await this.tokens.revokeAllForUser(userId, 'password_changed');
  }

  // ─── Switch tenant ───────────────────────────────────────────────
  async switchTenant(userId: string, tenantId: string, ctx: AuthContext): Promise<LoginSuccess> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();
    const tu = await this.tuRepo.findOne({
      where: { userId, tenantId, isActive: true },
      relations: ['role'],
    });
    if (!tu) {
      throw new UnauthorizedException({
        code: 'NOT_A_MEMBER',
        message: "Bu tenant a'zosi emassiz",
      });
    }
    return this.buildLoginSuccess(user, tenantId, null, tu.id, ctx);
  }

  // ─── Internal helpers ────────────────────────────────────────────
  private async completeLogin(
    user: User,
    ctx: AuthContext,
    opts: { mustChangePassword: boolean },
  ): Promise<LoginSuccess> {
    // Default tenant = oxirgi faol bo'lgan yoki birinchi mavjud a'zolik
    const tu = await this.tuRepo.findOne({
      where: { userId: user.id, isActive: true },
      relations: ['role'],
      order: { lastActiveAt: 'DESC', createdAt: 'ASC' },
    });
    const tenantId = tu?.tenantId ?? null;
    return this.buildLoginSuccess(
      user,
      tenantId,
      null,
      tu?.id ?? null,
      ctx,
      opts.mustChangePassword,
    );
  }

  private async buildLoginSuccess(
    user: User,
    tenantId: string | null,
    branchId: string | null,
    tenantUserId: string | null,
    ctx: AuthContext,
    mustChangePassword: boolean = false,
  ): Promise<LoginSuccess> {
    let tenantUser: (TenantUser & { role?: Role }) | undefined;
    let resolvedBranchId = branchId;
    if (tenantUserId) {
      const tu = await this.tuRepo.findOne({
        where: { id: tenantUserId },
        relations: ['role'],
      });
      if (tu) {
        tenantUser = tu;
        if (!resolvedBranchId) {
          const ubRows: Array<{ branch_id: string }> = await this.tuRepo.query(
            `SELECT branch_id FROM user_branches WHERE tenant_user_id = $1 AND is_default = true LIMIT 1`,
            [tu.id],
          );
          if (ubRows.length > 0) resolvedBranchId = ubRows[0].branch_id;
        }
      }
    }

    const issued = await this.tokens.issueSession(user, {
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      deviceName: ctx.deviceName,
      tenantId,
      branchId: resolvedBranchId,
      sessionType: 'web',
    });
    const accessToken = await this.tokens.signAccessToken({
      user,
      tenantUser,
      branchId: resolvedBranchId,
      sessionType: 'web',
      mustChangePassword,
      twoFactorPassed: true,
    });

    await this.userRepo.update(user.id, {
      lastLoginAt: new Date(),
      lastLoginIp: ctx.ip ?? null,
    });
    if (tenantUserId) {
      await this.tuRepo.update(tenantUserId, { lastActiveAt: new Date() });
    }

    return {
      twoFactorRequired: false,
      accessToken,
      refreshToken: issued.refreshToken,
      user: {
        id: user.id,
        fullName: user.fullName,
        phone: user.phone,
        mustChangePassword,
        isPlatformStaff: user.isPlatformStaff,
        platformRole: user.platformRole,
      },
      memberships: await this.listMembershipsFor(user.id),
      activeTenantId: tenantId,
      activeBranchId: resolvedBranchId,
    };
  }

  private async listMembershipsFor(
    userId: string,
  ): Promise<Array<{ tenantId: string; tenantName: string; role: string }>> {
    const rows: Array<{ tenant_id: string; tenant_name: string; role_name: string }> =
      await this.userRepo.query(
        `SELECT tu.tenant_id, t.name AS tenant_name, r.name AS role_name
         FROM tenant_users tu
         INNER JOIN tenants t ON t.id = tu.tenant_id
         INNER JOIN roles r ON r.id = tu.role_id
         WHERE tu.user_id = $1 AND tu.is_active = true
         ORDER BY tu.last_active_at DESC NULLS LAST, tu.created_at ASC`,
        [userId],
      );
    return rows.map((r) => ({
      tenantId: r.tenant_id,
      tenantName: r.tenant_name,
      role: r.role_name,
    }));
  }

  private async recordAttempt(
    userId: string | null,
    identifier: string,
    success: boolean,
    failureReason: LoginFailureReason | null,
    ctx: AuthContext,
  ): Promise<void> {
    try {
      await this.attemptRepo.insert({
        identifier,
        userId,
        success,
        failureReason,
        ip: ctx.ip ?? null,
        userAgent: ctx.userAgent ?? null,
        sessionType: 'web',
      });
    } catch (e) {
      this.logger.warn(`login attempt log failed: ${(e as Error).message}`);
    }
  }
}
