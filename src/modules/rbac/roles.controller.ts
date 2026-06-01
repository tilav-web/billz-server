import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { CurrentTenantId, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { AuthUser } from '../../common/types/auth-user.type';
import { AuditService } from '../audit/audit.service';
import { RolesService } from './roles.service';
import {
  CloneRoleDto,
  CreateRoleDto,
  ReplaceRolePermissionsDto,
  UpdateRoleDto,
} from './dto/create-role.dto';

@ApiTags('rbac')
@ApiBearerAuth('access-token')
@Controller()
export class RolesController {
  constructor(
    private readonly roles: RolesService,
    private readonly audit: AuditService,
  ) {}

  @Get('roles')
  @ApiOperation({ summary: "Rollar ro'yxati (tizim + custom)" })
  @Permissions('role.read')
  async list(@CurrentTenantId() tenantId: string) {
    return this.roles.listForTenant(tenantId);
  }

  @Get('roles/:id')
  @ApiOperation({ summary: "Rol detali (permission ro'yxati bilan)" })
  @Permissions('role.read')
  async detail(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    const role = await this.roles.getRoleWithPermissions(id, tenantId);
    return {
      id: role.id,
      name: role.name,
      description: role.description,
      isSystem: role.isSystem,
      isPlatformRole: role.isPlatformRole,
      isOwnerRole: role.isOwnerRole,
      tenantId: role.tenantId,
      permissions: (role.permissions ?? []).map((p) => p.key),
    };
  }

  @Post('roles')
  @ApiOperation({ summary: 'Custom rol yaratish' })
  @Permissions('role.manage')
  async create(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateRoleDto,
  ) {
    const role = await this.roles.createCustom(tenantId, {
      name: dto.name,
      description: dto.description,
      permissions: dto.permissions,
    });
    await this.audit.log({
      tenantId,
      actorUserId: actor.userId,
      action: 'role.created',
      targetType: 'role',
      targetId: role.id,
      targetLabel: role.name,
      payload: { permissions: dto.permissions ?? [] },
    });
    return { id: role.id, name: role.name };
  }

  @Post('roles/:id/clone')
  @ApiOperation({ summary: 'Rolni klonlash (asosan tizim rolidan)' })
  @Permissions('role.manage')
  async clone(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: CloneRoleDto,
  ) {
    const role = await this.roles.cloneRole(tenantId, id, dto);
    await this.audit.log({
      tenantId,
      actorUserId: actor.userId,
      action: 'role.cloned',
      targetType: 'role',
      targetId: role.id,
      targetLabel: role.name,
      payload: { sourceRoleId: id },
    });
    return { id: role.id, name: role.name };
  }

  @Patch('roles/:id')
  @ApiOperation({ summary: 'Custom rolni yangilash' })
  @Permissions('role.manage')
  async update(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateRoleDto,
  ) {
    const role = await this.roles.updateCustom(tenantId, id, dto);
    await this.audit.log({
      tenantId,
      actorUserId: actor.userId,
      action: 'role.updated',
      targetType: 'role',
      targetId: id,
      payload: { ...dto },
    });
    return role;
  }

  @Patch('roles/:id/permissions')
  @ApiOperation({ summary: "Rol permissionlarini to'liq almashtirish" })
  @Permissions('role.manage')
  async replacePerms(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: ReplaceRolePermissionsDto,
  ) {
    const role = await this.roles.replacePermissions(tenantId, id, dto.permissions);
    await this.audit.log({
      tenantId,
      actorUserId: actor.userId,
      action: 'role.permissions_replaced',
      targetType: 'role',
      targetId: id,
      payload: { permissions: dto.permissions },
    });
    return { id: role.id, permissionCount: (role.permissions ?? []).length };
  }

  @Delete('roles/:id')
  @HttpCode(204)
  @ApiOperation({ summary: "Custom rolni o'chirish" })
  @Permissions('role.manage')
  async remove(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUuidPipe) id: string,
  ): Promise<void> {
    await this.roles.deleteCustom(tenantId, id);
    await this.audit.log({
      tenantId,
      actorUserId: actor.userId,
      action: 'role.deleted',
      targetType: 'role',
      targetId: id,
    });
  }

  @Get('permissions')
  @ApiOperation({ summary: "Permissionlar (matritsa UI uchun, kategoriyalar bo'yicha)" })
  @ApiQuery({ name: 'includePlatform', required: false, type: Boolean })
  @Permissions('role.read')
  async listPermissions(@Query('includePlatform') include?: string) {
    return this.roles.listPermissionsGrouped({ includePlatform: include === 'true' });
  }
}
