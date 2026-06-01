import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { Unit, UnitType } from '../entities/unit.entity';

@Injectable()
export class UnitsService {
  constructor(@InjectRepository(Unit) private readonly repo: Repository<Unit>) {}

  /** Tenant uchun ko'rinadigan birliklar: tizim default + tenant custom. */
  async list(tenantId: string): Promise<Unit[]> {
    return this.repo
      .createQueryBuilder('u')
      .where('u.tenant_id = :t OR u.tenant_id IS NULL', { t: tenantId })
      .orderBy('u.is_system', 'DESC')
      .addOrderBy('u.name', 'ASC')
      .getMany();
  }

  async create(
    tenantId: string,
    input: {
      code: string;
      name: string;
      shortName: string;
      unitType?: UnitType;
      allowFractional?: boolean;
      precision?: number;
    },
  ): Promise<Unit> {
    const exists = await this.repo.findOne({ where: { tenantId, code: input.code } });
    if (exists) {
      throw new BadRequestException({
        code: 'UNIT_CODE_TAKEN',
        message: 'Bunday kodli birlik bor',
      });
    }
    const unit = this.repo.create({
      tenantId,
      code: input.code,
      name: input.name,
      shortName: input.shortName,
      unitType: input.unitType ?? 'piece',
      allowFractional: input.allowFractional ?? false,
      precision: input.precision ?? 0,
      isSystem: false,
    });
    return this.repo.save(unit);
  }

  async update(
    tenantId: string,
    id: string,
    input: Partial<Pick<Unit, 'name' | 'shortName' | 'allowFractional' | 'precision'>>,
  ): Promise<Unit> {
    const unit = await this.repo.findOne({ where: { id, tenantId } });
    if (!unit) throw new NotFoundException({ code: 'UNIT_NOT_FOUND', message: 'Birlik topilmadi' });
    Object.assign(unit, input);
    return this.repo.save(unit);
  }

  async findById(tenantId: string, id: string): Promise<Unit> {
    const unit = await this.repo
      .createQueryBuilder('u')
      .where('u.id = :id AND (u.tenant_id = :t OR u.tenant_id IS NULL)', { id, t: tenantId })
      .getOne();
    if (!unit) throw new NotFoundException({ code: 'UNIT_NOT_FOUND', message: 'Birlik topilmadi' });
    return unit;
  }

  /** Tizim default birliklar — seed orqali yaratiladi (Sprint 2 seedida). */
  async findSystemByCode(code: string): Promise<Unit | null> {
    return this.repo.findOne({ where: { code, tenantId: IsNull(), isSystem: true } });
  }
}
