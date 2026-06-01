import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Device } from '../entities/device.entity';
import { User } from '../../users/entities/user.entity';
import { TenantUser } from '../../users/entities/tenant-user.entity';
import { CryptoService } from '../../../infrastructure/crypto/crypto.service';
import { TokenService } from './token.service';
import { AuthContext, LoginSuccess } from './auth.service';

const MAX_PIN_ATTEMPTS = 3;

export interface PairDeviceInput {
  tenantId: string;
  branchId: string;
  name: string;
  deviceFingerprint: string;
  pairedById: string;
}

export interface PosCashier {
  userId: string;
  tenantUserId: string;
  fullName: string;
  avatarUrl: string | null;
}

@Injectable()
export class PosAuthService {
  constructor(
    @InjectRepository(Device) private readonly deviceRepo: Repository<Device>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(TenantUser) private readonly tuRepo: Repository<TenantUser>,
    private readonly crypto: CryptoService,
    private readonly tokens: TokenService,
  ) {}

  /** Qurilmani biriktirish — manager veb-dan chaqiradi, device_token qaytaradi. */
  async pairDevice(input: PairDeviceInput): Promise<{ deviceId: string; deviceToken: string }> {
    const existing = await this.deviceRepo.findOne({
      where: { deviceFingerprint: input.deviceFingerprint },
    });
    const rawToken = this.crypto.randomToken(32);
    const tokenHash = this.crypto.hashSha256(rawToken);

    if (existing) {
      await this.deviceRepo.update(existing.id, {
        tenantId: input.tenantId,
        branchId: input.branchId,
        name: input.name,
        deviceTokenHash: tokenHash,
        pairedById: input.pairedById,
        pairedAt: new Date(),
        isActive: true,
        revokedAt: null,
      });
      return { deviceId: existing.id, deviceToken: `${existing.id}.${rawToken}` };
    }

    const device = await this.deviceRepo.save(
      this.deviceRepo.create({
        tenantId: input.tenantId,
        branchId: input.branchId,
        name: input.name,
        deviceFingerprint: input.deviceFingerprint,
        deviceTokenHash: tokenHash,
        pairedById: input.pairedById,
        pairedAt: new Date(),
        isActive: true,
      }),
    );
    return { deviceId: device.id, deviceToken: `${device.id}.${rawToken}` };
  }

  async listDevices(tenantId: string, branchId?: string): Promise<Device[]> {
    const qb = this.deviceRepo.createQueryBuilder('d').where('d.tenant_id = :t', { t: tenantId });
    if (branchId) qb.andWhere('d.branch_id = :b', { b: branchId });
    return qb.orderBy('d.paired_at', 'DESC').getMany();
  }

  async revokeDevice(tenantId: string, deviceId: string, revokedById: string): Promise<void> {
    const device = await this.deviceRepo.findOne({ where: { id: deviceId, tenantId } });
    if (!device)
      throw new NotFoundException({ code: 'DEVICE_NOT_FOUND', message: 'Qurilma topilmadi' });
    await this.deviceRepo.update(deviceId, {
      isActive: false,
      revokedAt: new Date(),
      revokedById,
    });
  }

  /** device_token-dan qurilmani aniqlash va tekshirish. */
  private async resolveDevice(deviceToken: string): Promise<Device> {
    const dot = deviceToken.indexOf('.');
    if (dot < 0) {
      throw new UnauthorizedException({
        code: 'INVALID_DEVICE_TOKEN',
        message: "Qurilma tokeni noto'g'ri",
      });
    }
    const deviceId = deviceToken.substring(0, dot);
    const raw = deviceToken.substring(dot + 1);
    const device = await this.deviceRepo.findOne({ where: { id: deviceId } });
    if (!device || !device.isActive) {
      throw new UnauthorizedException({ code: 'DEVICE_INACTIVE', message: 'Qurilma faol emas' });
    }
    if (device.deviceTokenHash !== this.crypto.hashSha256(raw)) {
      throw new UnauthorizedException({
        code: 'INVALID_DEVICE_TOKEN',
        message: "Qurilma tokeni noto'g'ri",
      });
    }
    await this.deviceRepo.update(device.id, { lastSeenAt: new Date() });
    return device;
  }

  /** Qurilma filialidagi PIN-li kassirlar ro'yxati. */
  async listCashiers(deviceToken: string): Promise<{ branchId: string; cashiers: PosCashier[] }> {
    const device = await this.resolveDevice(deviceToken);
    const rows: Array<{
      user_id: string;
      tu_id: string;
      full_name: string;
      avatar_url: string | null;
    }> = await this.tuRepo.query(
      `SELECT u.id AS user_id, tu.id AS tu_id, u.full_name, u.avatar_url
       FROM tenant_users tu
       INNER JOIN users u ON u.id = tu.user_id
       INNER JOIN user_branches ub ON ub.tenant_user_id = tu.id
       WHERE tu.tenant_id = $1 AND ub.branch_id = $2
         AND tu.is_active = true AND tu.pin_hash IS NOT NULL
         AND u.deleted_at IS NULL
       ORDER BY u.full_name`,
      [device.tenantId, device.branchId],
    );
    return {
      branchId: device.branchId,
      cashiers: rows.map((r) => ({
        userId: r.user_id,
        tenantUserId: r.tu_id,
        fullName: r.full_name,
        avatarUrl: r.avatar_url,
      })),
    };
  }

  /** PIN login — qisqa muddatli pos_pin sessiya. */
  async pinLogin(
    deviceToken: string,
    userId: string,
    pin: string,
    ctx: AuthContext,
  ): Promise<LoginSuccess> {
    const device = await this.resolveDevice(deviceToken);
    const tu = await this.tuRepo.findOne({
      where: { tenantId: device.tenantId, userId, isActive: true },
      relations: ['role'],
    });
    if (!tu || !tu.pinHash) {
      throw new UnauthorizedException({ code: 'PIN_NOT_SET', message: "PIN o'rnatilmagan" });
    }
    if (tu.pinFailedCount >= MAX_PIN_ATTEMPTS) {
      throw new UnauthorizedException({
        code: 'PIN_LOCKED',
        message: 'PIN bloklangan, administratorga murojaat qiling',
      });
    }
    const valid = await this.crypto.verifyPin(pin, tu.pinHash);
    if (!valid) {
      await this.tuRepo.update(tu.id, { pinFailedCount: tu.pinFailedCount + 1 });
      throw new UnauthorizedException({ code: 'PIN_WRONG', message: "PIN noto'g'ri" });
    }
    if (tu.pinFailedCount !== 0) {
      await this.tuRepo.update(tu.id, { pinFailedCount: 0 });
    }

    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User topilmadi' });

    const issued = await this.tokens.issueSession(user, {
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      deviceName: device.name,
      tenantId: device.tenantId,
      branchId: device.branchId,
      deviceId: device.id,
      sessionType: 'pos_pin',
    });
    const accessToken = await this.tokens.signAccessToken({
      user,
      tenantUser: tu,
      branchId: device.branchId,
      sessionType: 'pos_pin',
      deviceId: device.id,
      twoFactorPassed: true,
    });
    await this.tuRepo.update(tu.id, { lastActiveAt: new Date() });

    return {
      twoFactorRequired: false,
      accessToken,
      refreshToken: issued.refreshToken,
      user: {
        id: user.id,
        fullName: user.fullName,
        phone: user.phone,
        mustChangePassword: false,
        isPlatformStaff: user.isPlatformStaff,
        platformRole: user.platformRole,
      },
      memberships: [
        { tenantId: device.tenantId, tenantName: '', role: tu.role?.name ?? 'cashier' },
      ],
      activeTenantId: device.tenantId,
      activeBranchId: device.branchId,
    };
  }

  /** Manager override — biror operatsiya uchun vaqtinchalik tasdiq. */
  async elevate(
    tenantId: string,
    managerUserId: string,
    managerPin: string,
    requiredPermission: string,
  ): Promise<{ elevated: boolean; managerUserId: string; permission: string }> {
    const tu = await this.tuRepo.findOne({
      where: { tenantId, userId: managerUserId, isActive: true },
      relations: ['role'],
    });
    if (!tu || !tu.pinHash) {
      throw new BadRequestException({ code: 'MANAGER_PIN_NOT_SET', message: "Manager PIN yo'q" });
    }
    const valid = await this.crypto.verifyPin(managerPin, tu.pinHash);
    if (!valid) {
      throw new UnauthorizedException({ code: 'PIN_WRONG', message: "Manager PIN noto'g'ri" });
    }
    // Sodda tekshiruv: manager/admin/owner roli yetarli (granular permission keyin)
    const allowedRoles = ['owner', 'admin', 'manager'];
    if (!allowedRoles.includes(tu.role?.name ?? '')) {
      throw new UnauthorizedException({
        code: 'INSUFFICIENT_ROLE',
        message: "Bu operatsiya uchun yetarli rol yo'q",
      });
    }
    return { elevated: true, managerUserId, permission: requiredPermission };
  }
}
