import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { Tenant, TenantStatus } from './entities/tenant.entity';
import { TenantSubscription } from './entities/tenant-subscription.entity';
import { TenantSettings } from './entities/tenant-settings.entity';
import { Branch } from '../branches/entities/branch.entity';
import { TenantUser } from '../users/entities/tenant-user.entity';
import { User } from '../users/entities/user.entity';
import { RolesService } from '../rbac/roles.service';
import { addMillis } from '../../common/utils/duration.util';

const TRIAL_DAYS = 14;

export interface CreateTenantInput {
  name: string;
  ownerUserId: string;
  legalName?: string | null;
  inn?: string | null;
  email?: string | null;
  phone?: string | null;
  language?: string;
  timezone?: string;
  branch?: { name: string; address?: string };
}

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(Tenant) private readonly tenantRepo: Repository<Tenant>,
    @InjectRepository(TenantSubscription)
    private readonly subRepo: Repository<TenantSubscription>,
    @InjectRepository(TenantSettings)
    private readonly settingsRepo: Repository<TenantSettings>,
    @InjectRepository(Branch) private readonly branchRepo: Repository<Branch>,
    @InjectRepository(TenantUser) private readonly tuRepo: Repository<TenantUser>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    private readonly rolesService: RolesService,
    private readonly dataSource: DataSource,
    private readonly events: EventEmitter2,
  ) {}

  async findById(id: string): Promise<Tenant> {
    const tenant = await this.tenantRepo.findOne({
      where: { id },
      relations: ['subscription', 'settings'],
    });
    if (!tenant) {
      throw new NotFoundException({ code: 'TENANT_NOT_FOUND', message: 'Kompaniya topilmadi' });
    }
    return tenant;
  }

  /**
   * Yangi tenant yaratish — atomik:
   *   1. tenants
   *   2. tenant_subscriptions (trial)
   *   3. tenant_settings (default)
   *   4. branches (asosiy filial)
   *   5. tenant_users (owner role)
   *   6. user_branches (asosiy filial avto-biriktirish)
   *   7. tenants.owner_user_id update
   */
  async createTenantWithOwner(input: CreateTenantInput): Promise<{
    tenant: Tenant;
    branch: Branch;
    tenantUser: TenantUser;
  }> {
    const ownerRole = await this.rolesService.findSystemRoleByName('owner');

    const result = await this.dataSource.transaction(async (em) => {
      const tenant = em.create(Tenant, {
        name: input.name,
        legalName: input.legalName ?? null,
        inn: input.inn ?? null,
        email: input.email ?? null,
        phone: input.phone ?? null,
        language: input.language ?? 'uz',
        timezone: input.timezone ?? 'Asia/Tashkent',
        status: 'trial' as TenantStatus,
        trialEndsAt: addMillis(new Date(), TRIAL_DAYS * 24 * 60 * 60 * 1000),
        ownerUserId: input.ownerUserId,
      });
      await em.save(tenant);

      const now = new Date();
      const sub = em.create(TenantSubscription, {
        tenantId: tenant.id,
        planCode: 'trial',
        billingPeriod: 'monthly',
        status: 'trial',
        currentPeriodStart: now,
        currentPeriodEnd: addMillis(now, TRIAL_DAYS * 24 * 60 * 60 * 1000),
      });
      await em.save(sub);

      const settings = em.create(TenantSettings, {
        tenantId: tenant.id,
      });
      await em.save(settings);

      const branch = em.create(Branch, {
        tenantId: tenant.id,
        name: input.branch?.name ?? `${input.name} — asosiy filial`,
        address: input.branch?.address ?? null,
        isMain: true,
        isActive: true,
        timezone: input.timezone ?? 'Asia/Tashkent',
      });
      await em.save(branch);

      const tu = em.create(TenantUser, {
        tenantId: tenant.id,
        userId: input.ownerUserId,
        roleId: ownerRole.id,
        isActive: true,
        joinedAt: now,
        invitedAt: now,
      });
      await em.save(tu);

      await em.query(
        `INSERT INTO user_branches (tenant_user_id, branch_id, is_default) VALUES ($1, $2, true)`,
        [tu.id, branch.id],
      );

      return { tenant, branch, tenantUser: tu };
    });

    // Tranzaksiyadan keyin — default to'lov usullari (tenant) va ombor/kassa (branch) uchun eventlar
    this.events.emit('tenant.created', { tenantId: result.tenant.id });
    this.events.emit('branch.created', {
      tenantId: result.tenant.id,
      branchId: result.branch.id,
      branchName: result.branch.name,
    });

    return result;
  }

  async updateTenant(
    id: string,
    patch: Partial<
      Pick<
        Tenant,
        'name' | 'legalName' | 'inn' | 'email' | 'phone' | 'language' | 'timezone' | 'logoUrl'
      >
    >,
  ): Promise<Tenant> {
    const tenant = await this.findById(id);
    Object.assign(tenant, patch);
    return this.tenantRepo.save(tenant);
  }

  async transferOwnership(tenantId: string, newOwnerUserId: string): Promise<void> {
    const tenant = await this.findById(tenantId);
    const ownerRole = await this.rolesService.findSystemRoleByName('owner');
    const adminRole = await this.rolesService.findSystemRoleByName('admin');

    const newOwnerTu = await this.tuRepo.findOne({
      where: { tenantId, userId: newOwnerUserId, isActive: true },
    });
    if (!newOwnerTu) {
      throw new BadRequestException({
        code: 'NEW_OWNER_NOT_MEMBER',
        message: "Yangi owner avval tenant-da faol a'zo bo'lishi kerak",
      });
    }

    await this.dataSource.transaction(async (em) => {
      // Hozirgi ownerni admin qilamiz
      if (tenant.ownerUserId) {
        await em.update(
          TenantUser,
          { tenantId, userId: tenant.ownerUserId },
          { roleId: adminRole.id },
        );
      }
      // Yangi ownerga rol berish
      await em.update(TenantUser, { id: newOwnerTu.id }, { roleId: ownerRole.id });
      await em.update(Tenant, { id: tenantId }, { ownerUserId: newOwnerUserId });
    });
  }

  async expireTrialsCron(): Promise<number> {
    const now = new Date();
    const result = await this.tenantRepo
      .createQueryBuilder()
      .update(Tenant)
      .set({ status: 'suspended', suspendedAt: now })
      .where('status = :status AND trial_ends_at < :now', { status: 'trial', now })
      .execute();
    return result.affected ?? 0;
  }
}
