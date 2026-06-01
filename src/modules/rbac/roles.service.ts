import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';

import { Permission } from './entities/permission.entity';
import { Role } from './entities/role.entity';

export interface RoleListItem {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  isPlatformRole: boolean;
  isOwnerRole: boolean;
  tenantId: string | null;
  permissionCount: number;
}

export interface PermissionGroupView {
  key: string;
  label: string;
  resources: Array<{
    key: string;
    label: string;
    actions: Array<{ key: string; label: string; permission: string; isWriteAction: boolean }>;
  }>;
}

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role) private readonly roleRepo: Repository<Role>,
    @InjectRepository(Permission) private readonly permRepo: Repository<Permission>,
  ) {}

  // ─── System rolini olish (login paytida) ─────────────────────────
  async findSystemRoleByName(name: string): Promise<Role> {
    const role = await this.roleRepo.findOne({
      where: { name, isSystem: true, tenantId: IsNull() },
    });
    if (!role) {
      throw new NotFoundException({
        code: 'SYSTEM_ROLE_NOT_FOUND',
        message: `Tizim roli yo'q: ${name}`,
      });
    }
    return role;
  }

  async findById(id: string): Promise<Role> {
    const role = await this.roleRepo.findOne({ where: { id }, relations: ['permissions'] });
    if (!role) {
      throw new NotFoundException({ code: 'ROLE_NOT_FOUND', message: 'Rol topilmadi' });
    }
    return role;
  }

  // ─── Tenant ichidagi rollar ro'yxati ─────────────────────────────
  async listForTenant(tenantId: string): Promise<RoleListItem[]> {
    const rows: Array<{
      id: string;
      name: string;
      description: string | null;
      is_system: boolean;
      is_platform_role: boolean;
      is_owner_role: boolean;
      tenant_id: string | null;
      permission_count: string;
    }> = await this.roleRepo.query(
      `SELECT r.id, r.name, r.description, r.is_system, r.is_platform_role, r.is_owner_role, r.tenant_id,
              COUNT(rp.permission_id)::text AS permission_count
       FROM roles r
       LEFT JOIN role_permissions rp ON rp.role_id = r.id
       WHERE (r.tenant_id = $1 OR (r.is_system = true AND r.is_platform_role = false))
       GROUP BY r.id
       ORDER BY r.is_system DESC, r.name`,
      [tenantId],
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      isSystem: r.is_system,
      isPlatformRole: r.is_platform_role,
      isOwnerRole: r.is_owner_role,
      tenantId: r.tenant_id,
      permissionCount: parseInt(r.permission_count, 10),
    }));
  }

  async getRoleWithPermissions(roleId: string, tenantId: string): Promise<Role> {
    const role = await this.roleRepo.findOne({ where: { id: roleId }, relations: ['permissions'] });
    if (!role) {
      throw new NotFoundException({ code: 'ROLE_NOT_FOUND', message: 'Rol topilmadi' });
    }
    if (role.tenantId && role.tenantId !== tenantId) {
      throw new NotFoundException({ code: 'ROLE_NOT_FOUND', message: 'Rol topilmadi' });
    }
    return role;
  }

  // ─── Custom rol yaratish ─────────────────────────────────────────
  async createCustom(
    tenantId: string,
    input: { name: string; description?: string; permissions: string[] },
  ): Promise<Role> {
    const exists = await this.roleRepo.findOne({ where: { tenantId, name: input.name } });
    if (exists) {
      throw new BadRequestException({
        code: 'ROLE_NAME_TAKEN',
        message: 'Bunday nomli rol allaqachon bor',
      });
    }
    const perms = await this.resolvePermissions(input.permissions);
    const role = this.roleRepo.create({
      tenantId,
      name: input.name,
      description: input.description ?? null,
      isSystem: false,
      isPlatformRole: false,
      isOwnerRole: false,
      permissions: perms,
    });
    return this.roleRepo.save(role);
  }

  // ─── Klonlash (tizim rolidan) ────────────────────────────────────
  async cloneRole(
    tenantId: string,
    sourceRoleId: string,
    input: { name: string; description?: string },
  ): Promise<Role> {
    const source = await this.findById(sourceRoleId);
    const exists = await this.roleRepo.findOne({ where: { tenantId, name: input.name } });
    if (exists) {
      throw new BadRequestException({
        code: 'ROLE_NAME_TAKEN',
        message: 'Bunday nomli rol allaqachon bor',
      });
    }
    const role = this.roleRepo.create({
      tenantId,
      name: input.name,
      description: input.description ?? source.description,
      isSystem: false,
      isPlatformRole: false,
      isOwnerRole: false,
      clonedFromRoleId: source.id,
      permissions: source.permissions ?? [],
    });
    return this.roleRepo.save(role);
  }

  // ─── Custom rolni o'chirish/o'zgartirish ────────────────────────
  async updateCustom(
    tenantId: string,
    roleId: string,
    input: { name?: string; description?: string },
  ): Promise<Role> {
    const role = await this.getRoleWithPermissions(roleId, tenantId);
    if (role.isSystem) {
      throw new BadRequestException({
        code: 'ROLE_IS_SYSTEM',
        message: "Tizim rolini o'zgartirib bo'lmaydi",
      });
    }
    if (input.name) role.name = input.name;
    if (input.description !== undefined) role.description = input.description ?? null;
    return this.roleRepo.save(role);
  }

  async replacePermissions(
    tenantId: string,
    roleId: string,
    permissionKeys: string[],
  ): Promise<Role> {
    const role = await this.getRoleWithPermissions(roleId, tenantId);
    if (role.isSystem) {
      throw new BadRequestException({
        code: 'ROLE_IS_SYSTEM',
        message: "Tizim rolini o'zgartirib bo'lmaydi",
      });
    }
    role.permissions = await this.resolvePermissions(permissionKeys);
    return this.roleRepo.save(role);
  }

  async deleteCustom(tenantId: string, roleId: string): Promise<void> {
    const role = await this.getRoleWithPermissions(roleId, tenantId);
    if (role.isSystem) {
      throw new BadRequestException({
        code: 'ROLE_IS_SYSTEM',
        message: "Tizim rolini o'chirib bo'lmaydi",
      });
    }
    const inUse: Array<{ count: string }> = await this.roleRepo.query(
      `SELECT COUNT(*)::text AS count FROM tenant_users WHERE role_id = $1`,
      [roleId],
    );
    if (parseInt(inUse[0].count, 10) > 0) {
      throw new BadRequestException({
        code: 'ROLE_IN_USE',
        message: "Rol foydalanuvchilarga biriktirilgan, avval ularni boshqa rolga o'tkazing",
      });
    }
    await this.roleRepo.delete(role.id);
  }

  // ─── Permissionlar (matritsa UI uchun) ───────────────────────────
  async listPermissionsGrouped(opts: { includePlatform: boolean }): Promise<PermissionGroupView[]> {
    const where = opts.includePlatform ? '' : 'WHERE is_platform_only = false';
    const rows: Array<{
      key: string;
      label: string;
      group_key: string;
      group_label: string;
      resource: string;
      resource_label: string;
      action: string;
      is_write_action: boolean;
    }> = await this.permRepo.query(
      `SELECT key, label, group_key, group_label, resource, resource_label, action, is_write_action
       FROM permissions
       ${where}
       ORDER BY group_key, resource, action`,
    );

    const groupsMap = new Map<string, PermissionGroupView>();
    for (const r of rows) {
      let g = groupsMap.get(r.group_key);
      if (!g) {
        g = { key: r.group_key, label: r.group_label, resources: [] };
        groupsMap.set(r.group_key, g);
      }
      let res = g.resources.find((x) => x.key === r.resource);
      if (!res) {
        res = { key: r.resource, label: r.resource_label, actions: [] };
        g.resources.push(res);
      }
      res.actions.push({
        key: r.action,
        label: r.label,
        permission: r.key,
        isWriteAction: r.is_write_action,
      });
    }
    return Array.from(groupsMap.values());
  }

  // ─── Internal ────────────────────────────────────────────────────
  private async resolvePermissions(keys: string[]): Promise<Permission[]> {
    if (keys.length === 0) return [];
    const perms = await this.permRepo.find({ where: { key: In(keys) } });
    if (perms.length !== keys.length) {
      const found = new Set(perms.map((p) => p.key));
      const missing = keys.filter((k) => !found.has(k));
      throw new BadRequestException({
        code: 'UNKNOWN_PERMISSION',
        message: `Noma'lum permission(lar): ${missing.join(', ')}`,
      });
    }
    return perms;
  }
}
