import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';

import { Warehouse } from '../entities/warehouse.entity';

@Injectable()
export class WarehousesService {
  constructor(@InjectRepository(Warehouse) private readonly repo: Repository<Warehouse>) {}

  async list(tenantId: string, branchId?: string): Promise<Warehouse[]> {
    const qb = this.repo.createQueryBuilder('w').where('w.tenant_id = :t', { t: tenantId });
    if (branchId) qb.andWhere('w.branch_id = :b', { b: branchId });
    return qb.orderBy('w.is_default', 'DESC').addOrderBy('w.name', 'ASC').getMany();
  }

  async findById(tenantId: string, id: string): Promise<Warehouse> {
    const w = await this.repo.findOne({ where: { id, tenantId } });
    if (!w)
      throw new NotFoundException({ code: 'WAREHOUSE_NOT_FOUND', message: 'Ombor topilmadi' });
    return w;
  }

  async findDefaultForBranch(tenantId: string, branchId: string): Promise<Warehouse | null> {
    return this.repo.findOne({ where: { tenantId, branchId, isDefault: true } });
  }

  /** Berilgan filiallarga tegishli ombor IDlari (branch-scope filter uchun). */
  async listIdsForBranches(tenantId: string, branchIds: string[]): Promise<string[]> {
    if (branchIds.length === 0) return [];
    const rows = await this.repo.find({
      where: { tenantId, branchId: In(branchIds) },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  async create(
    tenantId: string,
    input: { branchId: string; name: string; code?: string; isDefault?: boolean },
  ): Promise<Warehouse> {
    const code = input.code ?? (await this.generateCode(tenantId));
    const exists = await this.repo.findOne({ where: { tenantId, code } });
    if (exists) {
      throw new BadRequestException({
        code: 'WAREHOUSE_CODE_TAKEN',
        message: 'Bunday kodli ombor bor',
      });
    }
    if (input.isDefault) {
      await this.repo.update(
        { tenantId, branchId: input.branchId, isDefault: true },
        { isDefault: false },
      );
    }
    const w = this.repo.create({
      tenantId,
      branchId: input.branchId,
      code,
      name: input.name,
      isDefault: input.isDefault ?? false,
      isActive: true,
    });
    return this.repo.save(w);
  }

  /**
   * Branch yaratilganda chaqiriladi — default ombor avto-yaratish.
   * EntityManager beriladi (branch yaratish tranzaksiyasi ichida).
   */
  async ensureDefaultForBranch(
    em: EntityManager,
    tenantId: string,
    branchId: string,
    branchName: string,
  ): Promise<Warehouse> {
    const existing = await em.findOne(Warehouse, {
      where: { tenantId, branchId, isDefault: true },
    });
    if (existing) return existing;
    const count = await em.count(Warehouse, { where: { tenantId } });
    const code = `WH-${(count + 1).toString().padStart(3, '0')}`;
    const w = em.create(Warehouse, {
      tenantId,
      branchId,
      code,
      name: `${branchName} ombori`,
      isDefault: true,
      isActive: true,
    });
    return em.save(w);
  }

  private async generateCode(tenantId: string): Promise<string> {
    const count = await this.repo.count({ where: { tenantId } });
    return `WH-${(count + 1).toString().padStart(3, '0')}`;
  }
}
