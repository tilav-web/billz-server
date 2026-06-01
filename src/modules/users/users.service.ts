import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';

import { User } from './entities/user.entity';
import { UserCredentials } from './entities/user-credentials.entity';
import { TenantUser } from './entities/tenant-user.entity';
import { UserBranch } from './entities/user-branch.entity';
import { UserInvitation } from './entities/user-invitation.entity';
import { Branch } from '../branches/entities/branch.entity';
import { Role } from '../rbac/entities/role.entity';
import { UserPermissionOverride } from '../rbac/entities/user-permission-override.entity';
import { CryptoService } from '../../infrastructure/crypto/crypto.service';
import { SmsService } from '../../infrastructure/sms/sms.service';
import { normalizePhone } from '../../common/utils/phone.util';
import { addMillis } from '../../common/utils/duration.util';

const PIN_REGEX = /^\d{4,6}$/;
const INVITATION_TTL_DAYS = 7;

export interface InviteUserInput {
  fullName: string;
  phone: string;
  email?: string | null;
  roleId: string;
  branchIds: string[];
  pin?: string;
  isReadOnly?: boolean;
  permissionOverrides?: Array<{ permission: string; mode: 'grant' | 'deny' }>;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(UserCredentials) private readonly credRepo: Repository<UserCredentials>,
    @InjectRepository(TenantUser) private readonly tuRepo: Repository<TenantUser>,
    @InjectRepository(UserBranch) private readonly ubRepo: Repository<UserBranch>,
    @InjectRepository(UserInvitation) private readonly invRepo: Repository<UserInvitation>,
    @InjectRepository(Branch) private readonly branchRepo: Repository<Branch>,
    @InjectRepository(Role) private readonly roleRepo: Repository<Role>,
    @InjectRepository(UserPermissionOverride)
    private readonly overrideRepo: Repository<UserPermissionOverride>,
    private readonly crypto: CryptoService,
    private readonly sms: SmsService,
    private readonly dataSource: DataSource,
  ) {}

  async findByPhone(phone: string): Promise<User | null> {
    const normalized = normalizePhone(phone);
    if (!normalized) return null;
    return this.userRepo.findOne({ where: { phone: normalized } });
  }

  async findById(id: string): Promise<User | null> {
    return this.userRepo.findOne({ where: { id } });
  }

  async getCredentials(userId: string): Promise<UserCredentials | null> {
    return this.credRepo.findOne({ where: { userId } });
  }

  /** Yangi user yaratish va parol o'rnatish (atomik). */
  async createUserWithPassword(input: {
    fullName: string;
    phone: string;
    email?: string | null;
    password: string;
    mustChangePassword?: boolean;
    phoneVerified?: boolean;
    isPlatformStaff?: boolean;
    platformRole?: string | null;
  }): Promise<User> {
    const phone = normalizePhone(input.phone);
    if (!phone) {
      throw new BadRequestException({ code: 'INVALID_PHONE', message: "Telefon noto'g'ri" });
    }
    const existing = await this.userRepo.findOne({ where: { phone } });
    if (existing) {
      throw new BadRequestException({
        code: 'USER_PHONE_TAKEN',
        message: "Bu telefon allaqachon ro'yxatda",
      });
    }
    return this.dataSource.transaction(async (em) => {
      const user = em.create(User, {
        phone,
        fullName: input.fullName,
        email: input.email ?? null,
        phoneVerifiedAt: input.phoneVerified ? new Date() : null,
        isPlatformStaff: input.isPlatformStaff ?? false,
        platformRole: (input.platformRole ?? null) as User['platformRole'],
      });
      await em.save(user);

      const cred = em.create(UserCredentials, {
        userId: user.id,
        passwordHash: await this.crypto.hashPassword(input.password),
        passwordChangedAt: new Date(),
        mustChangePassword: input.mustChangePassword ?? false,
      });
      await em.save(cred);

      return user;
    });
  }

  /**
   * Tenant ichidagi userlar ro'yxati.
   */
  async listForTenant(tenantId: string): Promise<
    Array<{
      id: string;
      userId: string;
      fullName: string;
      phone: string;
      email: string | null;
      role: string;
      isActive: boolean;
      isReadOnly: boolean;
      lastActiveAt: Date | null;
      branches: string[];
    }>
  > {
    const rows: Array<{
      tu_id: string;
      u_id: string;
      full_name: string;
      phone: string;
      email: string | null;
      role: string;
      is_active: boolean;
      is_read_only: boolean;
      last_active_at: Date | null;
      branch_ids: string[] | null;
    }> = await this.tuRepo.query(
      `SELECT tu.id AS tu_id, u.id AS u_id, u.full_name, u.phone, u.email,
              r.name AS role, tu.is_active, tu.is_read_only, tu.last_active_at,
              COALESCE(array_agg(ub.branch_id) FILTER (WHERE ub.branch_id IS NOT NULL), '{}') AS branch_ids
       FROM tenant_users tu
       INNER JOIN users u ON u.id = tu.user_id
       INNER JOIN roles r ON r.id = tu.role_id
       LEFT JOIN user_branches ub ON ub.tenant_user_id = tu.id
       WHERE tu.tenant_id = $1 AND u.deleted_at IS NULL
       GROUP BY tu.id, u.id, r.name
       ORDER BY u.full_name`,
      [tenantId],
    );
    return rows.map((r) => ({
      id: r.tu_id,
      userId: r.u_id,
      fullName: r.full_name,
      phone: r.phone,
      email: r.email,
      role: r.role,
      isActive: r.is_active,
      isReadOnly: r.is_read_only,
      lastActiveAt: r.last_active_at,
      branches: r.branch_ids ?? [],
    }));
  }

  async findMembership(tenantId: string, userId: string): Promise<TenantUser | null> {
    return this.tuRepo.findOne({ where: { tenantId, userId }, relations: ['role'] });
  }

  async findMembershipById(tenantId: string, tenantUserId: string): Promise<TenantUser> {
    const tu = await this.tuRepo.findOne({
      where: { id: tenantUserId, tenantId },
      relations: ['role'],
    });
    if (!tu) {
      throw new NotFoundException({ code: 'MEMBERSHIP_NOT_FOUND', message: "A'zolik topilmadi" });
    }
    return tu;
  }

  // ─── Invite ──────────────────────────────────────────────────────
  async invite(
    tenantId: string,
    invitedById: string,
    input: InviteUserInput,
  ): Promise<{
    tenantUser: TenantUser;
    user: User;
    invitation: UserInvitation;
    temporaryPassword: string | null;
  }> {
    const phone = normalizePhone(input.phone);
    if (!phone) {
      throw new BadRequestException({ code: 'INVALID_PHONE', message: "Telefon noto'g'ri" });
    }

    const role = await this.roleRepo.findOneBy({ id: input.roleId });
    if (!role || (role.tenantId && role.tenantId !== tenantId)) {
      throw new BadRequestException({ code: 'ROLE_NOT_FOUND', message: 'Rol topilmadi' });
    }
    if (role.isOwnerRole) {
      throw new BadRequestException({
        code: 'CANNOT_INVITE_OWNER',
        message: 'Owner rolini taklif orqali bera olmaysiz (transfer-ownership ishlating)',
      });
    }

    // Branch validatsiyasi
    if (input.branchIds.length > 0) {
      const branches = await this.branchRepo.find({
        where: { tenantId, id: In(input.branchIds) },
      });
      if (branches.length !== input.branchIds.length) {
        throw new BadRequestException({
          code: 'BRANCH_NOT_FOUND',
          message: 'Bazi filiallar topilmadi',
        });
      }
    }

    if (input.pin && !PIN_REGEX.test(input.pin)) {
      throw new BadRequestException({
        code: 'INVALID_PIN',
        message: "PIN 4-6 raqamli bo'lishi kerak",
      });
    }

    return this.dataSource.transaction(async (em) => {
      // User mavjudligini tekshirish
      let user = await em.findOne(User, { where: { phone } });
      let temporaryPassword: string | null = null;

      if (!user) {
        // Yangi user yaratamiz
        temporaryPassword = this.crypto.randomPassword(12);
        user = em.create(User, {
          phone,
          fullName: input.fullName,
          email: input.email ?? null,
          phoneVerifiedAt: null,
        });
        await em.save(user);
        const cred = em.create(UserCredentials, {
          userId: user.id,
          passwordHash: await this.crypto.hashPassword(temporaryPassword),
          passwordChangedAt: new Date(),
          mustChangePassword: true,
        });
        await em.save(cred);
      }

      // Mavjud a'zolik bo'lsa — xato
      const existingTu = await em.findOne(TenantUser, {
        where: { tenantId, userId: user.id },
      });
      if (existingTu) {
        throw new BadRequestException({
          code: 'ALREADY_MEMBER',
          message: "Bu user allaqachon kompaniya a'zosi",
        });
      }

      const now = new Date();
      const tu = em.create(TenantUser, {
        tenantId,
        userId: user.id,
        roleId: role.id,
        isActive: true,
        isReadOnly: input.isReadOnly ?? false,
        pinHash: input.pin ? await this.crypto.hashPin(input.pin) : null,
        pinSetAt: input.pin ? now : null,
        invitedById,
        invitedAt: now,
        joinedAt: now,
      });
      await em.save(tu);

      // user_branches
      for (let i = 0; i < input.branchIds.length; i += 1) {
        const branchId = input.branchIds[i];
        await em.query(
          `INSERT INTO user_branches (tenant_user_id, branch_id, is_default) VALUES ($1, $2, $3)`,
          [tu.id, branchId, i === 0],
        );
      }

      // permission_overrides
      if (input.permissionOverrides?.length) {
        for (const o of input.permissionOverrides) {
          await em.insert(UserPermissionOverride, {
            tenantUserId: tu.id,
            permission: o.permission,
            mode: o.mode,
            grantedById: invitedById,
          });
        }
      }

      // user_invitations qaydi
      const inv = em.create(UserInvitation, {
        tenantId,
        phone,
        fullName: input.fullName,
        email: input.email ?? null,
        roleId: role.id,
        branchIds: input.branchIds,
        invitedById,
        status: 'pending',
        expiresAt: addMillis(now, INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000),
      });
      await em.save(inv);

      // SMS yuborish
      if (temporaryPassword) {
        await this.sms.sendInvitation(phone, input.fullName, temporaryPassword);
      } else {
        await this.sms.send({
          phone,
          text: `Salom, ${input.fullName}!\n${tenantId} kompaniyasiga ${role.name} sifatida taklif qilindingiz.\nMavjud akkauntingiz bilan kiring.`,
          template: 'invitation_existing',
        });
      }

      return { tenantUser: tu, user, invitation: inv, temporaryPassword };
    });
  }

  // ─── Self profile ────────────────────────────────────────────────
  async updateMe(
    userId: string,
    patch: Partial<Pick<User, 'fullName' | 'email' | 'avatarUrl' | 'language' | 'timezone'>>,
  ): Promise<User> {
    const user = await this.userRepo.findOneBy({ id: userId });
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User topilmadi' });
    }
    Object.assign(user, patch);
    return this.userRepo.save(user);
  }

  async setPin(tenantUserId: string, pin: string): Promise<void> {
    if (!PIN_REGEX.test(pin)) {
      throw new BadRequestException({
        code: 'INVALID_PIN',
        message: "PIN 4-6 raqamli bo'lishi kerak",
      });
    }
    await this.tuRepo.update(tenantUserId, {
      pinHash: await this.crypto.hashPin(pin),
      pinSetAt: new Date(),
      pinFailedCount: 0,
    });
  }

  // ─── Membership boshqaruvi ───────────────────────────────────────
  async updateMembership(
    tenantId: string,
    tenantUserId: string,
    patch: Partial<{
      roleId: string;
      branchIds: string[];
      isActive: boolean;
      isReadOnly: boolean;
    }>,
  ): Promise<TenantUser> {
    const tu = await this.findMembershipById(tenantId, tenantUserId);
    if (tu.role?.isOwnerRole) {
      throw new BadRequestException({
        code: 'CANNOT_MODIFY_OWNER',
        message: "Owner a'zoligini bu yo'l bilan o'zgartirib bo'lmaydi",
      });
    }

    return this.dataSource.transaction(async (em) => {
      if (patch.roleId) {
        const role = await em.findOne(Role, { where: { id: patch.roleId } });
        if (!role || (role.tenantId && role.tenantId !== tenantId) || role.isOwnerRole) {
          throw new BadRequestException({ code: 'ROLE_NOT_FOUND', message: 'Rol topilmadi' });
        }
        tu.roleId = role.id;
      }
      if (patch.isActive !== undefined) tu.isActive = patch.isActive;
      if (patch.isReadOnly !== undefined) tu.isReadOnly = patch.isReadOnly;
      await em.save(tu);

      if (patch.branchIds) {
        await em.delete(UserBranch, { tenantUserId: tu.id });
        for (let i = 0; i < patch.branchIds.length; i += 1) {
          await em.query(
            `INSERT INTO user_branches (tenant_user_id, branch_id, is_default) VALUES ($1, $2, $3)`,
            [tu.id, patch.branchIds[i], i === 0],
          );
        }
      }
      return tu;
    });
  }

  // ─── Permission overrides ────────────────────────────────────────
  async addOverride(
    tenantId: string,
    tenantUserId: string,
    input: {
      permission: string;
      mode: 'grant' | 'deny';
      reason?: string;
      grantedById: string;
      expiresAt?: Date | null;
    },
  ): Promise<void> {
    await this.findMembershipById(tenantId, tenantUserId);
    await this.overrideRepo.upsert(
      {
        tenantUserId,
        permission: input.permission,
        mode: input.mode,
        reason: input.reason ?? null,
        grantedById: input.grantedById,
        expiresAt: input.expiresAt ?? null,
      },
      ['tenantUserId', 'permission'],
    );
  }

  async removeOverride(tenantId: string, tenantUserId: string, permission: string): Promise<void> {
    await this.findMembershipById(tenantId, tenantUserId);
    await this.overrideRepo.delete({ tenantUserId, permission });
  }
}
