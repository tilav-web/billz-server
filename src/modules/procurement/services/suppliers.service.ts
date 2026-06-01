import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

import { Supplier } from '../entities/supplier.entity';

@Injectable()
export class SuppliersService {
  constructor(@InjectRepository(Supplier) private readonly repo: Repository<Supplier>) {}

  async list(tenantId: string, search?: string): Promise<Supplier[]> {
    const qb = this.repo.createQueryBuilder('s').where('s.tenant_id = :t', { t: tenantId });
    if (search) {
      qb.andWhere('(s.name ILIKE :q OR s.phone ILIKE :q OR s.code ILIKE :q)', { q: `%${search}%` });
    }
    return qb.orderBy('s.name', 'ASC').take(200).getMany();
  }

  async findById(tenantId: string, id: string): Promise<Supplier> {
    const s = await this.repo.findOne({ where: { id, tenantId } });
    if (!s)
      throw new NotFoundException({ code: 'SUPPLIER_NOT_FOUND', message: "Ta'minotchi topilmadi" });
    return s;
  }

  async create(
    tenantId: string,
    input: {
      name: string;
      phone?: string;
      email?: string;
      inn?: string;
      address?: string;
      contactPerson?: string;
      note?: string;
    },
  ): Promise<Supplier> {
    const code = await this.generateCode(tenantId);
    const s = this.repo.create({
      tenantId,
      code,
      name: input.name,
      phone: input.phone ?? null,
      email: input.email ?? null,
      inn: input.inn ?? null,
      address: input.address ?? null,
      contactPerson: input.contactPerson ?? null,
      note: input.note ?? null,
      balance: '0',
      isActive: true,
    });
    return this.repo.save(s);
  }

  async update(
    tenantId: string,
    id: string,
    input: Partial<
      Pick<
        Supplier,
        'name' | 'phone' | 'email' | 'inn' | 'address' | 'contactPerson' | 'note' | 'isActive'
      >
    >,
  ): Promise<Supplier> {
    const s = await this.findById(tenantId, id);
    Object.assign(s, input);
    return this.repo.save(s);
  }

  /**
   * Balansni o'zgartirish (tranzaksiya ichida).
   * delta > 0 → biz qarzdor bo'lamiz (qarz oshadi). delta < 0 → qarz kamayadi.
   */
  async adjustBalance(
    em: EntityManager,
    tenantId: string,
    supplierId: string,
    delta: number,
  ): Promise<void> {
    await em
      .createQueryBuilder()
      .update(Supplier)
      .set({ balance: () => `balance + ${delta}` })
      .where('id = :id AND tenant_id = :t', { id: supplierId, t: tenantId })
      .execute();
  }

  private async generateCode(tenantId: string): Promise<string> {
    const count = await this.repo.count({ where: { tenantId } });
    return `SUP-${(count + 1).toString().padStart(4, '0')}`;
  }
}
