import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { Permission } from './entities/permission.entity';
import { Role } from './entities/role.entity';
import { UserPermissionOverride } from './entities/user-permission-override.entity';
import { TenantUser } from '../users/entities/tenant-user.entity';
import { UserBranch } from '../users/entities/user-branch.entity';

export interface EffectivePermissionsResult {
  isOwner: boolean;
  isAdmin: boolean;
  isReadOnly: boolean;
  role: string;
  roleId: string;
  branches: string[];
  seesAllBranches: boolean;
  permissions: Set<string>;
  isPlatformStaff: boolean;
  platformRole?: string | null;
  platformPermissions: Set<string>;
}

export interface PermissionCheckContext {
  tenantUser?: TenantUser & { role?: Role };
  isPlatformStaff: boolean;
  platformPermissions: Set<string>;
  effective?: EffectivePermissionsResult;
}

/**
 * Permission resolution algoritmi (SPEC §6.2.3):
 *
 * 1. Owner → har doim true.
 * 2. Platform permission → faqat is_platform_staff va platform role bo'lsa.
 * 3. is_read_only va write action → false.
 * 4. Per-user DENY override → false.
 * 5. Per-user GRANT override → true (+ branch scope).
 * 6. Role permission → true (+ branch scope).
 * 7. Aks holda → false.
 */
@Injectable()
export class PermissionResolverService {
  constructor(
    @InjectRepository(Permission) private readonly permRepo: Repository<Permission>,
    @InjectRepository(Role) private readonly roleRepo: Repository<Role>,
    @InjectRepository(UserPermissionOverride)
    private readonly overrideRepo: Repository<UserPermissionOverride>,
    @InjectRepository(UserBranch) private readonly userBranchRepo: Repository<UserBranch>,
  ) {}

  /**
   * Effective permissions hisoblash. Bitta requestda bir marta chaqirilib, contextga joylanadi.
   */
  async compute(params: {
    tenantUser: TenantUser & { role?: Role };
    isPlatformStaff: boolean;
    platformRole?: string | null;
  }): Promise<EffectivePermissionsResult> {
    const { tenantUser, isPlatformStaff, platformRole } = params;
    const role = tenantUser.role ?? (await this.roleRepo.findOneBy({ id: tenantUser.roleId }));
    if (!role) {
      throw new Error(`Role not found: ${tenantUser.roleId}`);
    }

    const isOwner = role.isOwnerRole;
    const isAdmin = role.name === 'admin';

    const rolePerms = await this.loadRolePermissions(role.id);
    const overrides = await this.overrideRepo.find({
      where: { tenantUserId: tenantUser.id },
    });

    const now = Date.now();
    const grants = new Set<string>();
    const denies = new Set<string>();
    for (const o of overrides) {
      if (o.expiresAt && o.expiresAt.getTime() < now) continue;
      if (o.mode === 'grant') grants.add(o.permission);
      else denies.add(o.permission);
    }

    // Permissions setini quramiz
    const writeActionKeys = await this.loadWriteActionKeys();

    const perms = new Set<string>();
    for (const p of rolePerms) {
      if (tenantUser.isReadOnly && writeActionKeys.has(p)) continue;
      if (denies.has(p)) continue;
      perms.add(p);
    }
    for (const p of grants) {
      if (tenantUser.isReadOnly && writeActionKeys.has(p)) continue;
      perms.add(p);
    }

    // Owner uchun belgilab qo'yamiz — checker funksiyalari yana qaramaydi.
    if (isOwner) {
      // owner uchun perms ni ham to'liq qilamiz (UI uchun foydali)
      const tenantAll = await this.loadAllTenantPermissionKeys();
      for (const p of tenantAll) {
        if (tenantUser.isReadOnly && writeActionKeys.has(p)) continue;
        perms.add(p);
      }
    }

    // Platform permissions
    const platformPerms = new Set<string>();
    if (isPlatformStaff && platformRole) {
      const platRole = await this.roleRepo.findOne({
        where: { name: platformRole, isSystem: true, isPlatformRole: true, tenantId: IsNull() },
      });
      if (platRole) {
        const pps = await this.loadRolePermissions(platRole.id);
        for (const p of pps) platformPerms.add(p);
      }
    }

    // Branches
    const ubs = await this.userBranchRepo.find({ where: { tenantUserId: tenantUser.id } });
    const branches = ubs.map((x) => x.branchId);
    const seesAllBranches = isOwner || isAdmin;

    return {
      isOwner,
      isAdmin,
      isReadOnly: tenantUser.isReadOnly,
      role: role.name,
      roleId: role.id,
      branches,
      seesAllBranches,
      permissions: perms,
      isPlatformStaff,
      platformRole: platformRole ?? null,
      platformPermissions: platformPerms,
    };
  }

  /**
   * Platform staff uchun platforma permissionlarini hisoblash (tenant kontekstsiz).
   * Lead/tenant admin endpointlari uchun ishlatiladi.
   */
  async computePlatformPermissions(platformRole: string | null): Promise<Set<string>> {
    const perms = new Set<string>();
    if (!platformRole) return perms;
    const platRole = await this.roleRepo.findOne({
      where: { name: platformRole, isSystem: true, isPlatformRole: true, tenantId: IsNull() },
    });
    if (platRole) {
      const keys = await this.loadRolePermissions(platRole.id);
      for (const k of keys) perms.add(k);
    }
    return perms;
  }

  /**
   * Berilgan permission (yoki ulardan biri) berilganligini tekshirish.
   */
  hasPermission(effective: EffectivePermissionsResult, permission: string): boolean {
    if (effective.isOwner) return true;
    if (permission.startsWith('platform.')) {
      return effective.platformPermissions.has(permission);
    }
    return effective.permissions.has(permission);
  }

  hasAnyPermission(effective: EffectivePermissionsResult, permissions: string[]): boolean {
    return permissions.some((p) => this.hasPermission(effective, p));
  }

  hasAllPermissions(effective: EffectivePermissionsResult, permissions: string[]): boolean {
    return permissions.every((p) => this.hasPermission(effective, p));
  }

  canAccessBranch(effective: EffectivePermissionsResult, branchId: string): boolean {
    if (effective.seesAllBranches) return true;
    return effective.branches.includes(branchId);
  }

  // ─── Internal helpers ──────────────────────────────────────────

  private async loadRolePermissions(roleId: string): Promise<string[]> {
    const rows: Array<{ key: string }> = await this.permRepo.query(
      `SELECT p.key FROM permissions p
         INNER JOIN role_permissions rp ON rp.permission_id = p.id
         WHERE rp.role_id = $1`,
      [roleId],
    );
    return rows.map((r) => r.key);
  }

  private async loadAllTenantPermissionKeys(): Promise<string[]> {
    const rows: Array<{ key: string }> = await this.permRepo.query(
      `SELECT key FROM permissions WHERE is_platform_only = false`,
    );
    return rows.map((r) => r.key);
  }

  private writeActionCache: Set<string> | null = null;
  private async loadWriteActionKeys(): Promise<Set<string>> {
    if (this.writeActionCache) return this.writeActionCache;
    const rows: Array<{ key: string }> = await this.permRepo.query(
      `SELECT key FROM permissions WHERE is_write_action = true`,
    );
    this.writeActionCache = new Set(rows.map((r) => r.key));
    return this.writeActionCache;
  }
}
