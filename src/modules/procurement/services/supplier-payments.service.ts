import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { SupplierPayment, SupplierPaymentDirection } from '../entities/supplier-payment.entity';
import { SuppliersService } from './suppliers.service';

@Injectable()
export class SupplierPaymentsService {
  constructor(
    @InjectRepository(SupplierPayment) private readonly repo: Repository<SupplierPayment>,
    private readonly suppliers: SuppliersService,
    private readonly dataSource: DataSource,
  ) {}

  async list(tenantId: string, supplierId: string): Promise<SupplierPayment[]> {
    return this.repo.find({
      where: { tenantId, supplierId },
      order: { createdAt: 'DESC' },
      take: 200,
    });
  }

  /**
   * To'lov yaratish va supplier balansini yangilash.
   * - payment: biz qarzni to'ladik → balance -= amount
   * - advance: oldindan to'lov → balance -= amount
   * - refund: ta'minotchi qaytardi → balance += amount
   */
  async create(
    tenantId: string,
    input: {
      supplierId: string;
      direction?: SupplierPaymentDirection;
      amount: number;
      method?: string;
      note?: string;
      actorUserId?: string;
    },
  ): Promise<SupplierPayment> {
    const direction = input.direction ?? 'payment';
    return this.dataSource.transaction(async (em) => {
      await this.suppliers.findById(tenantId, input.supplierId);
      const payment = em.create(SupplierPayment, {
        tenantId,
        supplierId: input.supplierId,
        direction,
        amount: input.amount.toFixed(2),
        method: input.method ?? 'cash',
        note: input.note ?? null,
        createdById: input.actorUserId ?? null,
      });
      await em.save(payment);

      const delta = direction === 'refund' ? input.amount : -input.amount;
      await this.suppliers.adjustBalance(em, tenantId, input.supplierId, delta);
      return payment;
    });
  }
}
