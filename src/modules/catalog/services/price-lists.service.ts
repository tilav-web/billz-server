import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { PriceList } from '../entities/price-list.entity';
import { ProductPrice } from '../entities/product-price.entity';

@Injectable()
export class PriceListsService {
  constructor(
    @InjectRepository(PriceList) private readonly repo: Repository<PriceList>,
    @InjectRepository(ProductPrice) private readonly priceRepo: Repository<ProductPrice>,
  ) {}

  async list(tenantId: string): Promise<PriceList[]> {
    return this.repo.find({
      where: { tenantId },
      order: { isDefault: 'DESC', name: 'ASC' },
    });
  }

  async findById(tenantId: string, id: string): Promise<PriceList> {
    const p = await this.repo.findOne({ where: { id, tenantId } });
    if (!p)
      throw new NotFoundException({
        code: 'PRICE_LIST_NOT_FOUND',
        message: "Narx ro'yxati topilmadi",
      });
    return p;
  }

  async findDefault(tenantId: string): Promise<PriceList | null> {
    return this.repo.findOne({ where: { tenantId, isDefault: true } });
  }

  async create(
    tenantId: string,
    input: {
      code: string;
      name: string;
      currency?: string;
      isDefault?: boolean;
      description?: string;
    },
  ): Promise<PriceList> {
    const exists = await this.repo.findOne({ where: { tenantId, code: input.code } });
    if (exists) {
      throw new BadRequestException({
        code: 'CODE_TAKEN',
        message: "Bunday kodli narx ro'yxati bor",
      });
    }
    if (input.isDefault) {
      await this.repo.update({ tenantId, isDefault: true }, { isDefault: false });
    }
    const pl = this.repo.create({
      tenantId,
      code: input.code,
      name: input.name,
      currency: input.currency ?? 'UZS',
      isDefault: input.isDefault ?? false,
      isActive: true,
      description: input.description ?? null,
    });
    return this.repo.save(pl);
  }

  async update(
    tenantId: string,
    id: string,
    input: Partial<Pick<PriceList, 'name' | 'description' | 'isActive' | 'isDefault'>>,
  ): Promise<PriceList> {
    const pl = await this.findById(tenantId, id);
    if (input.isDefault === true && !pl.isDefault) {
      await this.repo.update({ tenantId, isDefault: true }, { isDefault: false });
    }
    Object.assign(pl, input);
    return this.repo.save(pl);
  }

  async remove(tenantId: string, id: string): Promise<void> {
    const pl = await this.findById(tenantId, id);
    if (pl.isDefault) {
      throw new BadRequestException({
        code: 'CANNOT_DELETE_DEFAULT',
        message: "Default narx ro'yxatini o'chirib bo'lmaydi",
      });
    }
    const inUse: Array<{ count: string }> = await this.priceRepo.query(
      `SELECT COUNT(*)::text AS count FROM product_prices WHERE price_list_id = $1`,
      [id],
    );
    if (parseInt(inUse[0].count, 10) > 0) {
      throw new BadRequestException({
        code: 'PRICE_LIST_IN_USE',
        message: "Narx ro'yxati ishlatilmoqda",
      });
    }
    await this.repo.softDelete(id);
  }

  /** Yangi tenant uchun "Chakana" default narx ro'yxatini avto-yaratish (tenant creation hook). */
  async ensureDefaultForTenant(tenantId: string): Promise<PriceList> {
    const existing = await this.repo.findOne({ where: { tenantId, isDefault: true } });
    if (existing) return existing;
    const pl = this.repo.create({
      tenantId,
      code: 'retail',
      name: 'Chakana',
      currency: 'UZS',
      isDefault: true,
      isActive: true,
      description: "Default chakana savdo narx ro'yxati",
    });
    return this.repo.save(pl);
  }
}
