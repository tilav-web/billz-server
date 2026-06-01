import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

import { Customer } from '../entities/customer.entity';
import { normalizePhone } from '../../../common/utils/phone.util';

export interface CreateCustomerInput {
  fullName: string;
  phone?: string;
  email?: string;
  cardNumber?: string;
  gender?: 'male' | 'female' | 'unknown';
  birthDate?: string;
  groupId?: string;
  note?: string;
}

@Injectable()
export class CustomersService {
  constructor(@InjectRepository(Customer) private readonly repo: Repository<Customer>) {}

  async findById(tenantId: string, id: string): Promise<Customer> {
    const c = await this.repo.findOne({ where: { id, tenantId } });
    if (!c) throw new NotFoundException({ code: 'CUSTOMER_NOT_FOUND', message: 'Mijoz topilmadi' });
    return c;
  }

  /** Tez qidiruv: telefon, ism, karta raqami (pg ILIKE). */
  async search(
    tenantId: string,
    query: string,
    opts: { page: number; limit: number },
  ): Promise<{ items: Customer[]; total: number }> {
    const qb = this.repo.createQueryBuilder('c').where('c.tenant_id = :t', { t: tenantId });
    if (query && query.trim().length > 0) {
      const q = `%${query.trim()}%`;
      qb.andWhere(
        '(c.full_name ILIKE :q OR c.phone ILIKE :q OR c.card_number ILIKE :q OR c.email ILIKE :q)',
        { q },
      );
    }
    const total = await qb.getCount();
    qb.orderBy('c.last_sale_at', 'DESC', 'NULLS LAST')
      .addOrderBy('c.created_at', 'DESC')
      .skip((opts.page - 1) * opts.limit)
      .take(opts.limit);
    const items = await qb.getMany();
    return { items, total };
  }

  async create(tenantId: string, input: CreateCustomerInput): Promise<Customer> {
    const phone = input.phone ? normalizePhone(input.phone) : null;
    if (input.phone && !phone) {
      throw new BadRequestException({ code: 'INVALID_PHONE', message: "Telefon noto'g'ri" });
    }
    if (phone) {
      const exists = await this.repo.findOne({ where: { tenantId, phone } });
      if (exists) {
        throw new BadRequestException({
          code: 'CUSTOMER_PHONE_TAKEN',
          message: "Bu telefon allaqachon ro'yxatda",
        });
      }
    }
    return this.repo.save(
      this.repo.create({
        tenantId,
        fullName: input.fullName,
        phone,
        email: input.email ?? null,
        cardNumber: input.cardNumber ?? null,
        gender: input.gender ?? 'unknown',
        birthDate: input.birthDate ?? null,
        groupId: input.groupId ?? null,
        note: input.note ?? null,
      }),
    );
  }

  async update(
    tenantId: string,
    id: string,
    input: Partial<CreateCustomerInput>,
  ): Promise<Customer> {
    const c = await this.findById(tenantId, id);
    if (input.phone !== undefined) {
      const phone = input.phone ? normalizePhone(input.phone) : null;
      if (input.phone && !phone) {
        throw new BadRequestException({ code: 'INVALID_PHONE', message: "Telefon noto'g'ri" });
      }
      if (phone && phone !== c.phone) {
        const dup = await this.repo.findOne({ where: { tenantId, phone } });
        if (dup)
          throw new BadRequestException({ code: 'CUSTOMER_PHONE_TAKEN', message: 'Telefon band' });
      }
      c.phone = phone;
    }
    if (input.fullName !== undefined) c.fullName = input.fullName;
    if (input.email !== undefined) c.email = input.email ?? null;
    if (input.cardNumber !== undefined) c.cardNumber = input.cardNumber ?? null;
    if (input.gender !== undefined) c.gender = input.gender;
    if (input.birthDate !== undefined) c.birthDate = input.birthDate ?? null;
    if (input.groupId !== undefined) c.groupId = input.groupId ?? null;
    if (input.note !== undefined) c.note = input.note ?? null;
    return this.repo.save(c);
  }

  async remove(tenantId: string, id: string): Promise<void> {
    await this.findById(tenantId, id);
    await this.repo.softDelete(id);
  }

  /** sale.completed listener chaqiradi — statistikani yangilash. */
  async recordSale(
    em: EntityManager,
    tenantId: string,
    customerId: string,
    saleTotal: number,
    saleAt: Date,
  ): Promise<void> {
    await em
      .createQueryBuilder()
      .update(Customer)
      .set({
        totalSpent: () => `total_spent + ${saleTotal}`,
        salesCount: () => 'sales_count + 1',
        lastSaleAt: saleAt,
      })
      .where('id = :id AND tenant_id = :t', { id: customerId, t: tenantId })
      .execute();
  }
}
