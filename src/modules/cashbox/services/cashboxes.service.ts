import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

import { Cashbox } from '../entities/cashbox.entity';

@Injectable()
export class CashboxesService {
  constructor(@InjectRepository(Cashbox) private readonly repo: Repository<Cashbox>) {}

  async list(tenantId: string, branchId?: string): Promise<Cashbox[]> {
    const qb = this.repo.createQueryBuilder('c').where('c.tenant_id = :t', { t: tenantId });
    if (branchId) qb.andWhere('c.branch_id = :b', { b: branchId });
    return qb.orderBy('c.is_default', 'DESC').addOrderBy('c.name', 'ASC').getMany();
  }

  async findById(tenantId: string, id: string): Promise<Cashbox> {
    const c = await this.repo.findOne({ where: { id, tenantId } });
    if (!c) throw new NotFoundException({ code: 'CASHBOX_NOT_FOUND', message: 'Kassa topilmadi' });
    return c;
  }

  async create(
    tenantId: string,
    input: { branchId: string; name: string; code?: string; isDefault?: boolean },
  ): Promise<Cashbox> {
    const code = input.code ?? (await this.generateCode(tenantId));
    const exists = await this.repo.findOne({ where: { tenantId, code } });
    if (exists) {
      throw new BadRequestException({
        code: 'CASHBOX_CODE_TAKEN',
        message: 'Bunday kodli kassa bor',
      });
    }
    if (input.isDefault) {
      await this.repo.update(
        { tenantId, branchId: input.branchId, isDefault: true },
        { isDefault: false },
      );
    }
    const c = this.repo.create({
      tenantId,
      branchId: input.branchId,
      code,
      name: input.name,
      isDefault: input.isDefault ?? false,
      isActive: true,
    });
    return this.repo.save(c);
  }

  async ensureDefaultForBranch(
    em: EntityManager,
    tenantId: string,
    branchId: string,
    branchName: string,
  ): Promise<Cashbox> {
    const existing = await em.findOne(Cashbox, { where: { tenantId, branchId, isDefault: true } });
    if (existing) return existing;
    const count = await em.count(Cashbox, { where: { tenantId } });
    const code = `CB-${(count + 1).toString().padStart(3, '0')}`;
    const c = em.create(Cashbox, {
      tenantId,
      branchId,
      code,
      name: `${branchName} kassasi`,
      isDefault: true,
      isActive: true,
    });
    return em.save(c);
  }

  async findDefaultForBranch(tenantId: string, branchId: string): Promise<Cashbox | null> {
    return this.repo.findOne({ where: { tenantId, branchId, isDefault: true } });
  }

  private async generateCode(tenantId: string): Promise<string> {
    const count = await this.repo.count({ where: { tenantId } });
    return `CB-${(count + 1).toString().padStart(3, '0')}`;
  }
}
