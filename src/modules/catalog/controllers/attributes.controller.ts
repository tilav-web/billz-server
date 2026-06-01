import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { CurrentTenantId } from '../../../common/decorators/current-user.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { AttributesService } from '../services/attributes.service';
import { AddAttributeValueDto, CreateAttributeDto, UpdateAttributeDto } from '../dto/attribute.dto';

@ApiTags('catalog/attributes')
@ApiBearerAuth('access-token')
@Controller('attributes')
export class AttributesController {
  constructor(private readonly service: AttributesService) {}

  @Get()
  @Permissions('product.read')
  list(@CurrentTenantId() tenantId: string) {
    return this.service.list(tenantId);
  }

  @Get(':id')
  @Permissions('product.read')
  detail(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.service.findById(tenantId, id);
  }

  @Post()
  @Permissions('settings.manage')
  create(@CurrentTenantId() tenantId: string, @Body() dto: CreateAttributeDto) {
    return this.service.create(tenantId, dto);
  }

  @Patch(':id')
  @Permissions('settings.manage')
  update(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateAttributeDto,
  ) {
    return this.service.update(tenantId, id, dto);
  }

  @Post(':id/values')
  @Permissions('settings.manage')
  addValue(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: AddAttributeValueDto,
  ) {
    return this.service.addValue(tenantId, id, dto);
  }

  @Delete(':id/values/:valueId')
  @HttpCode(204)
  @Permissions('settings.manage')
  async removeValue(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Param('valueId', ParseUuidPipe) valueId: string,
  ): Promise<void> {
    await this.service.removeValue(tenantId, id, valueId);
  }

  @Delete(':id')
  @HttpCode(204)
  @Permissions('settings.manage')
  async remove(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
  ): Promise<void> {
    await this.service.remove(tenantId, id);
  }
}
