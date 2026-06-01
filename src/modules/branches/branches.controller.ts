import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { BranchesService } from './branches.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';
import { CurrentTenantId } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';

@ApiTags('branches')
@ApiBearerAuth('access-token')
@Controller('branches')
export class BranchesController {
  constructor(private readonly branches: BranchesService) {}

  @Get()
  @ApiOperation({ summary: "Filiallar ro'yxati" })
  @Permissions('branch.read')
  async list(@CurrentTenantId() tenantId: string) {
    const list = await this.branches.list(tenantId);
    return list.map((b) => ({
      id: b.id,
      name: b.name,
      address: b.address,
      phone: b.phone,
      isMain: b.isMain,
      isActive: b.isActive,
      timezone: b.timezone,
      createdAt: b.createdAt,
    }));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Filial detali' })
  @Permissions('branch.read')
  async detail(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.branches.findById(tenantId, id);
  }

  @Post()
  @ApiOperation({ summary: 'Yangi filial' })
  @Permissions('branch.manage')
  async create(@CurrentTenantId() tenantId: string, @Body() dto: CreateBranchDto) {
    return this.branches.create(tenantId, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Filialni tahrirlash' })
  @Permissions('branch.manage')
  async update(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateBranchDto,
  ) {
    return this.branches.update(tenantId, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: "Filialni o'chirish (deactivate)" })
  @Permissions('branch.manage')
  async remove(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
  ): Promise<void> {
    await this.branches.deactivate(tenantId, id);
  }
}
