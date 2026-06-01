import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { UsersService } from './users.service';
import { InviteUserDto } from './dto/invite-user.dto';
import { UpdateMembershipDto } from './dto/update-membership.dto';
import { AddOverrideDto, SetPinDto, UpdateMeDto } from './dto/update-me.dto';
import { CurrentTenantId, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { AllowWhenPasswordChangeRequired } from '../../common/decorators/allow-password-change.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { AuthUser } from '../../common/types/auth-user.type';
import { PermissionResolverService } from '../rbac/permission-resolver.service';
import { AuditService } from '../audit/audit.service';
import { TenantUser } from './entities/tenant-user.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@ApiTags('users')
@ApiBearerAuth('access-token')
@Controller('users')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly resolver: PermissionResolverService,
    private readonly audit: AuditService,
    @InjectRepository(TenantUser) private readonly tuRepo: Repository<TenantUser>,
  ) {}

  // ─── Self ────────────────────────────────────────────────────────
  @Get('me')
  @AllowWhenPasswordChangeRequired()
  @ApiOperation({ summary: "O'z profilim va memberships" })
  async me(@CurrentUser() user: AuthUser) {
    const u = await this.users.findById(user.userId);
    if (!u) return null;
    return {
      id: u.id,
      fullName: u.fullName,
      phone: u.phone,
      email: u.email,
      avatarUrl: u.avatarUrl,
      language: u.language,
      timezone: u.timezone,
      isPlatformStaff: u.isPlatformStaff,
      platformRole: u.platformRole,
      activeTenantId: user.tenantId,
      activeBranchId: user.branchId,
      mustChangePassword: user.mustChangePassword,
    };
  }

  @Patch('me')
  @ApiOperation({ summary: 'Profil tahrirlash' })
  async updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateMeDto) {
    const updated = await this.users.updateMe(user.userId, dto);
    return { id: updated.id, fullName: updated.fullName };
  }

  @Patch('me/pin')
  @ApiOperation({ summary: "O'z PIN-ni o'rnatish/o'zgartirish" })
  async setMyPin(@CurrentUser() user: AuthUser, @Body() dto: SetPinDto) {
    if (!user.tenantUserId) {
      throw new Error("tenant context yo'q");
    }
    await this.users.setPin(user.tenantUserId, dto.pin);
    return { message: "PIN o'rnatildi" };
  }

  @Get('me/effective-permissions')
  @ApiOperation({ summary: 'Joriy user uchun effective permissionlar' })
  async effective(@CurrentUser() user: AuthUser) {
    if (!user.tenantUserId) {
      return {
        isOwner: false,
        isReadOnly: false,
        role: null,
        branches: [],
        seesAllBranches: false,
        permissions: [],
        platformRole: user.platformRole,
        isPlatformStaff: user.isPlatformStaff,
      };
    }
    const tu = await this.tuRepo.findOne({
      where: { id: user.tenantUserId },
      relations: ['role'],
    });
    if (!tu) return null;
    const eff = await this.resolver.compute({
      tenantUser: tu,
      isPlatformStaff: user.isPlatformStaff,
      platformRole: user.platformRole,
    });
    return {
      isOwner: eff.isOwner,
      isAdmin: eff.isAdmin,
      isReadOnly: eff.isReadOnly,
      role: eff.role,
      branches: eff.branches,
      seesAllBranches: eff.seesAllBranches,
      permissions: Array.from(eff.permissions),
      platformPermissions: Array.from(eff.platformPermissions),
      isPlatformStaff: eff.isPlatformStaff,
      platformRole: eff.platformRole,
    };
  }

  // ─── Tenant userlar ──────────────────────────────────────────────
  @Get()
  @ApiOperation({ summary: 'Kompaniya foydalanuvchilari' })
  @Permissions('user.read')
  async list(@CurrentTenantId() tenantId: string) {
    return this.users.listForTenant(tenantId);
  }

  @Post('invite')
  @ApiOperation({ summary: 'Foydalanuvchini taklif qilish (SMS bilan parol)' })
  @Permissions('user.invite')
  async invite(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() actor: AuthUser,
    @Body() dto: InviteUserDto,
  ) {
    const result = await this.users.invite(tenantId, actor.userId, {
      fullName: dto.fullName,
      phone: dto.phone,
      email: dto.email ?? null,
      roleId: dto.roleId,
      branchIds: dto.branchIds ?? [],
      pin: dto.pin,
      isReadOnly: dto.isReadOnly,
      permissionOverrides: dto.permissionOverrides,
    });
    await this.audit.log({
      tenantId,
      actorUserId: actor.userId,
      action: 'user.invited',
      targetType: 'tenant_user',
      targetId: result.tenantUser.id,
      targetLabel: dto.fullName,
      payload: { roleId: dto.roleId, branchIds: dto.branchIds ?? [], isReadOnly: !!dto.isReadOnly },
    });
    return {
      tenantUserId: result.tenantUser.id,
      userId: result.user.id,
      invitationId: result.invitation.id,
      temporaryPassword: result.temporaryPassword,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: "A'zoligini yangilash (rol, filiallar, holat)" })
  @Permissions('user.manage')
  async updateMembership(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUuidPipe) tenantUserId: string,
    @Body() dto: UpdateMembershipDto,
  ) {
    const tu = await this.users.updateMembership(tenantId, tenantUserId, dto);
    await this.audit.log({
      tenantId,
      actorUserId: actor.userId,
      action: 'membership.updated',
      targetType: 'tenant_user',
      targetId: tu.id,
      payload: { ...dto },
    });
    return { id: tu.id, isActive: tu.isActive, isReadOnly: tu.isReadOnly };
  }

  @Post(':id/permission-overrides')
  @ApiOperation({ summary: "Permission override qo'shish (grant/deny)" })
  @Permissions('user.manage')
  async addOverride(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUuidPipe) tenantUserId: string,
    @Body() dto: AddOverrideDto,
  ) {
    await this.users.addOverride(tenantId, tenantUserId, {
      permission: dto.permission,
      mode: dto.mode,
      reason: dto.reason,
      grantedById: actor.userId,
    });
    await this.audit.log({
      tenantId,
      actorUserId: actor.userId,
      action: 'permission.override_added',
      targetType: 'tenant_user',
      targetId: tenantUserId,
      payload: { permission: dto.permission, mode: dto.mode, reason: dto.reason },
    });
    return { message: "Override qo'shildi" };
  }

  @Delete(':id/permission-overrides/:permission')
  @HttpCode(204)
  @ApiOperation({ summary: "Override o'chirish" })
  @Permissions('user.manage')
  async removeOverride(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUuidPipe) tenantUserId: string,
    @Param('permission') permission: string,
  ): Promise<void> {
    await this.users.removeOverride(tenantId, tenantUserId, permission);
    await this.audit.log({
      tenantId,
      actorUserId: actor.userId,
      action: 'permission.override_removed',
      targetType: 'tenant_user',
      targetId: tenantUserId,
      payload: { permission },
    });
  }
}
