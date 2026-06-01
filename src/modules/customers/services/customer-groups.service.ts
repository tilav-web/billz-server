import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { CustomerGroup } from '../entities/customer-group.entity';

@Injectable()
export class CustomerGroupsService {
  constructor(@InjectRepository(CustomerGroup) private readonly repo: Repository<CustomerGroup>) {}

  async list(tenantId: string): Promise<CustomerGroup[]> {
    return this.repo.find({ where: { tenantId }, order: { name: 'ASC' } });
  }

  async findById(tenantId: string, id: string): Promise<CustomerGroup> {
    const g = await this.repo.findOne({ where: { id, tenantId } });
    if (!g) throw new NotFoundException({ code: 'GROUP_NOT_FOUND', message: 'Guruh topilmadi' });
    return g;
  }

  async create(
    tenantId: string,
    input: { name: string; description?: string; discountPercent?: number; color?: string },
  ): Promise<CustomerGroup> {
    const exists = await this.repo.findOne({ where: { tenantId, name: input.name } });
    if (exists) {
      throw new BadRequestException({ code: 'GROUP_NAME_TAKEN', message: 'Bunday guruh bor' });
    }
    return this.repo.save(
      this.repo.create({
        tenantId,
        name: input.name,
        description: input.description ?? null,
        discountPercent: (input.discountPercent ?? 0).toString(),
        color: input.color ?? null,
      }),
    );
  }

  async update(
    tenantId: string,
    id: string,
    input: Partial<{ name: string; description: string; discountPercent: number; color: string }>,
  ): Promise<CustomerGroup> {
    const g = await this.findById(tenantId, id);
    if (input.name !== undefined) g.name = input.name;
    if (input.description !== undefined) g.description = input.description;
    if (input.discountPercent !== undefined) g.discountPercent = input.discountPercent.toString();
    if (input.color !== undefined) g.color = input.color;
    return this.repo.save(g);
  }
}
