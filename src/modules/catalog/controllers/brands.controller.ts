import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { CurrentTenantId } from '../../../common/decorators/current-user.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { BrandsService } from '../services/brands.service';
import { CreateBrandDto, UpdateBrandDto } from '../dto/brand.dto';

@ApiTags('catalog/brands')
@ApiBearerAuth('access-token')
@Controller('brands')
export class BrandsController {
  constructor(private readonly service: BrandsService) {}

  @Get()
  @Permissions('brand.read')
  list(@CurrentTenantId() tenantId: string) {
    return this.service.list(tenantId);
  }

  @Post()
  @Permissions('brand.manage')
  create(@CurrentTenantId() tenantId: string, @Body() dto: CreateBrandDto) {
    return this.service.create(tenantId, dto);
  }

  @Patch(':id')
  @Permissions('brand.manage')
  update(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateBrandDto,
  ) {
    return this.service.update(tenantId, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Permissions('brand.manage')
  async remove(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
  ): Promise<void> {
    await this.service.remove(tenantId, id);
  }
}
