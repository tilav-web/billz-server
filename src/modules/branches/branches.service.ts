import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { Branch } from './entities/branch.entity';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';

@Injectable()
export class BranchesService {
  constructor(
    @InjectRepository(Branch) private readonly repo: Repository<Branch>,
    private readonly events: EventEmitter2,
  ) {}

  async list(tenantId: string): Promise<Branch[]> {
    return this.repo.find({
      where: { tenantId },
      order: { isMain: 'DESC', createdAt: 'ASC' },
    });
  }

  async findById(tenantId: string, id: string): Promise<Branch> {
    const branch = await this.repo.findOne({ where: { id, tenantId } });
    if (!branch) {
      throw new NotFoundException({ code: 'BRANCH_NOT_FOUND', message: 'Filial topilmadi' });
    }
    return branch;
  }

  async create(tenantId: string, dto: CreateBranchDto): Promise<Branch> {
    if (dto.isMain) {
      await this.repo.update({ tenantId, isMain: true }, { isMain: false });
    }
    const branch = this.repo.create({
      tenantId,
      name: dto.name,
      address: dto.address ?? null,
      phone: dto.phone ?? null,
      workingHours: dto.workingHours ?? null,
      timezone: dto.timezone ?? 'Asia/Tashkent',
      isMain: dto.isMain ?? false,
      isActive: true,
    });
    const saved = await this.repo.save(branch);
    this.events.emit('branch.created', {
      tenantId,
      branchId: saved.id,
      branchName: saved.name,
    });
    return saved;
  }

  async update(tenantId: string, id: string, dto: UpdateBranchDto): Promise<Branch> {
    const branch = await this.findById(tenantId, id);
    if (dto.isMain && !branch.isMain) {
      await this.repo.update({ tenantId, isMain: true }, { isMain: false });
    }
    Object.assign(branch, {
      name: dto.name ?? branch.name,
      address: dto.address ?? branch.address,
      phone: dto.phone ?? branch.phone,
      workingHours: dto.workingHours ?? branch.workingHours,
      timezone: dto.timezone ?? branch.timezone,
      isMain: dto.isMain ?? branch.isMain,
    });
    return this.repo.save(branch);
  }

  async deactivate(tenantId: string, id: string): Promise<void> {
    const branch = await this.findById(tenantId, id);
    if (branch.isMain) {
      throw new BadRequestException({
        code: 'CANNOT_DEACTIVATE_MAIN',
        message: "Asosiy filialni o'chirib bo'lmaydi",
      });
    }
    await this.repo.update(id, { isActive: false });
  }
}
