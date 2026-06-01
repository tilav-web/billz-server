import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

import { PaymentMethod } from '../entities/payment-method.entity';

const DEFAULT_METHODS: Array<{
  code: string;
  name: string;
  type: PaymentMethod['type'];
  isCash: boolean;
  sortOrder: number;
}> = [
  { code: 'cash', name: 'Naqd', type: 'cash', isCash: true, sortOrder: 0 },
  { code: 'card', name: 'Plastik karta', type: 'card', isCash: false, sortOrder: 1 },
  { code: 'click', name: 'Click', type: 'online', isCash: false, sortOrder: 2 },
  { code: 'payme', name: 'Payme', type: 'online', isCash: false, sortOrder: 3 },
];

@Injectable()
export class PaymentMethodsService {
  constructor(@InjectRepository(PaymentMethod) private readonly repo: Repository<PaymentMethod>) {}

  async list(tenantId: string): Promise<PaymentMethod[]> {
    return this.repo.find({ where: { tenantId }, order: { sortOrder: 'ASC' } });
  }

  async findByCode(tenantId: string, code: string): Promise<PaymentMethod | null> {
    return this.repo.findOne({ where: { tenantId, code } });
  }

  /** Tenant yaratilganda default to'lov usullarini seed qiladi (event listener chaqiradi). */
  async ensureDefaultsForTenant(em: EntityManager, tenantId: string): Promise<void> {
    for (const m of DEFAULT_METHODS) {
      await em
        .createQueryBuilder()
        .insert()
        .into(PaymentMethod)
        .values({
          tenantId,
          code: m.code,
          name: m.name,
          type: m.type,
          isCash: m.isCash,
          sortOrder: m.sortOrder,
          isActive: true,
        })
        .orIgnore()
        .execute();
    }
  }
}
