import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Attribute, AttributeKind } from '../entities/attribute.entity';
import { AttributeValue } from '../entities/attribute-value.entity';
import { ensureUniqueSlug, slugify } from '../../../common/utils/slug.util';

@Injectable()
export class AttributesService {
  constructor(
    @InjectRepository(Attribute) private readonly repo: Repository<Attribute>,
    @InjectRepository(AttributeValue) private readonly valueRepo: Repository<AttributeValue>,
  ) {}

  async list(tenantId: string): Promise<Attribute[]> {
    return this.repo.find({
      where: { tenantId },
      relations: ['values'],
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
  }

  async findById(tenantId: string, id: string): Promise<Attribute> {
    const attr = await this.repo.findOne({ where: { id, tenantId }, relations: ['values'] });
    if (!attr)
      throw new NotFoundException({ code: 'ATTRIBUTE_NOT_FOUND', message: 'Atribut topilmadi' });
    return attr;
  }

  async create(
    tenantId: string,
    input: { name: string; kind?: AttributeKind; isVariantAxis?: boolean; sortOrder?: number },
  ): Promise<Attribute> {
    const slug = await ensureUniqueSlug(slugify(input.name), async (s) => {
      const c = await this.repo.count({ where: { tenantId, slug: s } });
      return c > 0;
    });
    const attr = this.repo.create({
      tenantId,
      name: input.name,
      slug,
      kind: input.kind ?? 'select',
      isVariantAxis: input.isVariantAxis ?? true,
      sortOrder: input.sortOrder ?? 0,
    });
    return this.repo.save(attr);
  }

  async update(
    tenantId: string,
    id: string,
    input: Partial<Pick<Attribute, 'name' | 'kind' | 'isVariantAxis' | 'sortOrder'>>,
  ): Promise<Attribute> {
    const attr = await this.findById(tenantId, id);
    Object.assign(attr, input);
    return this.repo.save(attr);
  }

  async addValue(
    tenantId: string,
    attributeId: string,
    input: { value: string; hexColor?: string | null; sortOrder?: number },
  ): Promise<AttributeValue> {
    await this.findById(tenantId, attributeId);
    const slug = await ensureUniqueSlug(slugify(input.value), async (s) => {
      const c = await this.valueRepo.count({ where: { attributeId, slug: s } });
      return c > 0;
    });
    const value = this.valueRepo.create({
      tenantId,
      attributeId,
      value: input.value,
      slug,
      hexColor: input.hexColor ?? null,
      sortOrder: input.sortOrder ?? 0,
    });
    return this.valueRepo.save(value);
  }

  async removeValue(tenantId: string, attributeId: string, valueId: string): Promise<void> {
    const value = await this.valueRepo.findOne({ where: { id: valueId, tenantId, attributeId } });
    if (!value)
      throw new NotFoundException({ code: 'VALUE_NOT_FOUND', message: 'Qiymat topilmadi' });
    await this.valueRepo.softDelete(valueId);
  }

  async remove(tenantId: string, id: string): Promise<void> {
    const attr = await this.findById(tenantId, id);
    // Ishlatishni tekshirish - mahsulotlarda
    const usage: Array<{ count: string }> = await this.repo.query(
      `SELECT COUNT(*)::text AS count FROM product_variants
       WHERE tenant_id = $1 AND attribute_values ? $2`,
      [tenantId, attr.slug],
    );
    if (parseInt(usage[0].count, 10) > 0) {
      throw new BadRequestException({
        code: 'ATTRIBUTE_IN_USE',
        message: 'Atribut variantlarda ishlatilmoqda',
      });
    }
    await this.repo.softDelete(id);
  }
}
