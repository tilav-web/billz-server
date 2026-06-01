import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Brand } from '../entities/brand.entity';
import { ensureUniqueSlug, slugify } from '../../../common/utils/slug.util';

@Injectable()
export class BrandsService {
  constructor(@InjectRepository(Brand) private readonly repo: Repository<Brand>) {}

  async list(tenantId: string): Promise<Brand[]> {
    return this.repo.find({ where: { tenantId }, order: { name: 'ASC' } });
  }

  async create(
    tenantId: string,
    input: { name: string; logoUrl?: string | null; country?: string | null },
  ): Promise<Brand> {
    const slug = await ensureUniqueSlug(slugify(input.name), async (s) => {
      const c = await this.repo.count({ where: { tenantId, slug: s } });
      return c > 0;
    });
    const brand = this.repo.create({
      tenantId,
      name: input.name,
      slug,
      logoUrl: input.logoUrl ?? null,
      country: input.country ?? null,
      isActive: true,
    });
    return this.repo.save(brand);
  }

  async update(
    tenantId: string,
    id: string,
    input: Partial<{
      name: string;
      logoUrl: string | null;
      country: string | null;
      isActive: boolean;
    }>,
  ): Promise<Brand> {
    const brand = await this.repo.findOne({ where: { id, tenantId } });
    if (!brand)
      throw new NotFoundException({ code: 'BRAND_NOT_FOUND', message: 'Brend topilmadi' });
    Object.assign(brand, input);
    return this.repo.save(brand);
  }

  async remove(tenantId: string, id: string): Promise<void> {
    const brand = await this.repo.findOne({ where: { id, tenantId } });
    if (!brand)
      throw new NotFoundException({ code: 'BRAND_NOT_FOUND', message: 'Brend topilmadi' });
    // Mahsulotlarda ishlatilganmi?
    const usage: Array<{ count: string }> = await this.repo.query(
      `SELECT COUNT(*)::text AS count FROM products WHERE tenant_id = $1 AND brand_id = $2`,
      [tenantId, id],
    );
    if (parseInt(usage[0].count, 10) > 0) {
      throw new BadRequestException({
        code: 'BRAND_IN_USE',
        message: 'Brend mahsulotlarda ishlatilmoqda',
      });
    }
    await this.repo.softDelete(id);
  }
}
