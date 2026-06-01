import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';

// JwtService expiresIn `StringValue | number` kutadi. Bizning env-da string keladi
// (`15m`, `30d`...) — cast helper bilan typing-ni soddalashtiramiz.
function signOpts(secret: string, expiresIn: string): JwtSignOptions {
  return { secret, expiresIn: expiresIn as unknown as JwtSignOptions['expiresIn'] };
}

import { JwtConfig } from '../../../config/jwt.config';
import { CryptoService } from '../../../infrastructure/crypto/crypto.service';
import { RefreshToken, SessionType } from '../entities/refresh-token.entity';
import { TenantUser } from '../../users/entities/tenant-user.entity';
import { User } from '../../users/entities/user.entity';
import {
  AccessTokenPayload,
  RefreshTokenPayload,
  ResetTokenPayload,
  TwoFactorTokenPayload,
} from '../../../common/types/auth-user.type';
import { parseDuration } from '../../../common/utils/duration.util';

export interface IssueAccessTokenInput {
  user: User;
  tenantUser?: TenantUser & { role?: { name: string; isOwnerRole: boolean } };
  branchId?: string | null;
  sessionType?: SessionType;
  deviceId?: string | null;
  twoFactorPassed?: boolean;
  mustChangePassword?: boolean;
}

export interface IssueSessionContext {
  ip?: string | null;
  userAgent?: string | null;
  deviceName?: string | null;
  tenantId?: string | null;
  branchId?: string | null;
  deviceId?: string | null;
  sessionType?: SessionType;
}

export interface IssuedRefresh {
  refreshToken: string;
  session: RefreshToken;
  expiresAt: Date;
}

@Injectable()
export class TokenService {
  private readonly accessSecret: string;
  private readonly accessExpiresIn: string;
  private readonly refreshSecret: string;
  private readonly refreshExpiresIn: string;
  private readonly resetSecret: string;
  private readonly resetExpiresIn: string;

  constructor(
    config: ConfigService,
    private readonly jwt: JwtService,
    private readonly crypto: CryptoService,
    @InjectRepository(RefreshToken) private readonly refreshRepo: Repository<RefreshToken>,
  ) {
    const cfg = config.getOrThrow<JwtConfig>('jwt');
    this.accessSecret = cfg.accessSecret;
    this.accessExpiresIn = cfg.accessExpiresIn;
    this.refreshSecret = cfg.refreshSecret;
    this.refreshExpiresIn = cfg.refreshExpiresIn;
    this.resetSecret = cfg.resetSecret;
    this.resetExpiresIn = cfg.resetExpiresIn;
  }

  async signAccessToken(input: IssueAccessTokenInput): Promise<string> {
    const payload: AccessTokenPayload = {
      sub: input.user.id,
      type: 'access',
      tenant_id: input.tenantUser?.tenantId ?? null,
      branch_id: input.branchId ?? null,
      tenant_user_id: input.tenantUser?.id ?? null,
      role: input.tenantUser?.role?.name ?? null,
      is_platform_staff: input.user.isPlatformStaff,
      platform_role: input.user.platformRole,
      must_change_password: input.mustChangePassword ?? false,
      two_factor_passed: input.twoFactorPassed ?? true,
      session_type: input.sessionType ?? 'web',
      device_id: input.deviceId ?? null,
      jti: randomUUID(),
    };
    return this.jwt.signAsync(payload, signOpts(this.accessSecret, this.accessExpiresIn));
  }

  async issueSession(user: User, ctx: IssueSessionContext): Promise<IssuedRefresh> {
    const sessionType = ctx.sessionType ?? 'web';
    const expiresAt = new Date(Date.now() + parseDuration(this.refreshExpiresIn));

    const rawRefresh = this.crypto.randomToken(48);
    const tokenHash = this.crypto.hashSha256(rawRefresh);

    const session = this.refreshRepo.create({
      userId: user.id,
      tokenHash,
      tenantId: ctx.tenantId ?? null,
      branchId: ctx.branchId ?? null,
      deviceId: ctx.deviceId ?? null,
      sessionType,
      deviceName: ctx.deviceName ?? null,
      ip: ctx.ip ?? null,
      userAgent: ctx.userAgent ?? null,
      expiresAt,
      lastUsedAt: new Date(),
    });
    await this.refreshRepo.save(session);

    const payload: RefreshTokenPayload = {
      sub: user.id,
      type: 'refresh',
      session_id: session.id,
      jti: randomUUID(),
    };
    const jwtRefresh = await this.jwt.signAsync(
      payload,
      signOpts(this.refreshSecret, this.refreshExpiresIn),
    );
    const wrapped = `${jwtRefresh}.${rawRefresh}`;
    return { refreshToken: wrapped, session, expiresAt };
  }

  /**
   * Refresh tokenni tekshirish va rotatsiya qilish.
   * Reuse aniqlansa — barcha sessiyalar yopiladi va xatolik qaytariladi.
   */
  async rotateRefresh(refreshTokenWrapped: string): Promise<{
    user: User;
    session: RefreshToken;
    newRefresh: string;
    newSession: RefreshToken;
  }> {
    const lastDot = refreshTokenWrapped.lastIndexOf('.');
    if (lastDot < 0) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH',
        message: "Refresh token formati noto'g'ri",
      });
    }
    const jwtPart = refreshTokenWrapped.substring(0, lastDot);
    const rawPart = refreshTokenWrapped.substring(lastDot + 1);

    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshTokenPayload>(jwtPart, {
        secret: this.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH',
        message: "Refresh token noto'g'ri",
      });
    }
    if (payload.type !== 'refresh') {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH',
        message: "Refresh token turi noto'g'ri",
      });
    }

    const session = await this.refreshRepo.findOne({ where: { id: payload.session_id } });
    if (!session) {
      throw new UnauthorizedException({ code: 'SESSION_NOT_FOUND', message: 'Sessiya topilmadi' });
    }
    const expectedHash = this.crypto.hashSha256(rawPart);

    // Reuse detection — agar sessiya allaqachon rotated bo'lsa va kimdir
    // eski tokenni qayta keltirsa, bu o'g'rilik bo'lishi mumkin. Barcha sessiyalarni yopamiz.
    if (
      session.revokedAt &&
      session.revokedReason === 'rotated' &&
      session.tokenHash === expectedHash
    ) {
      await this.revokeAllForUser(session.userId, 'reuse_detected');
      throw new UnauthorizedException({
        code: 'REFRESH_REUSE',
        message: 'Refresh token avval ishlatilgan, sessiyalar yopildi',
      });
    }
    if (session.tokenHash !== expectedHash) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH',
        message: "Refresh token noto'g'ri",
      });
    }
    if (session.revokedAt) {
      throw new UnauthorizedException({ code: 'SESSION_REVOKED', message: 'Sessiya yopilgan' });
    }
    if (session.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: "Sessiya muddati o'tgan",
      });
    }

    // Eski sessiyani revoke qilamiz, yangisini yaratamiz (rotation)
    const rawNew = this.crypto.randomToken(48);
    const newHash = this.crypto.hashSha256(rawNew);
    const expiresAt = new Date(Date.now() + parseDuration(this.refreshExpiresIn));

    const newSession = this.refreshRepo.create({
      userId: session.userId,
      tokenHash: newHash,
      tenantId: session.tenantId,
      branchId: session.branchId,
      deviceId: session.deviceId,
      sessionType: session.sessionType,
      deviceName: session.deviceName,
      ip: session.ip,
      userAgent: session.userAgent,
      expiresAt,
      lastUsedAt: new Date(),
    });
    await this.refreshRepo.save(newSession);

    await this.refreshRepo.update(session.id, {
      revokedAt: new Date(),
      revokedReason: 'rotated',
    });

    const newPayload: RefreshTokenPayload = {
      sub: session.userId,
      type: 'refresh',
      session_id: newSession.id,
      jti: randomUUID(),
    };
    const newJwt = await this.jwt.signAsync(
      newPayload,
      signOpts(this.refreshSecret, this.refreshExpiresIn),
    );
    const newWrapped = `${newJwt}.${rawNew}`;

    // user obyektini ham qaytaramiz — keyingi qadamda access token kerak bo'ladi
    const userRows: User[] = await this.refreshRepo.query(
      `SELECT * FROM users WHERE id = $1 LIMIT 1`,
      [session.userId],
    );
    return { user: userRows[0], session, newRefresh: newWrapped, newSession };
  }

  async revokeSession(sessionId: string, reason: string = 'logout'): Promise<void> {
    await this.refreshRepo.update(sessionId, { revokedAt: new Date(), revokedReason: reason });
  }

  async revokeAllForUser(userId: string, reason: string = 'logout_all'): Promise<void> {
    await this.refreshRepo
      .createQueryBuilder()
      .update(RefreshToken)
      .set({ revokedAt: new Date(), revokedReason: reason })
      .where('user_id = :userId AND revoked_at IS NULL', { userId })
      .execute();
  }

  // ─── Special tokens ──────────────────────────────────────────────
  async signResetToken(userId: string): Promise<string> {
    const payload: ResetTokenPayload = {
      sub: userId,
      type: 'password_reset',
      jti: randomUUID(),
    };
    return this.jwt.signAsync(payload, signOpts(this.resetSecret, this.resetExpiresIn));
  }

  async verifyResetToken(token: string): Promise<ResetTokenPayload> {
    try {
      const payload = await this.jwt.verifyAsync<ResetTokenPayload>(token, {
        secret: this.resetSecret,
      });
      if (payload.type !== 'password_reset') {
        throw new Error('wrong_type');
      }
      return payload;
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_RESET_TOKEN',
        message: "Reset token noto'g'ri",
      });
    }
  }

  async signTwoFactorToken(userId: string): Promise<string> {
    const payload: TwoFactorTokenPayload = {
      sub: userId,
      type: 'two_factor',
      jti: randomUUID(),
    };
    return this.jwt.signAsync(payload, signOpts(this.accessSecret, '5m'));
  }

  async verifyTwoFactorToken(token: string): Promise<TwoFactorTokenPayload> {
    try {
      const payload = await this.jwt.verifyAsync<TwoFactorTokenPayload>(token, {
        secret: this.accessSecret,
      });
      if (payload.type !== 'two_factor') throw new Error('wrong_type');
      return payload;
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_2FA_TOKEN',
        message: "2FA token noto'g'ri",
      });
    }
  }

  async listUserSessions(userId: string): Promise<RefreshToken[]> {
    return this.refreshRepo
      .createQueryBuilder('s')
      .where('s.user_id = :userId AND s.revoked_at IS NULL', { userId })
      .orderBy('s.last_used_at', 'DESC')
      .getMany();
  }
}
